import { useMemo } from "react";
import type { ColDef, ICellRendererParams, ValueGetterParams } from "ag-grid-community";
import { AgGridReact } from "ag-grid-react";
import { AG_GRID_THEME_LEGACY } from "@/lib/agGridTheme";
import { useData } from "@/contexts/DataContext";
import type { Client } from "@/data/seedData";
import { calcHealth, fmtMRR, fmtDate } from "@/data/seedData";

const healthLabel: Record<string, string> = { green: "Saudável", yellow: "Atenção", red: "Em Risco" };
const healthColors: Record<string, { bg: string; text: string; dot: string }> = {
  green: { bg: "hsl(var(--success) / 0.15)", text: "hsl(var(--success))", dot: "hsl(var(--success))" },
  yellow: { bg: "hsl(var(--warning) / 0.15)", text: "hsl(var(--warning))", dot: "hsl(var(--warning))" },
  red: { bg: "hsl(var(--danger) / 0.15)", text: "hsl(var(--danger))", dot: "hsl(var(--danger))" },
};

const Top10 = () => {
  const { clients } = useData();
  const sorted = [...clients].sort((a, b) => b.mrr - a.mrr);
  const top = sorted.slice(0, Math.max(1, Math.ceil(clients.length * 0.1)));

  const rowData = useMemo(
    () =>
      top.map((c, i) => ({
        ...c,
        rank: i + 1,
      })),
    [top]
  );

  type Row = Client & { rank: number };

  const columnDefs = useMemo<ColDef<Row>[]>(
    () => [
      {
        colId: "rank",
        headerName: "#",
        field: "rank",
        width: 56,
        maxWidth: 64,
        pinned: "left",
      },
      { field: "nome", headerName: "Cliente", minWidth: 160, flex: 1.2 },
      { field: "unidades", headerName: "Unid.", width: 88 },
      {
        field: "mrr",
        headerName: "MRR",
        minWidth: 110,
        valueFormatter: (p) => fmtMRR(p.value as number),
      },
      {
        colId: "health",
        headerName: "Saúde",
        minWidth: 130,
        valueGetter: (p: ValueGetterParams<Row>) => calcHealth(p.data!),
        cellRenderer: (p: ICellRendererParams<Row>) => {
          const h = p.value as string;
          const hc = healthColors[h];
          return (
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold"
              style={{ background: hc.bg, color: hc.text }}
            >
              <span className="h-[7px] w-[7px] rounded-full" style={{ background: hc.dot }} />
              {healthLabel[h]}
            </span>
          );
        },
      },
      {
        field: "nps",
        headerName: "NPS",
        width: 90,
        cellRenderer: (p: ICellRendererParams<Row>) => (
          <span
            className="rounded-md px-2.5 py-0.5 font-mono text-xs font-bold"
            style={{
              background:
                p.data!.nps >= 70
                  ? "hsl(var(--success) / 0.15)"
                  : p.data!.nps >= 50
                    ? "hsl(var(--warning) / 0.15)"
                    : "hsl(var(--danger) / 0.15)",
              color:
                p.data!.nps >= 70 ? "hsl(var(--success))" : p.data!.nps >= 50 ? "hsl(var(--warning))" : "hsl(var(--danger))",
            }}
          >
            {p.data!.nps}
          </span>
        ),
      },
      {
        field: "uso",
        headerName: "Uso",
        minWidth: 130,
        cellRenderer: (p: ICellRendererParams<Row>) => (
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-muted-foreground">{p.data!.uso}%</span>
            <div className="h-1.5 w-[60px] overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${p.data!.uso}%` }} />
            </div>
          </div>
        ),
      },
      {
        field: "contato",
        headerName: "Último Contato",
        minWidth: 120,
        valueFormatter: (p) => fmtDate(p.value as string),
      },
      { field: "csm", headerName: "CSM", minWidth: 110, flex: 0.9 },
    ],
    []
  );

  const defaultColDef = useMemo<ColDef<Row>>(
    () => ({
      sortable: true,
      filter: true,
      resizable: true,
    }),
    []
  );

  return (
    <div>
      <div className="mb-5">
        <div className="text-base font-bold text-foreground">Top 10% — Clientes Estratégicos</div>
        <div className="text-xs text-muted-foreground">{top.length} clientes de maior valor</div>
      </div>

      <div className="app-card-surface overflow-hidden rounded-xl p-0">
        <div className="ag-theme-quartz-dark ag-grid-app" style={{ height: 420, width: "100%" }}>
          <AgGridReact<Row>
            theme={AG_GRID_THEME_LEGACY}
            rowData={rowData}
            columnDefs={columnDefs}
            defaultColDef={defaultColDef}
            getRowId={(p) => String(p.data.id)}
            animateRows
            suppressCellFocus
          />
        </div>
      </div>
    </div>
  );
};

export default Top10;
