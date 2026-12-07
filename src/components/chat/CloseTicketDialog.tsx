import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, PauseCircle, XCircle } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { closeTicket, type TicketOutcome } from "@/lib/chat/api";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticketId: string;
  ticketNumber: number;
  onClosed: () => void;
};

const OPTIONS: Array<{
  id: TicketOutcome;
  label: string;
  hint: string;
  noteRequired: boolean;
  icon: typeof CheckCircle2;
  tone: string;
}> = [
  {
    id: "completed",
    label: "Concluído",
    hint: "Demanda resolvida com o cliente.",
    noteRequired: false,
    icon: CheckCircle2,
    tone: "border-emerald-500/60 bg-emerald-500/10 text-emerald-400",
  },
  {
    id: "pending",
    label: "Pendente",
    hint: "Continua nos próximos dias. Fica no quadro até ser retomado.",
    noteRequired: true,
    icon: PauseCircle,
    tone: "border-amber-500/60 bg-amber-500/10 text-amber-400",
  },
  {
    id: "cancelled",
    label: "Cancelado",
    hint: "Sem continuidade (desistência, engano, duplicado…).",
    noteRequired: true,
    icon: XCircle,
    tone: "border-slate-500/60 bg-slate-500/10 text-slate-300",
  },
];

export function CloseTicketDialog({ open, onOpenChange, ticketId, ticketNumber, onClosed }: Props) {
  const [outcome, setOutcome] = useState<TicketOutcome>("completed");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setOutcome("completed");
      setNote("");
    }
  }, [open]);

  const selected = OPTIONS.find((option) => option.id === outcome)!;
  const missingNote = selected.noteRequired && !note.trim();

  const submit = async () => {
    setBusy(true);
    try {
      await closeTicket(ticketId, outcome, note);
      toast.success(
        outcome === "pending"
          ? `Atendimento #${ticketNumber} marcado como pendente.`
          : `Atendimento #${ticketNumber} encerrado.`,
      );
      onOpenChange(false);
      onClosed();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível encerrar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Encerrar atendimento #{ticketNumber}</DialogTitle>
          <DialogDescription>
            Ao encerrar, um card é criado no quadro de atendimentos com o resultado escolhido.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          {OPTIONS.map((option) => {
            const Icon = option.icon;
            const active = outcome === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setOutcome(option.id)}
                className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors ${
                  active ? option.tone : "border-border/70 hover:bg-secondary/50"
                }`}
              >
                <Icon size={18} className="mt-0.5 shrink-0" />
                <span>
                  <span className="block text-[13px] font-semibold">{option.label}</span>
                  <span className="block text-[12px] opacity-80">{option.hint}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="space-y-1.5">
          <label className="text-[12px] font-medium" htmlFor="close-note">
            {selected.noteRequired ? "Motivo (obrigatório)" : "Observação (opcional)"}
          </label>
          <Textarea
            id="close-note"
            rows={3}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={
              outcome === "pending"
                ? "O que falta para concluir? Ex.: aguardando documento do cliente"
                : outcome === "cancelled"
                  ? "Por que foi cancelado?"
                  : "Resumo do que foi resolvido"
            }
            maxLength={500}
          />
        </div>

        <Button onClick={submit} disabled={busy || missingNote}>
          {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Encerrar atendimento
        </Button>
      </DialogContent>
    </Dialog>
  );
}
