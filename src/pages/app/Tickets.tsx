import { useCallback, useMemo, useState } from "react";
import type { ColDef, ICellRendererParams, RowDragEndEvent } from "ag-grid-community";
import { AgGridReact } from "ag-grid-react";
import { AG_GRID_THEME_LEGACY } from "@/lib/agGridTheme";
import { useData } from "@/contexts/DataContext";
import type { Ticket } from "@/data/seedData";
import { nextId } from "@/data/seedData";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { TopicsEditor } from "@/components/kanban/TopicsEditor";
import { GripVertical, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

const DND_MIME = "application/x-clienthub-ticket";

const statusConfig = {
  open: { label: "Abertos", border: "hsl(var(--primary))" },
  progress: { label: "Em Andamento", border: "hsl(var(--warning))" },
  done: { label: "Resolvidos", border: "hsl(var(--success))" },
};
type StatusKey = keyof typeof statusConfig;

type TicketKind = "bug" | "melhoria";

type TicketGridCtx = {
  openTicket: (id: number) => void;
  removeTicket: (id: number) => void;
  onNativeDragStart: (e: React.DragEvent, id: number) => void;
  columnBorder: string;
  setTicketKind: (id: number, kind: TicketKind) => void;
  readOnly: boolean;
};

/** Tipos antigos (duvida/reclamação) tratados como melhoria no seletor do cartão */
function cardKind(type: string): TicketKind {
  return type === "bug" ? "bug" : "melhoria";
}

const TicketCompactCell = (p: ICellRendererParams<Ticket, unknown, TicketGridCtx>) => {
  const t = p.data!;
  const ctx = p.context!;
  const border = ctx.columnBorder;
  const kind = cardKind(t.type);
  const ro = ctx.readOnly;

  return (
    <div className="flex h-full min-h-0 items-stretch gap-1.5 py-1">
      {!ro && (
        <button
          type="button"
          draggable
          onDragStart={(e) => ctx.onNativeDragStart(e, t.id)}
          className="mt-0.5 shrink-0 cursor-grab rounded p-0.5 text-muted-foreground hover:bg-secondary hover:text-foreground active:cursor-grabbing"
          title="Arrastar para outra coluna"
          aria-label="Arrastar para outra coluna"
          onClick={(e) => e.stopPropagation()}
        >
          <GripVertical size={15} />
        </button>
      )}
      <div
        className="min-w-0 flex-1 rounded-md text-left transition-colors hover:bg-secondary/60"
        style={{ borderLeftWidth: 3, borderLeftColor: border, borderLeftStyle: "solid" }}
      >
        <button
          type="button"
          className="w-full px-1.5 py-1 text-left"
          onClick={() => ctx.openTicket(t.id)}
        >
          <div className="line-clamp-2 text-[13px] font-semibold leading-snug text-foreground">{t.title || "Sem título"}</div>
        </button>
        <div className="px-1.5 pb-1" onClick={(e) => e.stopPropagation()}>
          <div className="mb-1 flex items-center gap-1.5">
            <span className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">Tipo</span>
            <div className="inline-flex rounded-md border border-border/80 bg-secondary/50 p-0.5">
              <button
                type="button"
                disabled={ro}
                className={cn(
                  "rounded px-2 py-0.5 text-[10px] font-semibold transition-colors",
                  kind === "bug"
                    ? "bg-[hsl(var(--danger)/0.2)] text-[hsl(var(--danger))]"
                    : "text-muted-foreground hover:text-foreground",
                  ro && "pointer-events-none opacity-90"
                )}
                onClick={() => ctx.setTicketKind(t.id, "bug")}
              >
                Bug
              </button>
              <button
                type="button"
                disabled={ro}
                className={cn(
                  "rounded px-2 py-0.5 text-[10px] font-semibold transition-colors",
                  kind === "melhoria"
                    ? "bg-[hsl(var(--primary)/0.15)] text-[hsl(var(--primary))]"
                    : "text-muted-foreground hover:text-foreground",
                  ro && "pointer-events-none opacity-90"
                )}
                onClick={() => ctx.setTicketKind(t.id, "melhoria")}
              >
                Melhoria
              </button>
            </div>
          </div>
        </div>
        <button
          type="button"
          className="w-full px-1.5 pb-1.5 text-left"
          onClick={() => ctx.openTicket(t.id)}
        >
          <div className="line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
            {t.desc?.trim() ? t.desc : "Sem resumo — clique para abrir tópicos e detalhes"}
          </div>
        </button>
      </div>
      {!ro && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0 text-muted-foreground hover:text-danger"
          onClick={(e) => {
            e.stopPropagation();
            ctx.removeTicket(t.id);
          }}
          aria-label="Remover"
        >
          <Trash2 size={14} />
        </Button>
      )}
    </div>
  );
};

