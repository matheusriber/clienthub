import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Loader2, MessageCircle } from "lucide-react";
import { Link } from "react-router-dom";
import {
  fetchTicketEvents,
  fetchTicketMessages,
  type ChatMessage,
  type ChatTicketEvent,
  type HistoryTicket,
  type TeamMember,
} from "@/lib/chat/api";
import { formatDuration, OUTCOME_LABEL, STATUS_LABEL } from "@/lib/chat/format";
import { MessageMedia } from "@/components/chat/MessageMedia";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const MEDIA_LABEL: Record<string, string> = {
  audio: "Áudio",
  image: "Imagem",
  video: "Vídeo",
  document: "Documento",
  sticker: "Figurinha",
  other: "Anexo",
};

const dateTime = (iso: string) => new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

function describeEvent(event: ChatTicketEvent, nameOf: (id: string | null) => string): string {
  const actor = event.actor_id ? nameOf(event.actor_id) : "Sistema";
  switch (event.event_type) {
    case "opened":
      return "Chamado aberto";
    case "assigned":
      return event.target_user_id && event.target_user_id === event.actor_id
        ? `${actor} assumiu o chamado`
        : `${actor} atribuiu o chamado a ${nameOf(event.target_user_id)}`;
    case "unassigned":
      return `${actor} devolveu o chamado para a fila`;
    case "closed":
      return `${actor} encerrou como ${OUTCOME_LABEL[event.outcome ?? "completed"] ?? event.outcome}`;
    case "pending":
      return `${actor} marcou como Pendente`;
    case "reopened":
      return `${actor} reabriu o chamado`;
    case "resumed":
      return "Atendimento retomado (cliente ou atendente voltou a escrever)";
    case "moved":
      return `${actor} moveu o card de "${event.from_value ?? "sem coluna"}" para "${event.to_value ?? "sem coluna"}"`;
    case "tag_added":
      return `${actor} adicionou a tag "${event.to_value}"`;
    case "tag_removed":
      return `${actor} removeu a tag "${event.from_value}"`;
    default:
      return event.event_type;
  }
}

function buildTranscript(
  ticket: HistoryTicket,
  messages: ChatMessage[],
  events: ChatTicketEvent[],
  nameOf: (id: string | null) => string,
): string {
  const contact = ticket.contact_name || ticket.contact_phone;
  const lines: string[] = [
    `CHAMADO #${ticket.number}`,
    `Cliente: ${contact} (${ticket.contact_phone})`,
    `Situação: ${STATUS_LABEL[ticket.status] ?? ticket.status}${ticket.outcome ? ` · ${OUTCOME_LABEL[ticket.outcome]}` : ""}`,
    `Responsável: ${nameOf(ticket.assigned_to)}`,
    `Aberto em: ${dateTime(ticket.opened_at)}`,
    ...(ticket.closed_at ? [`Encerrado em: ${dateTime(ticket.closed_at)}`] : []),
    ...(ticket.closing_note ? [`Observação: ${ticket.closing_note}`] : []),
    "",
    "REGISTRO",
    ...events.map((event) => `[${dateTime(event.created_at)}] ${describeEvent(event, nameOf)}${event.note ? ` — ${event.note}` : ""}`),
    "",
    "CONVERSA",
    ...messages.map((message) => {
      const who = message.direction === "out" ? nameOf(message.sent_by) || "Atendente" : contact;
      const media = message.media_type ? `[${MEDIA_LABEL[message.media_type] ?? "Anexo"}] ` : "";
      return `[${dateTime(message.created_at)}] ${who}: ${media}${message.body}`;
    }),
  ];
  return lines.join("\n");
}

