import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, Clock, MessageCircle, PauseCircle, RotateCcw, Settings2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { useData } from "@/contexts/DataContext";
import {
  fetchBoardColumns,
  fetchBoardTickets,
  fetchConversations,
  fetchTags,
  fetchTeamMembers,
  fetchTicketTags,
  moveCard,
  reopenTicket,
  samePhone,
  type BoardColumn,
  type ChatTag,
  type ChatTicket,
} from "@/lib/chat/api";
import { formatDuration } from "@/lib/chat/format";
import { BoardSettingsDialog } from "@/components/chat/BoardSettingsDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const OUTCOME_META = {
  completed: { label: "Concluído", icon: CheckCircle2, className: "text-emerald-400" },
  pending: { label: "Pendente", icon: PauseCircle, className: "text-orange-400" },
  cancelled: { label: "Cancelado", icon: XCircle, className: "text-slate-400" },
} as const;

export function BoardView({ workspaceId }: { workspaceId: string }) {
  const { clients, can } = useData();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<string | null>(null);
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [search, setSearch] = useState("");

  const canWrite = can("chat.send");
  const canManage = can("chat.manage");

  const columnsQuery = useQuery({ queryKey: ["chat-board-columns", workspaceId], queryFn: () => fetchBoardColumns(workspaceId) });
  const ticketsQuery = useQuery({
    queryKey: ["chat-board-tickets", workspaceId],
    queryFn: () => fetchBoardTickets(workspaceId),
    refetchInterval: 30_000,
  });
  const conversationsQuery = useQuery({
    queryKey: ["chat-conversations", workspaceId],
    queryFn: () => fetchConversations(workspaceId),
  });
  const tagsQuery = useQuery({ queryKey: ["chat-tags", workspaceId], queryFn: () => fetchTags(workspaceId) });
  const ticketTagsQuery = useQuery({
    queryKey: ["chat-ticket-tags", workspaceId],
    queryFn: () => fetchTicketTags(workspaceId),
  });
  const membersQuery = useQuery({ queryKey: ["chat-members", workspaceId], queryFn: () => fetchTeamMembers(workspaceId) });

  const columns = useMemo(() => columnsQuery.data ?? [], [columnsQuery.data]);
  const tickets = useMemo(() => ticketsQuery.data ?? [], [ticketsQuery.data]);
  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data]);
  const conversationById = useMemo(
    () => new Map((conversationsQuery.data ?? []).map((c) => [c.id, c])),
    [conversationsQuery.data],
  );
  const tagsByTicket = useMemo(() => {
    const tagById = new Map((tagsQuery.data ?? []).map((tag) => [tag.id, tag]));
    const map = new Map<string, ChatTag[]>();
    for (const link of ticketTagsQuery.data ?? []) {
      const tag = tagById.get(link.tag_id);
      if (tag) map.set(link.ticket_id, [...(map.get(link.ticket_id) ?? []), tag]);
    }
    return map;
  }, [tagsQuery.data, ticketTagsQuery.data]);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["chat-board-columns", workspaceId] });
    void queryClient.invalidateQueries({ queryKey: ["chat-board-tickets", workspaceId] });
    void queryClient.invalidateQueries({ queryKey: ["chat-tickets", workspaceId] });
    void queryClient.invalidateQueries({ queryKey: ["chat-metrics"] });
  };

  const titleOf = (ticket: ChatTicket) => {
    const conversation = conversationById.get(ticket.conversation_id);
    if (!conversation) return `Atendimento #${ticket.number}`;
    return (
      clients.find((client) => samePhone(client.telefone, conversation.contact_phone))?.nome ??
      conversation.contact_name ??
      conversation.contact_phone
    );
  };

  const columnFor = (ticket: ChatTicket): BoardColumn | undefined =>
    columns.find((column) => column.id === ticket.board_column_id) ??
    columns.find((column) => column.outcome && column.outcome === ticket.outcome) ??
    columns[0];

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return tickets.filter((ticket) => {
      if (assigneeFilter === "none" ? ticket.assigned_to : assigneeFilter && ticket.assigned_to !== assigneeFilter) {
        return false;
      }
      if (tagFilter && !(tagsByTicket.get(ticket.id) ?? []).some((tag) => tag.id === tagFilter)) return false;
      if (!term) return true;
      return (
        titleOf(ticket).toLowerCase().includes(term) ||
        String(ticket.number) === term.replace("#", "") ||
        (ticket.closing_note ?? "").toLowerCase().includes(term)
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickets, assigneeFilter, tagFilter, search, tagsByTicket, conversationById, clients]);

  const byColumn = useMemo(() => {
    const map = new Map<string, ChatTicket[]>();
    for (const column of columns) map.set(column.id, []);
    for (const ticket of visible) {
      const column = columnFor(ticket);
      if (column) map.get(column.id)?.push(ticket);
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, columns]);

  const handleDrop = async (columnId: string) => {
    const id = dragId;
    setDragId(null);
    setOverColumn(null);
    if (!id) return;
    const ticket = tickets.find((item) => item.id === id);
    if (!ticket || columnFor(ticket)?.id === columnId) return;
    try {
      await moveCard(id, columnId);
      refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível mover o card.");
    }
  };

  const detail = tickets.find((ticket) => ticket.id === detailId) ?? null;
  const nameOf = (id: string | null) => (id ? members.find((m) => m.id === id)?.name ?? "—" : "Sem responsável");
  const now = Date.now();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar cliente, #número ou nota"
          className="h-9 w-64 text-[13px]"
        />
        <select
          value={assigneeFilter}
          onChange={(event) => setAssigneeFilter(event.target.value)}
          className="h-9 rounded-md border border-border bg-secondary/60 px-2 text-[12.5px]"
        >
          <option value="">Todos os atendentes</option>
          <option value="none">Sem responsável</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </select>
        <select
          value={tagFilter}
          onChange={(event) => setTagFilter(event.target.value)}
          className="h-9 rounded-md border border-border bg-secondary/60 px-2 text-[12.5px]"
        >
          <option value="">Todas as tags</option>
          {(tagsQuery.data ?? []).map((tag) => (
            <option key={tag.id} value={tag.id}>
              {tag.name}
            </option>
          ))}
        </select>
        <span className="text-[11px] text-muted-foreground">Encerrados dos últimos 30 dias + pendentes</span>
        {canManage && (
          <Button variant="outline" size="sm" className="ml-auto" onClick={() => setSettingsOpen(true)}>
            <Settings2 size={14} className="mr-1.5" /> Colunas
          </Button>
        )}
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4">
        {columns.map((column) => {
          const cards = byColumn.get(column.id) ?? [];
          return (
            <section
              key={column.id}
              onDragOver={(event) => {
                if (!canWrite) return;
                event.preventDefault();
                setOverColumn(column.id);
              }}
              onDragLeave={() => setOverColumn((current) => (current === column.id ? null : current))}
              onDrop={(event) => {
                event.preventDefault();
                void handleDrop(column.id);
              }}
              className={`flex max-h-[calc(100vh-17rem)] w-[290px] shrink-0 flex-col rounded-xl border bg-card/40 transition-colors ${
                overColumn === column.id ? "border-primary/60 bg-primary/5" : "border-border/60"
              }`}
            >
              <header className="flex items-center justify-between px-3 py-3">
                <div className="flex items-center gap-2 text-[13px] font-semibold">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: column.color }} />
                  {column.name}
                </div>
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] text-muted-foreground">{cards.length}</span>
              </header>
              <div className="flex-1 space-y-2 overflow-y-auto px-2 pb-2">
                {cards.length === 0 && (
                  <p className="py-6 text-center text-[12px] text-muted-foreground">Nenhum card</p>
                )}
                {cards.map((ticket) => {
                  const meta = ticket.outcome ? OUTCOME_META[ticket.outcome] : null;
                  const Icon = meta?.icon;
                  const end = ticket.resolved_at ? new Date(ticket.resolved_at).getTime() : now;
                  const duration = end - new Date(ticket.opened_at).getTime();
                  const chips = tagsByTicket.get(ticket.id) ?? [];
                  return (
                    <article
                      key={ticket.id}
                      draggable={canWrite}
                      onDragStart={() => setDragId(ticket.id)}
                      onDragEnd={() => {
                        setDragId(null);
                        setOverColumn(null);
                      }}
                      onClick={() => setDetailId(ticket.id)}
                      className={`cursor-pointer rounded-lg border border-border/60 bg-background/70 p-3 text-left shadow-sm transition-shadow hover:shadow-md ${
                        dragId === ticket.id ? "opacity-40" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>#{ticket.number}</span>
                        {meta && Icon && (
                          <span className={`flex items-center gap-1 font-medium ${meta.className}`}>
                            <Icon size={12} /> {meta.label}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 truncate text-[13px] font-semibold">{titleOf(ticket)}</div>
                      {ticket.closing_note && (
                        <p className="mt-1 line-clamp-2 text-[12px] text-muted-foreground">{ticket.closing_note}</p>
                      )}
                      {chips.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {chips.map((tag) => (
                            <span
                              key={tag.id}
                              className="rounded-full px-1.5 py-px text-[10px] font-medium text-white"
                              style={{ backgroundColor: tag.color }}
                            >
                              {tag.name}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                        <span className="flex min-w-0 items-center gap-1.5 truncate">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-secondary text-[9px] font-bold text-foreground">
                            {nameOf(ticket.assigned_to).slice(0, 2).toUpperCase()}
                          </span>
                          <span className="truncate">{nameOf(ticket.assigned_to)}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1">
                          <Clock size={11} /> {formatDuration(duration)}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {columnsQuery.isLoading && <p className="text-sm text-muted-foreground">Carregando quadro…</p>}

      <Dialog open={!!detail} onOpenChange={(open) => !open && setDetailId(null)}>
        <DialogContent className="max-w-md">
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle>
                  #{detail.number} · {titleOf(detail)}
                </DialogTitle>
                <DialogDescription>
                  {detail.outcome ? OUTCOME_META[detail.outcome].label : "Atendimento"} · responsável: {nameOf(detail.assigned_to)}
                </DialogDescription>
              </DialogHeader>
              <dl className="space-y-1.5 text-[13px]">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Aberto em</dt>
                  <dd>{new Date(detail.opened_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</dd>
                </div>
                {detail.closed_at && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Encerrado em</dt>
                    <dd>{new Date(detail.closed_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">1ª resposta</dt>
                  <dd>
                    {detail.first_response_at
                      ? formatDuration(new Date(detail.first_response_at).getTime() - new Date(detail.opened_at).getTime())
                      : "—"}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Duração</dt>
                  <dd>
                    {formatDuration(
                      (detail.resolved_at ? new Date(detail.resolved_at).getTime() : now) -
                        new Date(detail.opened_at).getTime(),
                    )}
                  </dd>
                </div>
              </dl>
              {detail.closing_note && (
                <p className="rounded-lg border border-border/60 bg-secondary/30 p-3 text-[13px]">{detail.closing_note}</p>
              )}
              <div className="flex gap-2">
                <Button className="flex-1" onClick={() => navigate(`/app/conversas?c=${detail.conversation_id}`)}>
                  <MessageCircle size={14} className="mr-1.5" /> Abrir conversa
                </Button>
                {canWrite && (
                  <Button
                    variant="outline"
                    onClick={async () => {
                      try {
                        await reopenTicket(detail.id);
                        toast.success("Atendimento retomado.");
                        setDetailId(null);
                        refresh();
                      } catch (error) {
                        toast.error(error instanceof Error ? error.message : "Não foi possível retomar.");
                      }
                    }}
                  >
                    <RotateCcw size={14} className="mr-1.5" /> {detail.status === "pending" ? "Retomar" : "Reabrir"}
                  </Button>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <BoardSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        workspaceId={workspaceId}
        columns={columns}
        onChanged={refresh}
      />
    </div>
  );
}
