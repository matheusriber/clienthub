import { useState } from "react";
import { ArrowDown, ArrowUp, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { deleteBoardColumn, saveBoardColumn, type BoardColumn, type TicketOutcome } from "@/lib/chat/api";
import { TAG_COLORS } from "@/lib/chat/format";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  columns: BoardColumn[];
  onChanged: () => void;
};

const OUTCOME_LABEL: Record<string, string> = {
  "": "Sem resultado (só organização)",
  completed: "Marca como Concluído",
  pending: "Marca como Pendente",
  cancelled: "Marca como Cancelado",
};

export function BoardSettingsDialog({ open, onOpenChange, workspaceId, columns, onChanged }: Props) {
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  };

  const update = (column: BoardColumn, patch: Partial<BoardColumn>) =>
    run(() =>
      saveBoardColumn(workspaceId, {
        id: column.id,
        name: patch.name ?? column.name,
        color: patch.color ?? column.color,
        position: patch.position ?? column.position,
        outcome: (patch.outcome === undefined ? column.outcome : patch.outcome) as TicketOutcome | null,
      }),
    );

  const swap = (index: number, direction: -1 | 1) => {
    const a = columns[index];
    const b = columns[index + direction];
    if (!a || !b) return;
    void run(async () => {
      await saveBoardColumn(workspaceId, { id: a.id, name: a.name, color: a.color, position: b.position, outcome: a.outcome });
      await saveBoardColumn(workspaceId, { id: b.id, name: b.name, color: b.color, position: a.position, outcome: b.outcome });
    });
  };

  const add = () =>
    run(() =>
      saveBoardColumn(workspaceId, {
        name: "Nova coluna",
        color: TAG_COLORS[columns.length % TAG_COLORS.length],
        position: (columns[columns.length - 1]?.position ?? -1) + 1,
        outcome: null,
      }),
    );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Colunas do quadro</DialogTitle>
          <DialogDescription>
            Defina nomes, ordem e quantidade de colunas. Uma coluna com resultado aplica esse resultado ao atendimento
            quando o card é movido para ela.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
          {columns.map((column, index) => (
            <div key={column.id} className="flex items-center gap-2 rounded-lg border border-border/60 p-2">
              <input
                type="color"
                disabled={busy}
                onBlur={(event) => {
                  if (event.target.value !== column.color) void update(column, { color: event.target.value });
                }}
                defaultValue={column.color}
                className="h-8 w-8 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                aria-label="Cor da coluna"
              />
              <Input
                defaultValue={column.name}
                disabled={busy}
                maxLength={40}
                className="h-8 min-w-0 flex-1 text-[13px]"
                onBlur={(event) => {
                  const value = event.target.value.trim();
                  if (value && value !== column.name) void update(column, { name: value });
                }}
              />
              <select
                value={column.outcome ?? ""}
                disabled={busy}
                onChange={(event) =>
                  void update(column, { outcome: (event.target.value || null) as TicketOutcome | null })
                }
                className="h-8 w-[170px] shrink-0 rounded-md border border-border bg-secondary/60 px-2 text-[12px]"
              >
                {Object.entries(OUTCOME_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <Button size="icon" variant="ghost" className="h-8 w-8" disabled={busy || index === 0} onClick={() => swap(index, -1)}>
                <ArrowUp size={14} />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                disabled={busy || index === columns.length - 1}
                onClick={() => swap(index, 1)}
              >
                <ArrowDown size={14} />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 text-red-400"
                disabled={busy || columns.length <= 1}
                onClick={() => {
                  if (window.confirm(`Excluir a coluna "${column.name}"? Os cards dela vão para a coluna do respectivo resultado.`)) {
                    void run(() => deleteBoardColumn(column.id));
                  }
                }}
              >
                <Trash2 size={14} />
              </Button>
            </div>
          ))}
        </div>

        <Button variant="outline" onClick={add} disabled={busy}>
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus size={14} className="mr-2" />}
          Adicionar coluna
        </Button>
      </DialogContent>
    </Dialog>
  );
}
