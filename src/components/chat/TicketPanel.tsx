import { useState } from "react";
import { CheckCircle2, Clock, RotateCcw, Tag as TagIcon, UserCheck, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CloseTicketDialog } from "@/components/chat/CloseTicketDialog";
import { Input } from "@/components/ui/input";
import {
  addTicketTag,
  assignTicket,
  createTag,
  removeTicketTag,
  reopenTicket,
  type ChatTag,
  type ChatTicket,
  type TeamMember,
} from "@/lib/chat/api";
import { formatDuration, SLA_TEXT_CLASS, slaTone, TAG_COLORS } from "@/lib/chat/format";
import type { Client } from "@/data/seedData";

type Props = {
  workspaceId: string;
  ticket: ChatTicket;
  history: ChatTicket[];
  client?: Client;
  isGroup?: boolean;
  members: TeamMember[];
  allTags: ChatTag[];
  ticketTags: ChatTag[];
  currentUserId: string;
  canWrite: boolean;
  canManage: boolean;
  now: number;
  onChanged: () => void;
};

const healthLabel: Record<string, string> = { green: "Saudável", yellow: "Atenção", red: "Risco" };

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 text-[12px]">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="min-w-0 text-right font-medium">{children}</span>
    </div>
  );
}

export function TicketPanel({
  workspaceId,
  ticket,
  history,
  client,
  isGroup,
  members,
  allTags,
  ticketTags,
  currentUserId,
  canWrite,
  canManage,
  now,
  onChanged,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [tagInput, setTagInput] = useState("");
  const [closeOpen, setCloseOpen] = useState(false);

  const nameOf = (id: string | null) => (id ? members.find((m) => m.id === id)?.name ?? "—" : null);
  const isActive = ticket.status !== "resolved";
  const isPending = ticket.status === "pending";
  const openedAt = new Date(ticket.opened_at).getTime();
  const openFor = (isActive ? now : new Date(ticket.resolved_at ?? now).getTime()) - openedAt;
  const outcomeLabel: Record<string, string> = { completed: "Concluído", pending: "Pendente", cancelled: "Cancelado" };
  const firstResponse = ticket.first_response_at
    ? new Date(ticket.first_response_at).getTime() - openedAt
    : null;

  const run = async (fn: () => Promise<unknown>, okMessage?: string) => {
    setBusy(true);
    try {
      await fn();
      if (okMessage) toast.success(okMessage);
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível concluir a ação.");
    } finally {
      setBusy(false);
    }
  };

  const applyTag = (tag: ChatTag) => run(() => addTicketTag(workspaceId, ticket.id, tag.id));

  const submitTag = () =>
    run(async () => {
      const name = tagInput.trim();
      if (!name) return;
      const existing = allTags.find((tag) => tag.name.toLowerCase() === name.toLowerCase());
      const tag = existing ?? (await createTag(workspaceId, name, TAG_COLORS[allTags.length % TAG_COLORS.length]));
      await addTicketTag(workspaceId, ticket.id, tag.id);
      setTagInput("");
    });

  const availableTags = allTags.filter((tag) => !ticketTags.some((applied) => applied.id === tag.id));
  const previous = history.filter((item) => item.id !== ticket.id).reverse();

  return (
    <aside className="hidden w-[300px] shrink-0 flex-col gap-5 overflow-y-auto border-l border-border/60 p-4 xl:flex">
      {/* Chamado */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-[13px] font-semibold">Chamado #{ticket.number}</h3>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              isPending
                ? "bg-orange-500/15 text-orange-400"
                : isActive
                  ? "bg-amber-500/15 text-amber-400"
                  : ticket.outcome === "cancelled"
                    ? "bg-slate-500/20 text-slate-300"
                    : "bg-emerald-500/15 text-emerald-400"
            }`}
          >
            {isPending ? "Pendente" : isActive ? "Aberto" : ticket.outcome ? outcomeLabel[ticket.outcome] : "Encerrado"}
          </span>
        </div>

        <div className="space-y-2 rounded-lg border border-border/60 bg-secondary/30 p-3">
          <Row label={isActive ? "Aberto há" : "Duração"}>
            <span className={isActive && !isPending ? SLA_TEXT_CLASS[slaTone(openFor)] : ""}>
              <Clock size={12} className="mr-1 inline -translate-y-px" />
              {formatDuration(openFor)}
            </span>
          </Row>
          <Row label="1ª resposta">
            {firstResponse != null ? (
              formatDuration(firstResponse)
            ) : isActive ? (
              <span className="text-amber-400">aguardando</span>
            ) : (
              "—"
            )}
          </Row>
          <Row label="Aberto em">
            {new Date(ticket.opened_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
          </Row>
          <Row label="Responsável">
            {ticket.assigned_to ? nameOf(ticket.assigned_to) : <span className="text-muted-foreground">Na fila</span>}
          </Row>
          {!isActive && ticket.resolved_at && (
            <Row label="Encerrado por">
              {nameOf(ticket.resolved_by) ?? "—"}
            </Row>
          )}
        </div>
        {ticket.closing_note && (
          <p className="rounded-lg border border-border/60 bg-secondary/30 p-3 text-[12px] text-muted-foreground">
            <span className="font-semibold text-foreground">Nota: </span>
            {ticket.closing_note}
          </p>
        )}

        {canWrite && isActive && (
          <div className="space-y-2">
            <select
              value={ticket.assigned_to ?? ""}
              disabled={busy}
              onChange={(event) => run(() => assignTicket(ticket.id, event.target.value || null))}
              className="w-full rounded-md border border-border bg-secondary/60 px-2 py-2 text-[12px] outline-none focus:border-primary/50"
            >
              <option value="">Na fila (sem responsável)</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                  {member.id === currentUserId ? " (você)" : ""}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              {ticket.assigned_to !== currentUserId && (
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  disabled={busy}
                  onClick={() => run(() => assignTicket(ticket.id, currentUserId), "Chamado assumido.")}
                >
                  <UserCheck size={14} className="mr-1.5" /> Assumir
                </Button>
              )}
              {isPending && (
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  disabled={busy}
                  onClick={() => run(() => reopenTicket(ticket.id), "Atendimento retomado.")}
                >
                  <RotateCcw size={14} className="mr-1.5" /> Retomar
                </Button>
              )}
              <Button size="sm" className="flex-1" disabled={busy} onClick={() => setCloseOpen(true)}>
                <CheckCircle2 size={14} className="mr-1.5" />
                Encerrar
              </Button>
            </div>
          </div>
        )}

        {canWrite && !isActive && (
          <Button
            size="sm"
            variant="outline"
            className="w-full"
            disabled={busy}
            onClick={() => run(() => reopenTicket(ticket.id), "Atendimento reaberto.")}
          >
            <RotateCcw size={14} className="mr-1.5" /> Reabrir atendimento
          </Button>
        )}
        <CloseTicketDialog
          open={closeOpen}
          onOpenChange={setCloseOpen}
          ticketId={ticket.id}
          ticketNumber={ticket.number}
          onClosed={onChanged}
        />
      </section>

      {/* Tags */}
      <section className="space-y-2">
        <h3 className="flex items-center gap-1.5 text-[13px] font-semibold">
          <TagIcon size={13} /> Tags
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {ticketTags.length === 0 && <span className="text-[12px] text-muted-foreground">Nenhuma tag</span>}
          {ticketTags.map((tag) => (
            <span
              key={tag.id}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-white"
              style={{ backgroundColor: tag.color }}
            >
              {tag.name}
              {canWrite && (
                <button
                  type="button"
                  aria-label={`Remover ${tag.name}`}
                  onClick={() => run(() => removeTicketTag(ticket.id, tag.id))}
                >
                  <X size={11} />
                </button>
              )}
            </span>
          ))}
        </div>
        {canWrite && (
          <>
            {availableTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {availableTags.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    disabled={busy}
                    onClick={() => applyTag(tag)}
                    className="rounded-full border px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
                    style={{ borderColor: tag.color }}
                  >
                    + {tag.name}
                  </button>
                ))}
              </div>
            )}
            <Input
              value={tagInput}
              onChange={(event) => setTagInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void submitTag();
                }
              }}
              placeholder="Nova tag + Enter"
              maxLength={30}
              className="h-8 text-[12px]"
            />
          </>
        )}
        {!canManage && canWrite && (
          <p className="text-[11px] text-muted-foreground">Apenas administradores excluem tags do workspace.</p>
        )}
      </section>

      {/* Cliente */}
      <section className="space-y-2">
        <h3 className="text-[13px] font-semibold">Cliente</h3>
        {client ? (
          <div className="space-y-2 rounded-lg border border-border/60 bg-secondary/30 p-3">
            <Row label="Nome">{client.nome}</Row>
            <Row label="Local">
              {client.cidade}/{client.estado}
            </Row>
            <Row label="Saúde">{healthLabel[client.saude] ?? client.saude}</Row>
            <Row label="NPS">{client.nps}</Row>
            <Row label="CSM">{client.csm}</Row>
          </div>
        ) : isGroup ? (
          <p className="text-[12px] text-muted-foreground">Conversa de grupo do WhatsApp.</p>
        ) : (
          <p className="text-[12px] text-muted-foreground">
            Número não cadastrado em Clientes. Cadastre o telefone para vincular automaticamente.
          </p>
        )}
      </section>

      {/* Histórico */}
      {previous.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-[13px] font-semibold">Chamados anteriores</h3>
          <ul className="space-y-1.5">
            {previous.map((item) => {
              const total =
                new Date(item.resolved_at ?? now).getTime() - new Date(item.opened_at).getTime();
              return (
                <li key={item.id} className="flex items-center justify-between text-[12px] text-muted-foreground">
                  <span>
                    #{item.number} ·{" "}
                    {new Date(item.opened_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}
                  </span>
                  <span>
                    {item.outcome === "cancelled"
                      ? "cancelado"
                      : item.status === "resolved"
                        ? "concluído"
                        : item.status === "pending"
                          ? "pendente"
                          : "aberto"}{" "}
                    · {formatDuration(total)}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </aside>
  );
}