function KanbanColumn({
  title,
  border,
  statusKey,
  items,
  gridCtx,
  onRowDragEnd,
  onDragOverCol,
  onDropCol,
  onDragLeaveCol,
  isDropTarget,
  readOnly,
}: {
  title: string;
  border: string;
  statusKey: StatusKey;
  items: Ticket[];
  gridCtx: TicketGridCtx;
  onRowDragEnd: (e: RowDragEndEvent<Ticket>) => void;
  onDragOverCol: (e: React.DragEvent) => void;
  onDropCol: (e: React.DragEvent) => void;
  onDragLeaveCol: () => void;
  isDropTarget: boolean;
  readOnly: boolean;
}) {
  const columnDefs = useMemo<ColDef<Ticket>[]>(
    () => [
      {
        rowDrag: !readOnly,
        width: 32,
        maxWidth: 36,
        sortable: false,
        filter: false,
        suppressHeaderMenuButton: true,
        suppressHeaderFilterButton: true,
      },
      {
        colId: "body",
        flex: 1,
        minWidth: 160,
        sortable: false,
        filter: false,
        cellRenderer: TicketCompactCell,
      },
    ],
    [readOnly]
  );

  return (
    <div>
      <div className="mb-3.5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.8px] text-muted-foreground">
        <span className="h-2 w-2 rounded-full" style={{ background: border }} />
        {title}
        <span className="rounded-full border border-border bg-secondary/50 px-2 py-0.5 text-[10px] font-bold text-foreground">
          {items.length}
        </span>
      </div>
      <div
        className={`app-card-surface rounded-xl p-0 transition-[box-shadow] ${isDropTarget ? "ring-2 ring-primary/50 ring-offset-2 ring-offset-background" : ""}`}
        onDragOver={onDragOverCol}
        onDrop={onDropCol}
        onDragLeave={onDragLeaveCol}
      >
        <div className="ag-theme-quartz-dark ag-grid-app ag-grid-kanban min-h-[200px]" style={{ height: 580, width: "100%" }}>
          <AgGridReact<Ticket>
            theme={AG_GRID_THEME_LEGACY}
            rowData={items}
            columnDefs={columnDefs}
            defaultColDef={{ suppressHeaderMenuButton: true, suppressHeaderFilterButton: true }}
            getRowId={(p) => String(p.data.id)}
            context={gridCtx}
            animateRows
            suppressCellFocus
            headerHeight={0}
            rowHeight={116}
            onRowDragEnd={onRowDragEnd}
            rowDragManaged={false}
            suppressRowClickSelection
            overlayNoRowsTemplate='<span class="text-muted-foreground text-xs px-3 py-8">Nenhum ticket</span>'
          />
        </div>
      </div>
    </div>
  );
}

type TicketsProps = { embedded?: boolean };

