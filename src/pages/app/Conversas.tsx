import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CheckCheck, Loader2, MessageCircle, Plus, Search, Send, Settings2, Users } from "lucide-react";
import { toast } from "sonner";
import { useSearchParams } from "react-router-dom";
import { useData } from "@/contexts/DataContext";
import { supabase } from "@/lib/supabase/client";
import {
  fetchConnection,
  fetchConversations,
  fetchConversationTickets,
  fetchMessages,
  fetchTags,
  fetchTeamMembers,
  fetchTicketTags,
  fetchTickets,
  markConversationRead,
  samePhone,
  sendMessage,
  type ChatConversation,
  type ChatMessage,
  type ChatTag,
  type ChatTicket,
} from "@/lib/chat/api";
import { formatDuration, SLA_TEXT_CLASS, slaTone } from "@/lib/chat/format";
import { TicketPanel } from "@/components/chat/TicketPanel";
import { MessageMedia } from "@/components/chat/MessageMedia";
import { NewConversationDialog } from "@/components/chat/NewConversationDialog";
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

function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

type Tab = "fila" | "minhas" | "abertas" | "resolvidas";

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

function TicketDivider({ children, tone = "open" }: { children: React.ReactNode; tone?: "open" | "resolved" }) {
  return (
    <div className="flex items-center gap-3 py-1 text-[11px] text-muted-foreground">
      <span className="h-px flex-1 bg-border/60" />
      <span className={tone === "resolved" ? "text-emerald-400" : ""}>{children}</span>
      <span className="h-px flex-1 bg-border/60" />
    </div>
  );
}

