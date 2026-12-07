import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CheckCheck, Loader2, MessageCircle, Plus, Search, Send, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { useData } from "@/contexts/DataContext";
import { supabase } from "@/lib/supabase/client";
import {
  fetchConnection,
  fetchConversations,
  fetchMessages,
  markConversationRead,
  samePhone,
  sendMessage,
  type ChatConversation,
  type ChatMessage,
} from "@/lib/chat/api";
import { ConnectWhatsAppDialog } from "@/components/chat/ConnectWhatsAppDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const healthDot: Record<string, string> = {
  green: "bg-emerald-500",
  yellow: "bg-amber-500",
  red: "bg-red-500",
};

function formatTime(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function StatusTick({ status }: { status: ChatMessage["status"] }) {
  if (status === "read") return <CheckCheck size={13} className="text-sky-400" />;
  if (status === "delivered") return <CheckCheck size={13} className="opacity-60" />;
  if (status === "failed") return <span className="text-[10px] text-red-400">falhou</span>;
  return <Check size={13} className="opacity-60" />;
}

const Conversas = () => {
  const { currentWorkspaceId, clients, can } = useData();
  const workspaceId = currentWorkspaceId as string;
  const queryClient = useQueryClient();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [newPhone, setNewPhone] = useState("");
  const [newText, setNewText] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const conversationsKey = ["chat-conversations", workspaceId];
  const messagesKey = ["chat-messages", selectedId];

  const conversationsQuery = useQuery({
    queryKey: conversationsKey,
    queryFn: () => fetchConversations(workspaceId),
    enabled: !!workspaceId,
  });
  const connectionQuery = useQuery({
    queryKey: ["chat-connection", workspaceId],
    queryFn: () => fetchConnection(workspaceId),
    enabled: !!workspaceId,
  });
  const messagesQuery = useQuery({
    queryKey: messagesKey,
    queryFn: () => fetchMessages(selectedId as string),
    enabled: !!selectedId,
  });

  // Tempo real: novas mensagens/conversas/status
  useEffect(() => {
    if (!workspaceId) return;
    const channel = supabase
      .channel(`chat-${workspaceId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chat_conversations", filter: `workspace_id=eq.${workspaceId}` },
        () => void queryClient.invalidateQueries({ queryKey: ["chat-conversations", workspaceId] }),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chat_messages", filter: `workspace_id=eq.${workspaceId}` },
        () => void queryClient.invalidateQueries({ queryKey: ["chat-messages"] }),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "whatsapp_connections", filter: `workspace_id=eq.${workspaceId}` },
        () => void queryClient.invalidateQueries({ queryKey: ["chat-connection", workspaceId] }),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [workspaceId, queryClient]);

  const conversations = useMemo(() => conversationsQuery.data ?? [], [conversationsQuery.data]);
  const selected = conversations.find((c) => c.id === selectedId) ?? null;
  const messages = messagesQuery.data ?? [];

  // Zera não lidas ao abrir / quando chega mensagem na conversa aberta
  useEffect(() => {
    if (selected && selected.unread_count > 0) {
      void markConversationRead(selected.id).then(() =>
        queryClient.invalidateQueries({ queryKey: conversationsKey }),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id, selected?.unread_count]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, selectedId]);

  const clientFor = (conversation: ChatConversation) =>
    clients.find((client) => samePhone(client.telefone, conversation.contact_phone));

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return conversations;
    return conversations.filter((c) => {
      const clientName = clients.find((cl) => samePhone(cl.telefone, c.contact_phone))?.nome ?? "";
      return [c.contact_name, c.contact_phone, clientName].some((v) => v.toLowerCase().includes(term));
    });
  }, [conversations, search, clients]);

  const connection = connectionQuery.data ?? null;
  const connected = connection?.status === "connected";
  const canSend = can("chat.send") && connected;

  const handleSend = async () => {
    const text = draft.trim();
    if (!text || !selected || sending) return;
    setSending(true);
    try {
      await sendMessage({ workspaceId, conversationId: selected.id, text });
      setDraft("");
      await queryClient.invalidateQueries({ queryKey: messagesKey });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível enviar.");
    } finally {
      setSending(false);
    }
  };

  const handleNewConversation = async () => {
    if (!newPhone.trim() || !newText.trim()) return;
    setSending(true);
    try {
      const match = clients.find((client) => samePhone(client.telefone, newPhone));
      const res = await sendMessage({
        workspaceId,
        phone: newPhone,
        text: newText,
        contactName: match?.nome,
      });
      await queryClient.invalidateQueries({ queryKey: conversationsKey });
      setSelectedId(res.conversationId);
      setNewOpen(false);
      setNewPhone("");
      setNewText("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível enviar.");
    } finally {
      setSending(false);
    }
  };

  const selectedClient = selected ? clientFor(selected) : undefined;

  return (
    <div className="flex h-[calc(100vh-9rem)] min-h-[480px] overflow-hidden rounded-xl border border-border/70 bg-card/40 backdrop-blur-md">
      {/* Lista de conversas */}
      <aside className="flex w-[320px] shrink-0 flex-col border-r border-border/60">
        <div className="space-y-3 border-b border-border/60 p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[13px] font-semibold">
              <span
                className={`h-2 w-2 rounded-full ${
                  connected ? "bg-emerald-500" : connection?.status === "connecting" ? "bg-amber-500" : "bg-muted-foreground/50"
                }`}
              />
              {connected
                ? `WhatsApp ${connection?.phone_number ? `+${connection.phone_number}` : "conectado"}`
                : "WhatsApp desconectado"}
            </div>
            <div className="flex items-center gap-1">
              {can("chat.send") && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8"
                  onClick={() => setNewOpen(true)}
                  disabled={!connected}
                  title="Nova conversa"
                >
                  <Plus size={16} />
                </Button>
              )}
              {can("chat.manage") && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8"
                  onClick={() => setConnectOpen(true)}
                  title="Conexão com WhatsApp"
                >
                  <Settings2 size={16} />
                </Button>
              )}
            </div>
          </div>
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar cliente ou número"
              className="h-9 pl-8 text-[13px]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {conversationsQuery.isLoading && (
            <div className="p-6 text-center text-sm text-muted-foreground">Carregando…</div>
          )}
          {!conversationsQuery.isLoading && filtered.length === 0 && (
            <div className="p-6 text-center text-sm text-muted-foreground">
              {connected
                ? "Nenhuma conversa ainda. As mensagens dos clientes aparecem aqui."
                : can("chat.manage")
                  ? "Conecte o WhatsApp pela engrenagem acima para começar."
                  : "O WhatsApp ainda não foi conectado. Peça a um administrador."}
            </div>
          )}
          {filtered.map((conversation) => {
            const client = clientFor(conversation);
            const active = conversation.id === selectedId;
            return (
              <button
                key={conversation.id}
                type="button"
                onClick={() => setSelectedId(conversation.id)}
                className={`flex w-full items-start gap-3 border-b border-border/30 px-3 py-3 text-left transition-colors ${
                  active ? "bg-secondary" : "hover:bg-secondary/50"
                }`}
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold">
                  {(client?.nome ?? conversation.contact_name).slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1.5 truncate text-[13px] font-semibold">
                      {client && <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${healthDot[client.saude]}`} />}
                      <span className="truncate">{client?.nome ?? conversation.contact_name}</span>
                    </span>
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      {formatTime(conversation.last_message_at)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[12px] text-muted-foreground">
                      {conversation.last_message_preview || "—"}
                    </span>
                    {conversation.unread_count > 0 && (
                      <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">
                        {conversation.unread_count}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Conversa */}
      <section className="flex min-w-0 flex-1 flex-col">
        {!selected ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-muted-foreground">
            <MessageCircle size={32} className="opacity-50" />
            <p className="text-sm">Selecione uma conversa</p>
          </div>
        ) : (
          <>
            <header className="flex items-center justify-between border-b border-border/60 px-5 py-3">
              <div className="min-w-0">
                <div className="truncate text-[14px] font-semibold">{selectedClient?.nome ?? selected.contact_name}</div>
                <div className="truncate text-[12px] text-muted-foreground">
                  +{selected.contact_phone}
                  {selectedClient && ` · ${selectedClient.cidade}/${selectedClient.estado} · CSM ${selectedClient.csm}`}
                </div>
              </div>
            </header>

            <div className="flex-1 space-y-2 overflow-y-auto px-5 py-4">
              {messagesQuery.isLoading && (
                <div className="flex justify-center py-6 text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              )}
              {messages.map((message) => {
                const mine = message.direction === "out";
                return (
                  <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[72%] rounded-2xl px-3.5 py-2 text-[13.5px] shadow-sm ${
                        mine ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-secondary text-foreground"
                      }`}
                    >
                      {message.media_type && !message.body && (
                        <span className="italic opacity-80">
                          {message.media_type === "audio" ? "🎤 Áudio" : message.media_type === "image" ? "📷 Imagem" : "📎 Anexo"} (abra no celular)
                        </span>
                      )}
                      {message.body && <p className="whitespace-pre-wrap break-words">{message.body}</p>}
                      <div className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-70">
                        {formatTime(message.created_at)}
                        {mine && <StatusTick status={message.status} />}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            <footer className="border-t border-border/60 p-3">
              {!can("chat.send") ? (
                <p className="text-center text-xs text-muted-foreground">Você não tem permissão para enviar mensagens.</p>
              ) : !connected ? (
                <p className="text-center text-xs text-muted-foreground">WhatsApp desconectado — reconecte para responder.</p>
              ) : (
                <div className="flex items-end gap-2">
                  <Textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void handleSend();
                      }
                    }}
                    placeholder="Escreva uma mensagem (Enter envia, Shift+Enter quebra linha)"
                    rows={1}
                    className="max-h-32 min-h-10 resize-none text-[13.5px]"
                  />
                  <Button onClick={handleSend} disabled={!canSend || !draft.trim() || sending} size="icon" className="h-10 w-10 shrink-0">
                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send size={16} />}
                  </Button>
                </div>
              )}
            </footer>
          </>
        )}
      </section>

      <ConnectWhatsAppDialog
        open={connectOpen}
        onOpenChange={setConnectOpen}
        workspaceId={workspaceId}
        connection={connection}
        onChanged={() => void queryClient.invalidateQueries({ queryKey: ["chat-connection", workspaceId] })}
      />

      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Nova conversa</DialogTitle>
            <DialogDescription>Envie a primeira mensagem para um número (DDD + telefone).</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input placeholder="(11) 99999-9999" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} />
            <Textarea placeholder="Mensagem" value={newText} onChange={(e) => setNewText(e.target.value)} rows={3} />
            <Button onClick={handleNewConversation} disabled={sending || !newPhone.trim() || !newText.trim()}>
              {sending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Enviar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Conversas;