function download(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function TicketHistoryDialog({
  ticket,
  workspaceId,
  members,
  onClose,
}: {
  ticket: HistoryTicket | null;
  workspaceId: string;
  members: TeamMember[];
  onClose: () => void;
}) {
  const memberName = useMemo(() => new Map(members.map((member) => [member.id, member.name])), [members]);
  const nameOf = (id: string | null) => (id ? memberName.get(id) ?? "Ex-membro" : "");

  const messagesQuery = useQuery({
    queryKey: ["chat-history-messages", ticket?.id],
    queryFn: () => fetchTicketMessages(ticket!.id),
    enabled: !!ticket,
  });
  const eventsQuery = useQuery({
    queryKey: ["chat-history-events", ticket?.id],
    queryFn: () => fetchTicketEvents(ticket!.id),
    enabled: !!ticket,
  });

  const messages = messagesQuery.data ?? [];
  const events = eventsQuery.data ?? [];
  const closedAt = ticket?.closed_at ?? ticket?.resolved_at ?? null;
  const duration = ticket && closedAt ? formatDuration(new Date(closedAt).getTime() - new Date(ticket.opened_at).getTime()) : null;

  return (
    <Dialog open={!!ticket} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[88vh] max-w-3xl flex-col gap-4">
        {ticket && (
          <>
            <DialogHeader>
              <DialogTitle>
                Chamado #{ticket.number} · {ticket.contact_name || ticket.contact_phone}
              </DialogTitle>
              <DialogDescription>
                {ticket.contact_phone} · {STATUS_LABEL[ticket.status]}
                {ticket.outcome ? ` · ${OUTCOME_LABEL[ticket.outcome]}` : ""}
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-2 gap-x-6 gap-y-1 rounded-lg border border-border/60 p-3 text-[13px] sm:grid-cols-4">
              <Info label="Aberto em" value={dateTime(ticket.opened_at)} />
              <Info label="Encerrado em" value={closedAt ? dateTime(closedAt) : "—"} />
              <Info label="Duração" value={duration ?? "em andamento"} />
              <Info label="Responsável" value={nameOf(ticket.assigned_to) || "Sem responsável"} />
              {ticket.closing_note && (
                <div className="col-span-2 sm:col-span-4">
                  <span className="text-muted-foreground">Observação: </span>
                  {ticket.closing_note}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={messagesQuery.isLoading || eventsQuery.isLoading}
                onClick={() =>
                  download(`chamado-${ticket.number}.txt`, buildTranscript(ticket, messages, events, nameOf))
                }
              >
                <Download size={14} className="mr-1.5" /> Baixar conversa (.txt)
              </Button>
              <Button size="sm" variant="outline" asChild>
                <Link to={`/app/conversas?c=${ticket.conversation_id}`}>
                  <MessageCircle size={14} className="mr-1.5" /> Abrir conversa
                </Link>
              </Button>
            </div>

            <Tabs defaultValue="conversa" className="flex min-h-0 flex-1 flex-col">
              <TabsList className="w-fit">
                <TabsTrigger value="conversa">Conversa ({messages.length})</TabsTrigger>
                <TabsTrigger value="registro">Registro ({events.length})</TabsTrigger>
              </TabsList>

              <TabsContent value="conversa" className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-border/60 p-3">
                {messagesQuery.isLoading ? (
                  <Loader2 className="mx-auto my-6 animate-spin" size={18} />
                ) : messages.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma mensagem neste chamado.</p>
                ) : (
                  <div className="space-y-2">
                    {messages.map((message) => {
                      const mine = message.direction === "out";
                      return (
                        <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                          <div
                            className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-[13.5px] ${
                              mine ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-secondary text-foreground"
                            }`}
                          >
                            <div className="mb-0.5 text-[11px] font-medium opacity-70">
                              {mine ? nameOf(message.sent_by) || "Atendente" : ticket.contact_name || ticket.contact_phone}
                            </div>
                            {message.media_type && message.media_type !== "other" && (
                              <div className={message.body ? "mb-1.5" : ""}>
                                <MessageMedia message={message} workspaceId={workspaceId} />
                              </div>
                            )}
                            {message.body && <p className="whitespace-pre-wrap break-words">{message.body}</p>}
                            <div className="mt-1 text-right text-[10px] opacity-70">{dateTime(message.created_at)}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="registro" className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-border/60 p-3">
                {eventsQuery.isLoading ? (
                  <Loader2 className="mx-auto my-6 animate-spin" size={18} />
                ) : (
                  <ol className="space-y-3">
                    {events.map((event) => (
                      <li key={event.id} className="flex gap-3 text-[13px]">
                        <span className="w-32 shrink-0 text-muted-foreground">{dateTime(event.created_at)}</span>
                        <span>
                          {describeEvent(event, nameOf)}
                          {event.note && <span className="block text-muted-foreground">Obs.: {event.note}</span>}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </TabsContent>
            </Tabs>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div>{value}</div>
    </div>
  );
}