const Conversas = () => {
  const { currentWorkspaceId, clients, can, currentUser } = useData();
  const currentUserId = currentUser?.id as string;
  const now = useNow();
  const workspaceId = currentWorkspaceId as string;
  const queryClient = useQueryClient();

  const [searchParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get("c"));
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [tab, setTab] = useState<Tab>("fila");
  const [tagFilter, setTagFilter] = useState<string>("");
  const [connectOpen, setConnectOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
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
  const ticketsQuery = useQuery({
    queryKey: ["chat-tickets", workspaceId],
    queryFn: () => fetchTickets(workspaceId),
    enabled: !!workspaceId,
  });
  const tagsQuery = useQuery({
    queryKey: ["chat-tags", workspaceId],
    queryFn: () => fetchTags(workspaceId),
    enabled: !!workspaceId,
  });
  const ticketTagsQuery = useQuery({
    queryKey: ["chat-ticket-tags", workspaceId],
    queryFn: () => fetchTicketTags(workspaceId),
    enabled: !!workspaceId,
  });
  const membersQuery = useQuery({
    queryKey: ["chat-members", workspaceId],
    queryFn: () => fetchTeamMembers(workspaceId),
    enabled: !!workspaceId,
  });
  const conversationTicketsQuery = useQuery({
    queryKey: ["chat-conversation-tickets", selectedId],
    queryFn: () => fetchConversationTickets(selectedId as string),
    enabled: !!selectedId,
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
        { event: "*", schema: "public", table: "chat_tickets", filter: `workspace_id=eq.${workspaceId}` },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["chat-tickets", workspaceId] });
          void queryClient.invalidateQueries({ queryKey: ["chat-conversation-tickets"] });
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chat_ticket_tags", filter: `workspace_id=eq.${workspaceId}` },
        () => void queryClient.invalidateQueries({ queryKey: ["chat-ticket-tags", workspaceId] }),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "chat_tags", filter: `workspace_id=eq.${workspaceId}` },
        () => void queryClient.invalidateQueries({ queryKey: ["chat-tags", workspaceId] }),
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
    conversation.is_group ? undefined : clients.find((client) => samePhone(client.telefone, conversation.contact_phone));

  const tickets = useMemo(() => ticketsQuery.data ?? [], [ticketsQuery.data]);
  const allTags = useMemo(() => tagsQuery.data ?? [], [tagsQuery.data]);
  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data]);
  const ticketById = useMemo(() => new Map(tickets.map((t) => [t.id, t])), [tickets]);
  const tagsByTicket = useMemo(() => {
    const tagById = new Map(allTags.map((tag) => [tag.id, tag]));
    const map = new Map<string, ChatTag[]>();
    for (const link of ticketTagsQuery.data ?? []) {
      const tag = tagById.get(link.tag_id);
      if (!tag) continue;
      map.set(link.ticket_id, [...(map.get(link.ticket_id) ?? []), tag]);
    }
    return map;
  }, [allTags, ticketTagsQuery.data]);

  const ticketOf = (conversation: ChatConversation): ChatTicket | undefined =>
    conversation.current_ticket_id ? ticketById.get(conversation.current_ticket_id) : undefined;

  const tabCounts = useMemo(() => {
    const counts: Record<Tab, number> = { fila: 0, minhas: 0, abertas: 0, resolvidas: 0 };
    for (const conversation of conversations) {
      const ticket = conversation.current_ticket_id ? ticketById.get(conversation.current_ticket_id) : undefined;
      if (ticket && ticket.status !== "resolved") {
        counts.abertas += 1;
        if (!ticket.assigned_to) counts.fila += 1;
        if (ticket.assigned_to === currentUserId) counts.minhas += 1;
      } else {
        counts.resolvidas += 1;
      }
    }
    return counts;
  }, [conversations, ticketById, currentUserId]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return conversations.filter((conversation) => {
      const ticket = conversation.current_ticket_id ? ticketById.get(conversation.current_ticket_id) : undefined;
      const open = !!ticket && ticket.status !== "resolved";
      if (tab === "fila" && !(open && !ticket?.assigned_to)) return false;
      if (tab === "minhas" && !(open && ticket?.assigned_to === currentUserId)) return false;
      if (tab === "abertas" && !open) return false;
      if (tab === "resolvidas" && open) return false;
      if (tagFilter && !(ticket && (tagsByTicket.get(ticket.id) ?? []).some((tag) => tag.id === tagFilter))) {
        return false;
      }
      if (!term) return true;
      const clientName = conversation.is_group ? "" : clients.find((cl) => samePhone(cl.telefone, conversation.contact_phone))?.nome ?? "";
      return [conversation.contact_name, conversation.contact_phone, clientName, String(ticket?.number ?? "")].some(
        (value) => value.toLowerCase().includes(term),
      );
    });
  }, [conversations, search, clients, tab, tagFilter, ticketById, tagsByTicket, currentUserId]);

  const connection = connectionQuery.data ?? null;
  const connected = connection?.status === "connected";
  const canSend = can("chat.send") && connected;

  const refreshTickets = () => {
    void queryClient.invalidateQueries({ queryKey: ["chat-tickets", workspaceId] });
    void queryClient.invalidateQueries({ queryKey: ["chat-conversation-tickets"] });
    void queryClient.invalidateQueries({ queryKey: ["chat-ticket-tags", workspaceId] });
    void queryClient.invalidateQueries({ queryKey: ["chat-tags", workspaceId] });
  };

  const handleSend = async () => {
    const text = draft.trim();
    if (!text || !selected || sending) return;
    // Mostra a mensagem na hora (otimista); a versão real substitui quando o servidor confirmar
    const tempId = `temp-${Date.now()}`;
    const optimistic = {
      id: tempId,
      workspace_id: workspaceId,
      conversation_id: selected.id,
      ticket_id: null,
      external_id: null,
      direction: "out",
      body: text,
      media_type: null,
      status: "pending",
      sent_by: currentUserId,
      created_at: new Date().toISOString(),
    } as ChatMessage;
    queryClient.setQueryData<ChatMessage[]>(messagesKey, (old) => [...(old ?? []), optimistic]);
    setDraft("");
    setSending(true);
    try {
      await sendMessage({ workspaceId, conversationId: selected.id, text });
      await queryClient.invalidateQueries({ queryKey: messagesKey });
    } catch (error) {
      queryClient.setQueryData<ChatMessage[]>(messagesKey, (old) => (old ?? []).filter((m) => m.id !== tempId));
      setDraft(text);
      toast.error(error instanceof Error ? error.message : "Não foi possível enviar.");
    } finally {
      setSending(false);
    }
  };

  const handleStartConversation = async (input: { phone: string; name: string; text: string; conversationId?: string }) => {
    if (!input.text.trim()) return;
    setSending(true);
    try {
      const match = clients.find((client) => samePhone(client.telefone, input.phone));
      const res = await sendMessage({
        workspaceId,
        text: input.text,
        ...(input.conversationId
          ? { conversationId: input.conversationId }
          : { phone: input.phone, contactName: match?.nome ?? input.name }),
      });
      await queryClient.invalidateQueries({ queryKey: conversationsKey });
      setSelectedId(res.conversationId);
      setNewOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível enviar.");
    } finally {
      setSending(false);
    }
  };

  const selectedClient = selected ? clientFor(selected) : undefined;
  const conversationTickets = conversationTicketsQuery.data ?? [];
  const conversationTicketById = new Map(conversationTickets.map((ticket) => [ticket.id, ticket]));
  const selectedTicket: ChatTicket | undefined = selected
    ? (selected.current_ticket_id ? conversationTicketById.get(selected.current_ticket_id) : undefined) ??
      (selected.current_ticket_id ? ticketById.get(selected.current_ticket_id) : undefined)
    : undefined;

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
          <div className="grid grid-cols-4 gap-1 rounded-lg bg-secondary/50 p-1">
            {([
              ["fila", "Fila"],
              ["minhas", "Minhas"],
              ["abertas", "Abertas"],
              ["resolvidas", "Encerr."],
            ] as Array<[Tab, string]>).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`rounded-md px-1 py-1.5 text-[11.5px] font-medium transition-colors ${
                  tab === id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {label}
                <span className={`ml-1 ${id === "fila" && tabCounts.fila > 0 ? "font-bold text-amber-400" : "opacity-60"}`}>
                  {tabCounts[id]}
                </span>
              </button>
            ))}
          </div>
          {allTags.length > 0 && (
            <select
              value={tagFilter}
              onChange={(event) => setTagFilter(event.target.value)}
              className="w-full rounded-md border border-border bg-secondary/60 px-2 py-1.5 text-[12px] outline-none"
            >
              <option value="">Todas as tags</option>
              {allTags.map((tag) => (
                <option key={tag.id} value={tag.id}>
                  {tag.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex-1 overflow-y-auto">
          {conversationsQuery.isLoading && (
            <div className="p-6 text-center text-sm text-muted-foreground">Carregando…</div>
          )}
          {!conversationsQuery.isLoading && filtered.length === 0 && (
            <div className="p-6 text-center text-sm text-muted-foreground">
              {connected
                ? tab === "fila"
                  ? "Fila vazia. Novos chamados dos clientes aparecem aqui."
                  : "Nenhuma conversa nesta aba."
                : can("chat.manage")
                  ? "Conecte o WhatsApp pela engrenagem acima para começar."
                  : "O WhatsApp ainda não foi conectado. Peça a um administrador."}
            </div>
          )}
          {filtered.map((conversation) => {
            const client = clientFor(conversation);
            const active = conversation.id === selectedId;
            const ticket = ticketOf(conversation);
            const ticketOpen = !!ticket && ticket.status !== "resolved";
            const ticketPending = ticket?.status === "pending";
            const age = ticket ? now - new Date(ticket.opened_at).getTime() : 0;
            const assignee = ticket?.assigned_to ? members.find((m) => m.id === ticket.assigned_to)?.name : null;
            const chips = ticket ? tagsByTicket.get(ticket.id) ?? [] : [];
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
                      {conversation.is_group && <Users size={12} className="shrink-0 text-muted-foreground" />}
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
                  {ticket && (
                    <div className="mt-1 flex items-center gap-1.5 text-[11px]">
                      <span className="text-muted-foreground">#{ticket.number}</span>
                      {ticketOpen ? (
                        <>
                          {ticketPending ? (
                            <span className="font-medium text-orange-400">⏸ Pendente</span>
                          ) : (
                            <span className={`font-medium ${SLA_TEXT_CLASS[slaTone(age)]}`}>⏱ {formatDuration(age)}</span>
                          )}
                          <span className="truncate text-muted-foreground">
                            · {assignee ?? (ticket.assigned_to ? "…" : "Na fila")}
                          </span>
                        </>
                      ) : (
                        <span className={ticket.outcome === "cancelled" ? "text-slate-400" : "text-emerald-400"}>
                          {ticket.outcome === "cancelled" ? "✕ Cancelado" : "✓ Concluído"}
                        </span>
                      )}
                      {chips.slice(0, 2).map((tag) => (
                        <span
                          key={tag.id}
                          className="max-w-[70px] truncate rounded-full px-1.5 py-px text-[10px] font-medium text-white"
                          style={{ backgroundColor: tag.color }}
                        >
                          {tag.name}
                        </span>
                      ))}
                      {chips.length > 2 && <span className="text-muted-foreground">+{chips.length - 2}</span>}
                    </div>
                  )}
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
                  {selected.is_group ? "Grupo do WhatsApp" : `+${selected.contact_phone}`}
                  {selectedClient && ` · ${selectedClient.cidade}/${selectedClient.estado} · CSM ${selectedClient.csm}`}
                </div>
              </div>
              {selectedTicket && (
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    selectedTicket.status === "pending"
                      ? "bg-orange-500/15 text-orange-400"
                      : selectedTicket.status === "open"
                        ? "bg-amber-500/15 text-amber-400"
                        : "bg-emerald-500/15 text-emerald-400"
                  }`}
                >
                  #{selectedTicket.number} ·{" "}
                  {selectedTicket.status === "pending"
                    ? "Pendente"
                    : selectedTicket.status === "open"
                      ? "Aberto"
                      : selectedTicket.outcome === "cancelled"
                        ? "Cancelado"
                        : "Concluído"}
                </span>
              )}
            </header>

            <div className="flex-1 space-y-2 overflow-y-auto px-5 py-4">
              {messagesQuery.isLoading && (
                <div className="flex justify-center py-6 text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              )}
              {messages.map((message, index) => {
                const mine = message.direction === "out";
                const previousMessage = messages[index - 1];
                const nextMessage = messages[index + 1];
                const startsTicket = !!message.ticket_id && message.ticket_id !== previousMessage?.ticket_id;
                const endsTicket = !!message.ticket_id && message.ticket_id !== nextMessage?.ticket_id;
                const messageTicket = message.ticket_id ? conversationTicketById.get(message.ticket_id) : undefined;
                return (
                  <div key={message.id} className="space-y-2">
                    {startsTicket && messageTicket && (
                      <TicketDivider>
                        Chamado #{messageTicket.number} aberto em{" "}
                        {new Date(messageTicket.opened_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                      </TicketDivider>
                    )}
                  <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[72%] rounded-2xl px-3.5 py-2 text-[13.5px] shadow-sm ${
                        mine ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-secondary text-foreground"
                      }`}
                    >
                      {selected.is_group && !mine && message.sender_name && (
                        <div className="mb-0.5 text-[11px] font-semibold text-primary/80">{message.sender_name}</div>
                      )}
                      {message.media_type && message.media_type !== "other" && (
                        <div className={message.body ? "mb-1.5" : ""}>
                          <MessageMedia message={message} workspaceId={workspaceId} />
                        </div>
                      )}
                      {message.media_type === "other" && !message.body && (
                        <span className="italic opacity-80">📎 Anexo não suportado (abra no celular)</span>
                      )}
                      {message.body && <p className="whitespace-pre-wrap break-words">{message.body}</p>}
                      <div className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-70">
                        {formatTime(message.created_at)}
                        {mine && <StatusTick status={message.status} />}
                      </div>
                    </div>
                  </div>
                    {endsTicket && messageTicket?.status === "resolved" && messageTicket.resolved_at && (
                      <TicketDivider tone="resolved">
                        Chamado #{messageTicket.number} {messageTicket.outcome === "cancelled" ? "cancelado" : "concluído"}
                        {messageTicket.resolved_by ? ` por ${members.find((m) => m.id === messageTicket.resolved_by)?.name ?? "—"}` : ""}
                        {" · "}
                        {formatDuration(
                          new Date(messageTicket.resolved_at).getTime() - new Date(messageTicket.opened_at).getTime(),
                        )}
                      </TicketDivider>
                    )}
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
                <div className="space-y-1.5">
                  {selectedTicket?.status === "resolved" && (
                    <p className="text-center text-[11px] text-muted-foreground">
                      Atendimento encerrado. Enviar uma mensagem abre um novo atendimento atribuído a você.
                    </p>
                  )}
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
                </div>
              )}
            </footer>
          </>
        )}
      </section>

      {selected && selectedTicket && (
        <TicketPanel
          workspaceId={workspaceId}
          ticket={selectedTicket}
          history={conversationTickets}
          client={selectedClient}
          isGroup={selected.is_group}
          members={members}
          allTags={allTags}
          ticketTags={tagsByTicket.get(selectedTicket.id) ?? []}
          currentUserId={currentUserId}
          canWrite={can("chat.send")}
          canManage={can("chat.manage")}
          now={now}
          onChanged={refreshTickets}
        />
      )}

      <ConnectWhatsAppDialog
        open={connectOpen}
        onOpenChange={setConnectOpen}
        workspaceId={workspaceId}
        connection={connection}
        onChanged={() => void queryClient.invalidateQueries({ queryKey: ["chat-connection", workspaceId] })}
      />

      <NewConversationDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        clients={clients}
        conversations={conversations}
        sending={sending}
        onStart={(input) => void handleStartConversation(input)}
        onOpenExisting={(id) => setSelectedId(id)}
      />
    </div>
  );
};

export default Conversas;