const Tickets = ({ embedded = false }: TicketsProps) => {
  const { tickets, setTickets, canMutateWorkspace } = useData();
  const readOnly = !canMutateWorkspace;
  const [dropOver, setDropOver] = useState<StatusKey | null>(null);
  const [sheetId, setSheetId] = useState<number | null>(null);

  const selected = sheetId != null ? tickets.find((t) => t.id === sheetId) : undefined;

  const open = tickets.filter((t) => t.status === "open").sort((a, b) => a.order - b.order);
  const progress = tickets.filter((t) => t.status === "progress").sort((a, b) => a.order - b.order);
  const done = tickets.filter((t) => t.status === "done").sort((a, b) => a.order - b.order);

  const updateTicket = useCallback(
    (id: number, patch: Partial<Pick<Ticket, "title" | "desc" | "checklist" | "type">>) => {
      setTickets((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    },
    [setTickets]
  );

  const setTicketKind = useCallback(
    (id: number, kind: TicketKind) => {
      setTickets((prev) => prev.map((t) => (t.id === id ? { ...t, type: kind } : t)));
    },
    [setTickets]
  );

  const advance = useCallback(
    (id: number) => {
      setTickets((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t;
          const nextStatus = t.status === "open" ? "progress" : "done";
          const maxOrder = Math.max(-1, ...prev.filter((x) => x.status === nextStatus).map((x) => x.order));
          return { ...t, status: nextStatus, order: maxOrder + 1 };
        })
      );
    },
    [setTickets]
  );

  const removeTicket = useCallback(
    (id: number) => {
      setTickets((prev) => prev.filter((t) => t.id !== id));
      setSheetId((sid) => (sid === id ? null : sid));
    },
    [setTickets]
  );

  const onNativeDragStart = useCallback((e: React.DragEvent, id: number) => {
    e.dataTransfer.setData(DND_MIME, String(id));
    e.dataTransfer.effectAllowed = "move";
  }, []);

  const openTicket = useCallback((id: number) => setSheetId(id), []);

  const gridCtxBase = useCallback(
    (border: string): TicketGridCtx => ({
      openTicket,
      removeTicket,
      onNativeDragStart,
      columnBorder: border,
      setTicketKind,
      readOnly,
    }),
    [openTicket, removeTicket, onNativeDragStart, setTicketKind, readOnly]
  );

  const onRowDragEnd = useCallback(
    (e: RowDragEndEvent<Ticket>) => {
      if (readOnly) return;
      const dragged = e.node.data;
      const over = e.overNode?.data;
      if (!dragged || !over || dragged.id === over.id) return;
      if (dragged.status !== over.status) return;
      setTickets((prev) => {
        const col = [...prev.filter((c) => c.status === dragged.status)].sort((a, b) => a.order - b.order);
        const from = col.findIndex((c) => c.id === dragged.id);
        const to = col.findIndex((c) => c.id === over.id);
        if (from < 0 || to < 0) return prev;
        const arr = [...col];
        const [item] = arr.splice(from, 1);
        arr.splice(to, 0, item);
        const withOrder = arr.map((c, i) => ({ ...c, order: i }));
        const map = new Map(withOrder.map((c) => [c.id, c]));
        return prev.map((c) => map.get(c.id) ?? c);
      });
    },
    [setTickets, readOnly]
  );

  const moveToColumn = useCallback(
    (id: number, status: Ticket["status"]) => {
      setTickets((prev) => {
        const card = prev.find((c) => c.id === id);
        if (!card || card.status === status) return prev;
        const maxOrder = Math.max(-1, ...prev.filter((c) => c.status === status).map((c) => c.order));
        return prev.map((c) => (c.id === id ? { ...c, status, order: maxOrder + 1 } : c));
      });
    },
    [setTickets]
  );

  const handleDropCol = useCallback(
    (e: React.DragEvent, status: Ticket["status"]) => {
      if (readOnly) return;
      e.preventDefault();
      setDropOver(null);
      const raw = e.dataTransfer.getData(DND_MIME);
      const id = Number(raw);
      if (!id) return;
      moveToColumn(id, status);
    },
    [moveToColumn, readOnly]
  );

  const addTicket = useCallback(() => {
    setTickets((prev) => {
      const nid = nextId(prev);
      const maxOrder = Math.max(-1, ...prev.filter((t) => t.status === "open").map((t) => t.order));
      const today = new Date().toISOString().slice(0, 10);
      const row: Ticket = {
        id: nid,
        title: "Nova solicitação",
        client: "Cliente",
        type: "melhoria",
        priority: "media",
        csm: "",
        status: "open",
        desc: "",
        date: today,
        checklist: [],
        order: maxOrder + 1,
      };
      return [...prev, row];
    });
  }, [setTickets]);

  const colItems: Record<StatusKey, Ticket[]> = {
    open,
    progress,
    done,
  };

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          {!embedded && <div className="mb-1 text-base font-bold text-foreground">Solicitações</div>}
          <div className="text-xs text-muted-foreground">
            {open.length} abertos · {progress.length} em andamento · {done.length} resolvidos
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={addTicket}
          disabled={readOnly}
          className="shrink-0"
        >
          <Plus size={14} className="mr-1" />
          Novo ticket
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {(Object.keys(statusConfig) as StatusKey[]).map((statusKey) => {
          const cfg = statusConfig[statusKey];
          const border = cfg.border;
          return (
            <KanbanColumn
              key={statusKey}
              title={cfg.label}
              border={border}
              statusKey={statusKey}
              items={colItems[statusKey]}
              gridCtx={gridCtxBase(border)}
              onRowDragEnd={onRowDragEnd}
              isDropTarget={dropOver === statusKey}
              readOnly={readOnly}
              onDragOverCol={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                setDropOver(statusKey);
              }}
              onDropCol={(e) => handleDropCol(e, statusKey)}
              onDragLeaveCol={() => setDropOver((d) => (d === statusKey ? null : d))}
            />
          );
        })}
      </div>

      <Sheet open={sheetId != null} onOpenChange={(o) => !o && setSheetId(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
          {selected && (
            <>
              <SheetHeader>
                <SheetTitle>Detalhes da solicitação</SheetTitle>
                <SheetDescription>
                  Edite o título, o tipo (bug ou melhoria), o resumo e os tópicos. Cliente e CSM são informativos.
                </SheetDescription>
              </SheetHeader>
              <div className="mt-6 space-y-4">
                <div className="flex flex-wrap gap-2 text-[11px]">
                  <span className="rounded-md bg-secondary px-2 py-1 text-muted-foreground">#{String(selected.id).padStart(3, "0")}</span>
                  <span className="rounded-md bg-secondary px-2 py-1 text-muted-foreground">Cliente: {selected.client}</span>
                  <span className="rounded-md bg-secondary px-2 py-1 text-muted-foreground">CSM: {selected.csm || "—"}</span>
                  <span className="rounded-md bg-secondary px-2 py-1 text-muted-foreground">Data: {selected.date}</span>
                </div>
                <div>
                  <div className="mb-1.5 text-[11px] font-medium text-muted-foreground">Título</div>
                  <Input
                    value={selected.title}
                    readOnly={readOnly}
                    onChange={(e) => updateTicket(selected.id, { title: e.target.value })}
                    className="bg-secondary/40"
                  />
                </div>
                <div>
                  <div className="mb-1.5 text-[11px] font-medium text-muted-foreground">Tipo</div>
                  <div className="inline-flex rounded-lg border border-border bg-secondary/40 p-1">
                    <button
                      type="button"
                      disabled={readOnly}
                      className={cn(
                        "rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                        cardKind(selected.type) === "bug"
                          ? "bg-[hsl(var(--danger)/0.2)] text-[hsl(var(--danger))]"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                      onClick={() => updateTicket(selected.id, { type: "bug" })}
                    >
                      Bug
                    </button>
                    <button
                      type="button"
                      disabled={readOnly}
                      className={cn(
                        "rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                        cardKind(selected.type) === "melhoria"
                          ? "bg-[hsl(var(--primary)/0.15)] text-[hsl(var(--primary))]"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                      onClick={() => updateTicket(selected.id, { type: "melhoria" })}
                    >
                      Melhoria
                    </button>
                  </div>
                </div>
                <div>
                  <div className="mb-1.5 text-[11px] font-medium text-muted-foreground">Resumo</div>
                  <Textarea
                    value={selected.desc}
                    readOnly={readOnly}
                    onChange={(e) => updateTicket(selected.id, { desc: e.target.value })}
                    rows={4}
                    placeholder="Descreva o contexto da solicitação…"
                    className="resize-y bg-secondary/30"
                  />
                </div>
                <TopicsEditor
                  topics={selected.checklist}
                  readOnly={readOnly}
                  onChange={(checklist) => updateTicket(selected.id, { checklist })}
                />
                {!readOnly && (
                  <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                    {selected.status !== "done" && (
                      <Button type="button" className="flex-1" variant="default" onClick={() => advance(selected.id)}>
                        {selected.status === "open" ? "→ Iniciar" : "→ Resolver"}
                      </Button>
                    )}
                    <Button type="button" variant="destructive" className="flex-1" onClick={() => removeTicket(selected.id)}>
                      <Trash2 size={14} className="mr-2" />
                      Excluir
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default Tickets;
