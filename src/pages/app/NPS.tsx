import type { CSSProperties } from "react";
import { useMemo } from "react";
import type { ColDef, ICellRendererParams } from "ag-grid-community";
import { AgGridReact } from "ag-grid-react";
import { AG_GRID_THEME_LEGACY } from "@/lib/agGridTheme";
import { useData } from "@/contexts/DataContext";
import type { NpsResponse } from "@/data/seedData";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";

const CHART_GRID = "hsl(220 10% 15%)";
const CHART_TICK = "hsl(220 6% 50%)";
const tooltipStyle: CSSProperties = {
  background: "hsl(220 12% 7%)",
  border: "1px solid hsl(220 10% 15%)",
  borderRadius: "0.5rem",
  color: "hsl(220 10% 93%)",
  fontSize: 12,
};

const NPS = () => {
  const { nps } = useData();

  const scores = nps.map((n) => n.score);
  const promoters = scores.filter((s) => s >= 9).length;
  const passives = scores.filter((s) => s >= 7 && s < 9).length;
  const detractors = scores.filter((s) => s < 7).length;
  const total = scores.length || 1;
  const npsScore = Math.round(((promoters - detractors) / total) * 100);
  const pp = Math.round((promoters / total) * 100);
  const np = Math.round((passives / total) * 100);
  const dp = 100 - pp - np;

  const distData = Array.from({ length: 11 }, (_, i) => ({
    score: String(i),
    count: nps.filter((n) => n.score === i).length,
    color: i >= 9 ? "hsl(152 50% 55%)" : i >= 7 ? "hsl(38 95% 60%)" : "hsl(0 75% 60%)",
  }));

  const npsRows = useMemo(() => [...nps].reverse(), [nps]);

  const npsColumnDefs = useMemo<ColDef<NpsResponse>[]>(
    () => [
      {
        field: "score",
        headerName: "Nota",
        width: 72,
        maxWidth: 80,
        cellRenderer: (p: ICellRendererParams<NpsResponse>) => (
          <div
            className="flex h-9 w-9 items-center justify-center rounded-lg font-mono text-xs font-extrabold"
            style={{
              background:
                p.data!.score >= 9
                  ? "hsl(var(--success) / 0.15)"
                  : p.data!.score >= 7
                    ? "hsl(var(--warning) / 0.15)"
                    : "hsl(var(--danger) / 0.15)",
              color:
                p.data!.score >= 9
                  ? "hsl(var(--success))"
                  : p.data!.score >= 7
                    ? "hsl(var(--warning))"
                    : "hsl(var(--danger))",
            }}
          >
            {p.data!.score}
          </div>
        ),
      },
      {
        colId: "quem",
        headerName: "Respondente / Cliente",
        flex: 1.2,
        minWidth: 160,
        valueGetter: (p) => `${p.data?.name} · ${p.data?.client}`,
      },
      {
        field: "comment",
        headerName: "Comentário",
        flex: 1.5,
        minWidth: 180,
        tooltipField: "comment",
      },
      {
        field: "date",
        headerName: "Data",
        minWidth: 110,
        valueFormatter: (p) => {
          const d = p.value as string;
          if (!d) return "—";
          return new Date(d + "T00:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
        },
      },
    ],
    []
  );

  const npsDefaultColDef = useMemo<ColDef<NpsResponse>>(
    () => ({
      sortable: true,
      filter: true,
      resizable: true,
    }),
    []
  );

  const metricRows = [
    {
      label: "NPS Score",
      value: npsScore,
      colorClass: npsScore >= 50 ? "text-success" : npsScore >= 20 ? "text-warning" : "text-danger",
      sub: "-100 a +100",
    },
    { label: "Promotores", value: promoters, colorClass: "text-success", sub: "Nota 9–10" },
    { label: "Neutros", value: passives, colorClass: "text-warning", sub: "Nota 7–8" },
    { label: "Detratores", value: detractors, colorClass: "text-danger", sub: "Nota 0–6" },
  ];

  return (
    <div>
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metricRows.map((m) => (
          <div key={m.label} className="app-card-surface rounded-xl p-5">
            <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.7px] text-muted-foreground">{m.label}</div>
            <div className={`text-3xl font-extrabold tracking-tight ${m.colorClass}`}>{m.value}</div>
            <div className="mt-2 text-xs text-muted-foreground">{m.sub}</div>
          </div>
        ))}
      </div>

      <div className="app-card-surface mb-6 rounded-xl p-6">
        <div className="mb-4 text-[15px] font-bold text-foreground">Distribuição</div>
        <div className="mb-3 flex h-8 overflow-hidden rounded-md">
          <div
            className="flex items-center justify-center text-xs font-semibold text-primary-foreground"
            style={{ width: `${pp}%`, background: "hsl(152 50% 45%)" }}
          >
            {pp > 8 ? `${pp}%` : ""}
          </div>
          <div
            className="flex items-center justify-center text-xs font-semibold text-primary-foreground"
            style={{ width: `${np}%`, background: "hsl(38 95% 50%)" }}
          >
            {np > 8 ? `${np}%` : ""}
          </div>
          <div
            className="flex items-center justify-center text-xs font-semibold text-primary-foreground"
            style={{ width: `${dp}%`, background: "hsl(0 75% 50%)" }}
          >
            {dp > 8 ? `${dp}%` : ""}
          </div>
        </div>
        <div className="flex flex-wrap gap-4 text-[11px] font-medium text-muted-foreground">
          <span>
            <span className="mr-1 inline-block h-2 w-2 rounded-full align-middle" style={{ background: "hsl(152 50% 55%)" }} />
            Promotores {pp}%
          </span>
          <span>
            <span className="mr-1 inline-block h-2 w-2 rounded-full align-middle" style={{ background: "hsl(38 95% 60%)" }} />
            Neutros {np}%
          </span>
          <span>
            <span className="mr-1 inline-block h-2 w-2 rounded-full align-middle" style={{ background: "hsl(0 75% 60%)" }} />
            Detratores {dp}%
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="app-card-surface rounded-xl p-6">
          <div className="mb-4 text-[15px] font-bold text-foreground">Notas Individuais</div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={distData}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} />
              <XAxis dataKey="score" tick={{ fill: CHART_TICK, fontSize: 12 }} axisLine={false} />
              <YAxis tick={{ fill: CHART_TICK, fontSize: 12 }} axisLine={false} allowDecimals={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {distData.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="app-card-surface overflow-hidden rounded-xl p-0">
          <div className="border-b border-border px-6 py-4">
            <div className="text-[15px] font-bold text-foreground">Respostas Recentes</div>
          </div>
          <div className="ag-theme-quartz-dark ag-grid-app px-0" style={{ height: 360, width: "100%" }}>
            <AgGridReact<NpsResponse>
              theme={AG_GRID_THEME_LEGACY}
              rowData={npsRows}
              columnDefs={npsColumnDefs}
              defaultColDef={npsDefaultColDef}
              getRowId={(p) => String(p.data.id)}
              animateRows
              suppressCellFocus
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default NPS;
