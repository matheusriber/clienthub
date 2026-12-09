import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Loader2, Mic, Image as ImageIcon, Video } from "lucide-react";
import { toast } from "sonner";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { loadMessageMedia, type ChatMessage } from "@/lib/chat/api";

const LABELS: Record<string, string> = {
  audio: "Áudio",
  image: "Imagem",
  video: "Vídeo",
  document: "Documento",
  sticker: "Figurinha",
};

// Mídias já tentadas nesta sessão (evita repetir) e fila para baixar uma por vez.
const attempted = new Set<string>();
const failed = new Set<string>();
let downloadQueue: Promise<unknown> = Promise.resolve();

function enqueueDownload<T>(task: () => Promise<T>): Promise<T> {
  const run = downloadQueue.then(task, task);
  downloadQueue = run.catch(() => undefined);
  return run;
}

/** Mostra áudio/imagem/vídeo/documento de uma mensagem; baixa da Evolution automaticamente se ainda não estiver guardada. */
export function MessageMedia({ message, workspaceId }: { message: ChatMessage; workspaceId: string }) {
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);
  const type = message.media_type ?? "other";
  const label = LABELS[type] ?? "Anexo";

  const urlQuery = useQuery({
    queryKey: ["chat-media", message.id, message.media_path],
    enabled: !!message.media_path,
    staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("chat-media").createSignedUrl(message.media_path as string, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
  });

  const [hasFailed, setHasFailed] = useState(failed.has(message.id));

  const download = async () => {
    setLoading(true);
    setHasFailed(false);
    failed.delete(message.id);
    try {
      await enqueueDownload(() => loadMessageMedia({ workspaceId, messageId: message.id }));
      await queryClient.invalidateQueries({ queryKey: ["chat-messages"] });
    } catch (error) {
      failed.add(message.id);
      setHasFailed(true);
      if (error instanceof Error && attempted.size < 3) toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  // Baixa sozinho ao aparecer na tela. Mensagens muito recentes esperam um pouco,
  // porque o servidor já está guardando o arquivo ao receber o evento.
  useEffect(() => {
    if (message.media_path || attempted.has(message.id)) return;
    const age = Date.now() - new Date(message.created_at).getTime();
    const wait = age < 6000 ? 6000 - age : 0;
    const timer = window.setTimeout(() => {
      attempted.add(message.id);
      void download();
    }, wait);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message.id, message.media_path]);

  const url = urlQuery.data;

  if (message.media_path && url) {
    if (type === "audio") return <audio controls preload="metadata" src={url} className="h-10 w-64 max-w-full" />;
    if (type === "image" || type === "sticker") {
      return (
        <a href={url} target="_blank" rel="noreferrer">
          <img src={url} alt={label} loading="lazy" className="max-h-64 rounded-lg object-contain" />
        </a>
      );
    }
    if (type === "video") return <video controls preload="metadata" src={url} className="max-h-64 rounded-lg" />;
    return (
      <a href={url} target="_blank" rel="noreferrer" className="flex items-center gap-2 underline">
        <FileText size={16} /> {message.body || label}
      </a>
    );
  }

  const Icon = type === "audio" ? Mic : type === "image" ? ImageIcon : type === "video" ? Video : FileText;
  const busy = loading || (!!message.media_path && urlQuery.isLoading) || (!message.media_path && !hasFailed);

  if (busy) {
    return (
      <span className="flex items-center gap-2 text-[13px] opacity-80">
        <Loader2 size={15} className="animate-spin" /> Carregando {label.toLowerCase()}...
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void download()}
      className="flex items-center gap-2 rounded-lg border border-current/20 px-3 py-2 text-[13px] opacity-90 hover:opacity-100"
    >
      <Icon size={15} />
      Não carregou. Tentar de novo
    </button>
  );
}
