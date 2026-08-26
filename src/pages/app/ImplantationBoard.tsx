import { useCallback, useMemo, useState } from "react";
import type { ColDef, ICellRendererParams, RowDragEndEvent } from "ag-grid-community";
import { AgGridReact } from "ag-grid-react";
import { AG_GRID_THEME_LEGACY } from "@/lib/agGridTheme";
import { useData } from "@/contexts/DataContext";
import type { ImplantationCard, ImplantationStatus } from "@/data/seedData";
import { nextId } from "@/data/seedData";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { TopicsEditor } from "@/components/kanban/TopicsEditor";
import { GripVertical, Plus, Trash2 } from "lucide-react";

const DND_MIME = "application/x-clienthub-implantation";

const colConfig: { status: ImplantationStatus; label: string; border: string }[] = [
  { status: "progress", label: "Em andamento", border: "hsl(var(--primary))" },
  { status: "blocked", label: "Impedimento", border: "hsl(var(--warning))" },
  { status: "done", label: "Concluído", border: "hsl(var(--success))" },
];

type GridCtx = {
  openCard: (id: number) => void;
  removeCard: (id: number) => void;
  onNativeDragStart: (e: React.DragEvent, id: number) => void;
  columnBorder: string;
  readOnly: boolean;
};

const ImplantCompactCell = (p: ICellRendererParams<ImplantationCard, unknown, GridCtx>) => {
  const c = p.data!;
  const ctx = p.context!;
  const border = ctx.columnBorder;
  const ro = ctx.readOnly;

  return (
    <div className="flex h-full min-h-0 items-stretch gap-1.5 py-1">
      {!ro && (
        <button
          type="button"
          draggable
          onDragStart={(e) => ctx.onNativeDragStart(e, c.id)}
          className="mt-0.5 shrink-0 cursor-grab rounded p-0.5 text-muted-foreground hover:bg-secondary hover:text-foreground active:cursor-grabbing"
          title="Arrastar para outra coluna"
          aria-label="Arrastar para outra coluna"
          onClick={(e) => e.stopPropagation()}
        >
          <GripVertical size={15} />
        </button>
      )}
      <button
        type="button"
        className="min-w-0 flex-1 rounded-md px-1.5 py-1 text-left transition-colors hover:bg-secondary/60"
        style={{ borderLeftWidth: 3, borderLeftColor: border, borderLeftStyle: "solid" }}
        onClick={() => ctx.openCard(c.id)}
      >
        <div className="line-clamp-2 text-[13px] font-semibold leading-snug text-foreground">{c.title || "Sem título"}</div>
        <div className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
          {c.description?.trim() ? c.description : "Sem resumo — clique para editar e adicionar tópicos"}
        </div>
      </button>
      {!ro && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0 text-muted-foreground hover:text-danger"
          onClick={(e) => {
            e.stopPropagation();
            ctx.removeCard(c.id);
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
  status,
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
  status: ImplantationStatus;
  items: ImplantationCard[];
  gridCtx: GridCtx;
  onRowDragEnd: (e: RowDragEndEvent<ImplantationCard>) => void;
  onDragOverCol: (e: React.DragEvent) => void;
  onDropCol: (e: React.DragEvent) => void;
  onDragLeaveCol: () => void;
  isDropTarget: boolean;
  readOnly: boolean;
}) {
  const columnDefs = useMemo<ColDef<ImplantationCard>[]>(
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
        cellRenderer: ImplantCompactCell,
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
          <AgGridReact<ImplantationCard>
            theme={AG_GRID_THEME_LEGACY}
            rowData={items}
            columnDefs={columnDefs}
            defaultColDef={{ suppressHeaderMenuButton: true, suppressHeaderFilterButton: true }}
            getRowId={(p) => String(p.data.id)}
            context={gridCtx}
            animateRows
            suppressCellFocus
            headerHeight={0}
            rowHeight={100}
            onRowDragEnd={onRowDragEnd}
            rowDragManaged={false}
            suppressRowClickSelection
            overlayNoRowsTemplate='<span class="text-muted-foreground text-xs px-3 py-8">Arraste um cartão aqui ou crie um novo</span>'
          />
        </div>
      </div>
    </div>
  );
}

const ImplantationBoard = () => {
  const { implantationCards, setImplantationCards, canMutateWorkspace } = useData();
  const readOnly = !canMutateWorkspace;
  const [dropOver, setDropOver] = useState<ImplantationStatus | null>(null);
  const [sheetId, setSheetId] = useState<number | null>(null);

  const selected = sheetId != null ? implantationCards.find((c) => c.id === sheetId) : undefined;

  const updateCard = useCallback(
    (id: number, patch: Partial<Pick<ImplantationCard, "title" | "description" | "checklist">>) => {
      setImplantationCards((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    },
    [setImplantationCards]
  );

  const removeCard = useCallback(
    (id: number) => {
      setImplantationCards((prev) => prev.filter((c) => c.id !== id));
      setSheetId((sid) => (sid === id ? null : sid));
    },
    [setImplantationCards]
  );

  const onNativeDragStart = useCallback((e: React.DragEvent, id: number) => {
    e.dataTransfer.setData(DND_MIME, String(id));
    e.dataTransfer.effectAllowed = "move";
  }, []);

  const openCard = useCallback((id: number) => setSheetId(id), []);

  const gridCtxBase = useCallback(
    (border: string): GridCtx => ({
      openCard,
      removeCard,
      onNativeDragStart,
      columnBorder: border,
      readOnly,
    }),
    [openCard, removeCard, onNativeDragStart, readOnly]
  );

  const onRowDragEnd = useCallback(
    (e: RowDragEndEvent<ImplantationCard>) => {
      if (readOnly) return;
      const dragged = e.node.data;
      const over = e.overNode?.data;
      if (!dragged || !over || dragged.id === over.id) return;
      if (dragged.status !== over.status) return;
      setImplantationCards((prev) => {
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
    [setImplantationCards, readOnly]
  );

  const moveToColumn = useCallback(
    (id: number, status: ImplantationStatus) => {
      setImplantationCards((prev) => {
        const card = prev.find((c) => c.id === id);
        if (!card || card.status === status) return prev;
        const maxOrder = Math.max(-1, ...prev.filter((c) => c.status === status).map((c) => c.order));
        return prev.map((c) => (c.id === id ? { ...c, status, order: maxOrder + 1 } : c));
      });
    },
    [setImplantationCards]
  );

  const handleDropCol = useCallback(
    (e: React.DragEvent, status: ImplantationStatus) => {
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

  const addCard = useCallback(() => {
    setImplantationCards((prev) => {
      const nid = nextId(prev);
      const maxOrder = Math.max(-1, ...prev.filter((c) => c.status === "progress").map((c) => c.order));
      const card: ImplantationCard = {
        id: nid,
        title: "Nova implantação",
        description: "",
        checklist: [],
        status: "progress",
        order: maxOrder + 1,
      };
      return [...prev, card];
    });
  }, [setImplantationCards]);

  const byStatus = useCallback(
    (s: ImplantationStatus) =>
      implantationCards.filter((c) => c.status === s).sort((a, b) => a.order - b.order),
    [implantationCards]
  );

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-base font-bold text-foreground">Implantação</div>
          <div className="text-xs text-muted-foreground">
            Cartão compacto com título e resumo. Clique no cartão para tópicos. Ícone ⋮⋮ arrasta entre colunas; na grelha,
            arraste pela primeira coluna para reordenar.
          </div>
        </div>
        <Button type="button" size="sm" onClick={addCard} disabled={readOnly} className="shrink-0">
          <Plus size={14} className="mr-1" />
          Novo cartão
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {colConfig.map((col) => (
          <KanbanColumn
            key={col.status}
            title={col.label}
            border={col.border}
            status={col.status}
            items={byStatus(col.status)}
            gridCtx={gridCtxBase(col.border)}
            onRowDragEnd={onRowDragEnd}
            isDropTarget={dropOver === col.status}
            readOnly={readOnly}
            onDragOverCol={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              setDropOver(col.status);
            }}
            onDropCol={(e) => handleDropCol(e, col.status)}
            onDragLeaveCol={() => setDropOver((d) => (d === col.status ? null : d))}
          />
        ))}
      </div>

      <Sheet open={sheetId != null} onOpenChange={(o) => !o && setSheetId(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
          {selected && (
            <>
              <SheetHeader>
                <SheetTitle>Detalhes da implantação</SheetTitle>
                <SheetDescription>Edite o título, o resumo e cadastre tópicos no checklist.</SheetDescription>
              </SheetHeader>
              <div className="mt-6 space-y-4">
                <div>
                  <div className="mb-1.5 text-[11px] font-medium text-muted-foreground">Título</div>
                  <Input
                    value={selected.title}
                    readOnly={readOnly}
                    onChange={(e) => updateCard(selected.id, { title: e.target.value })}
                    className="bg-secondary/40"
                  />
                </div>
                <div>
                  <div className="mb-1.5 text-[11px] font-medium text-muted-foreground">Resumo</div>
                  <Textarea
                    value={selected.description}
                    readOnly={readOnly}
                    onChange={(e) => updateCard(selected.id, { description: e.target.value })}
                    rows={4}
                    placeholder="Descrição ou contexto…"
                    className="resize-y bg-secondary/30"
                  />
                </div>
                <TopicsEditor
                  topics={selected.checklist}
                  readOnly={readOnly}
                  onChange={(checklist) => updateCard(selected.id, { checklist })}
                />
                {!readOnly && (
                  <Button type="button" variant="destructive" className="w-full" onClick={() => removeCard(selected.id)}>
                    <Trash2 size={14} className="mr-2" />
                    Excluir cartão
                  </Button>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default ImplantationBoard;
