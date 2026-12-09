import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Loader2, Mic, Image as ImageIcon, Video } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { loadMessageMedia, type ChatMessage } from "@/lib/chat/api";

const LABELS: Record<string, string> = {
  audio: "Áudio",
  image: "Imagem",
  video: "Vídeo",
  document: "Documento",
  sticker: "Figurinha",
};

/** Mostra áudio/imagem/vídeo/documento de uma mensagem; baixa da Evolution sob demanda. */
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

  const handleLoad = async () => {
    setLoading(true);
    try {
      await loadMessageMedia({ workspaceId, messageId: message.id });
      await queryClient.invalidateQueries({ queryKey: ["chat-messages"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível carregar o arquivo.");
    } finally {
      setLoading(false);
    }
  };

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
  return (
    <button
      type="button"
      onClick={() => void handleLoad()}
      disabled={loading || (!!message.media_path && urlQuery.isLoading)}
      className="flex items-center gap-2 rounded-lg border border-current/20 px-3 py-2 text-[13px] opacity-90 hover:opacity-100 disabled:opacity-60"
    >
      {loading || urlQuery.isLoading ? <Loader2 size={15} className="animate-spin" /> : <Icon size={15} />}
      {loading ? "Carregando..." : `Carregar ${label.toLowerCase()}`}
    </button>
  );
}
