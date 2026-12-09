import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Loader2, Search } from "lucide-react";
import { fetchTags, fetchTeamMembers, fetchTicketHistory, fetchTicketTags, type HistoryTicket } from "@/lib/chat/api";
import { formatDuration, OUTCOME_LABEL, STATUS_LABEL } from "@/lib/chat/format";
import { TicketHistoryDialog } from "@/components/chat/TicketHistoryDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Period = "7d" | "30d" | "90d" | "all";
const PERIODS: { value: Period; label: string }[] = [
  { value: "7d", label: "Últimos 7 dias" },
  { value: "30d", label: "Últimos 30 dias" },
  { value: "90d", label: "Últimos 90 dias" },
  { value: "all", label: "Todo o período" },
];

function periodStart(period: Period): Date | null {
  if (period === "all") return null;
  const days = period === "7d" ? 7 : period === "30d" ? 30 : 90;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - days + 1);
  return start;
}

const dateTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—";

function csvCell(value: string | number): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

export function HistoryView({ workspaceId }: { workspaceId: string }) {
  const [period, setPeriod] = useState<Period>("30d");
  const [status, setStatus] = useState("closed");
  const [outcome, setOutcome] = useState("all");
  const [assignee, setAssignee] = useState("all");
  const [tagId, setTagId] = useState("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<HistoryTicket | null>(null);

  const ticketsQuery = useQuery({
    queryKey: ["chat-history", workspaceId, period],
    queryFn: () => fetchTicketHistory(workspaceId, periodStart(period)),
    enabled: !!workspaceId,
  });
  const membersQuery = useQuery({
    queryKey: ["chat-members", workspaceId],
    queryFn: () => fetchTeamMembers(workspaceId),
    enabled: !!workspaceId,
  });
  const tagsQuery = useQuery({ queryKey: ["chat-tags", workspaceId], queryFn: () => fetchTags(workspaceId), enabled: !!workspaceId });
  const ticketTagsQuery = useQuery({
    queryKey: ["chat-ticket-tags", workspaceId],
    queryFn: () => fetchTicketTags(workspaceId),
    enabled: !!workspaceId,
  });

  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data]);
  const memberName = useMemo(() => new Map(members.map((member) => [member.id, member.name])), [members]);
  const tags = useMemo(() => tagsQuery.data ?? [], [tagsQuery.data]);
  const tagById = useMemo(() => new Map(tags.map((tag) => [tag.id, tag])), [tags]);
  const tagsByTicket = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const link of ticketTagsQuery.data ?? []) map.set(link.ticket_id, [...(map.get(link.ticket_id) ?? []), link.tag_id]);
    return map;
  }, [ticketTagsQuery.data]);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase().replace(/^#/, "");
    return (ticketsQuery.data ?? []).filter((ticket) => {
      if (status === "closed" && ticket.status !== "resolved") return false;
      if (status === "pending" && ticket.status !== "pending") return false;
      if (status === "open" && ticket.status !== "open") return false;
      if (outcome !== "all" && ticket.outcome !== outcome) return false;
      if (assignee === "none" && ticket.assigned_to) return false;
      if (assignee !== "all" && assignee !== "none" && ticket.assigned_to !== assignee) return false;
      if (tagId !== "all" && !(tagsByTicket.get(ticket.id) ?? []).includes(tagId)) return false;
      if (!term) return true;
      return [ticket.contact_name, ticket.contact_phone, String(ticket.number), ticket.closing_note ?? ""].some((value) =>
        value.toLowerCase().includes(term),
      );
    });
  }, [ticketsQuery.data, status, outcome, assignee, tagId, search, tagsByTicket]);

  const durationOf = (ticket: HistoryTicket) => {
    const end = ticket.closed_at ?? ticket.resolved_at;
    return end ? formatDuration(new Date(end).getTime() - new Date(ticket.opened_at).getTime()) : "—";
  };

  const exportCsv = () => {
    const header = ["Nº", "Cliente", "Telefone", "Situação", "Resultado", "Responsável", "Aberto em", "Encerrado em", "Duração", "Tags", "Observação"];
    const lines = rows.map((ticket) =>
      [
        ticket.number,
        ticket.contact_name,
        ticket.contact_phone,
        STATUS_LABEL[ticket.status] ?? ticket.status,
        ticket.outcome ? OUTCOME_LABEL[ticket.outcome] : "",
        ticket.assigned_to ? memberName.get(ticket.assigned_to) ?? "Ex-membro" : "",
        dateTime(ticket.opened_at),
        dateTime(ticket.closed_at ?? ticket.resolved_at),
        durationOf(ticket),
        (tagsByTicket.get(ticket.id) ?? []).map((id) => tagById.get(id)?.name ?? "").join("; "),
        ticket.closing_note ?? "",
      ]
        .map(csvCell)
        .join(";"),
    );
    const blob = new Blob(["﻿" + [header.map(csvCell).join(";"), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "historico-chamados.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar cliente, telefone, nº ou observação" className="pl-9" />
        </div>
        <FilterSelect value={period} onChange={(value) => setPeriod(value as Period)} options={PERIODS} />
        <FilterSelect
          value={status}
          onChange={setStatus}
          options={[
            { value: "closed", label: "Encerrados" },
            { value: "pending", label: "Pendentes" },
            { value: "open", label: "Abertos" },
            { value: "all", label: "Todas as situações" },
          ]}
        />
        <FilterSelect
          value={outcome}
          onChange={setOutcome}
          options={[
            { value: "all", label: "Todos os resultados" },
            { value: "completed", label: "Concluído" },
            { value: "pending", label: "Pendente" },
            { value: "cancelled", label: "Cancelado" },
          ]}
        />
        <FilterSelect
          value={assignee}
          onChange={setAssignee}
          options={[
            { value: "all", label: "Todos os responsáveis" },
            { value: "none", label: "Sem responsável" },
            ...members.map((member) => ({ value: member.id, label: member.name })),
          ]}
        />
        {tags.length > 0 && (
          <FilterSelect
            value={tagId}
            onChange={setTagId}
            options={[{ value: "all", label: "Todas as tags" }, ...tags.map((tag) => ({ value: tag.id, label: tag.name }))]}
          />
        )}
        <Button variant="outline" size="sm" onClick={exportCsv} disabled={rows.length === 0}>
          <Download size={14} className="mr-1.5" /> Exportar CSV
        </Button>
      </div>

      <div className="text-xs text-muted-foreground">
        {ticketsQuery.isLoading ? "Carregando..." : `${rows.length} chamado${rows.length === 1 ? "" : "s"}`}
        {(ticketsQuery.data?.length ?? 0) >= 1000 && " · mostrando os 1000 mais recentes do período"}
      </div>

      <div className="overflow-x-auto rounded-xl border border-border/60">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-border/60 text-[11px] uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-3 py-2.5">Nº</th>
              <th className="px-3 py-2.5">Cliente</th>
              <th className="px-3 py-2.5">Situação</th>
              <th className="px-3 py-2.5">Responsável</th>
              <th className="px-3 py-2.5">Aberto em</th>
              <th className="px-3 py-2.5">Encerrado em</th>
              <th className="px-3 py-2.5">Duração</th>
              <th className="px-3 py-2.5">Tags</th>
            </tr>
          </thead>
          <tbody>
            {ticketsQuery.isLoading && (
              <tr>
                <td colSpan={8} className="py-8 text-center">
                  <Loader2 className="mx-auto animate-spin" size={18} />
                </td>
              </tr>
            )}
            {!ticketsQuery.isLoading && rows.length === 0 && (
              <tr>
                <td colSpan={8} className="py-8 text-center text-muted-foreground">
                  Nenhum chamado encontrado com esses filtros.
                </td>
              </tr>
            )}
            {rows.map((ticket) => (
              <tr
                key={ticket.id}
                onClick={() => setSelected(ticket)}
                className="cursor-pointer border-b border-border/40 last:border-0 hover:bg-secondary/40"
              >
                <td className="px-3 py-2.5 font-medium">#{ticket.number}</td>
                <td className="px-3 py-2.5">
                  <div>{ticket.contact_name || ticket.contact_phone}</div>
                  <div className="text-[11px] text-muted-foreground">{ticket.contact_phone}</div>
                </td>
                <td className="px-3 py-2.5">
                  {STATUS_LABEL[ticket.status]}
                  {ticket.outcome && <span className="block text-[11px] text-muted-foreground">{OUTCOME_LABEL[ticket.outcome]}</span>}
                </td>
                <td className="px-3 py-2.5">{ticket.assigned_to ? memberName.get(ticket.assigned_to) ?? "Ex-membro" : "—"}</td>
                <td className="px-3 py-2.5">{dateTime(ticket.opened_at)}</td>
                <td className="px-3 py-2.5">{dateTime(ticket.closed_at ?? ticket.resolved_at)}</td>
                <td className="px-3 py-2.5">{durationOf(ticket)}</td>
                <td className="px-3 py-2.5">
                  <div className="flex flex-wrap gap-1">
                    {(tagsByTicket.get(ticket.id) ?? []).map((id) => {
                      const tag = tagById.get(id);
                      return tag ? (
                        <span key={id} className="rounded-full px-2 py-0.5 text-[10.5px]" style={{ background: `${tag.color}33`, color: tag.color }}>
                          {tag.name}
                        </span>
                      ) : null;
                    })}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <TicketHistoryDialog ticket={selected} workspaceId={workspaceId} members={members} onClose={() => setSelected(null)} />
    </div>
  );
}

function FilterSelect({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-9 w-auto min-w-[150px]">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
