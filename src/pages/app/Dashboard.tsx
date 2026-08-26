import type { CSSProperties } from "react";
import { useMemo } from "react";
import type { ColDef } from "ag-grid-community";
import { AgGridReact } from "ag-grid-react";
import { AG_GRID_THEME_LEGACY } from "@/lib/agGridTheme";
import { useData } from "@/contexts/DataContext";
import type { Client } from "@/data/seedData";
import { calcHealth, fmtMRR } from "@/data/seedData";
import { TrendingUp, TrendingDown, AlertTriangle } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from "recharts";

const CHART_GRID = "hsl(220 10% 15%)";
const CHART_TICK = "hsl(220 6% 50%)";
const CHART_ACCENT = "hsl(220 8% 70%)";
const tooltipStyle: CSSProperties = {
  background: "hsl(220 12% 7%)",
  border: "1px solid hsl(220 10% 15%)",
  borderRadius: "0.5rem",
  color: "hsl(220 10% 93%)",
  fontSize: 12,
};

const MetricCard = ({ label, value, trend, trendUp }: { label: string; value: string; trend: string; trendUp?: boolean | null }) => (
  <div className="app-card-surface group relative overflow-hidden rounded-xl p-5">
    <div
      className="absolute left-0 right-0 top-0 h-0.5 opacity-0 transition-opacity group-hover:opacity-100"
      style={{ background: "var(--gradient-brand)" }}
    />
    <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.7px] text-muted-foreground">{label}</div>
    <div className="text-3xl font-extrabold tracking-tight text-foreground">{value}</div>
    <div
      className={`mt-2.5 flex items-center gap-1 text-xs font-medium ${
        trendUp === true ? "text-success" : trendUp === false ? "text-danger" : "text-muted-foreground"
      }`}
    >
      {trendUp === true && <TrendingUp size={12} />}
      {trendUp === false && <TrendingDown size={12} />}
      {trend}
    </div>
  </div>
);

const Dashboard = () => {
  const { clients, tickets, implantationCards } = useData();

  const totalMRR = clients.reduce((s, c) => s + c.mrr, 0);
  const avgNPS = Math.round(clients.reduce((s, c) => s + c.nps, 0) / (clients.length || 1));
  const healthCounts = { green: 0, yellow: 0, red: 0 };
  clients.forEach((c) => {
    healthCounts[calcHealth(c)]++;
  });
  const openTickets = tickets.filter((t) => t.status === "open").length;
  const atRisk = healthCounts.red;

  const healthData = [
    { name: "Saudável", value: healthCounts.green, color: "hsl(152 50% 55%)" },
    { name: "Atenção", value: healthCounts.yellow, color: "hsl(38 95% 60%)" },
    { name: "Em Risco", value: healthCounts.red, color: "hsl(0 75% 60%)" },
  ];

  const npsHistory = [
    { month: "Out", value: 62 },
    { month: "Nov", value: 65 },
    { month: "Dez", value: 58 },
    { month: "Jan", value: 70 },
    { month: "Fev", value: 68 },
    { month: "Mar", value: avgNPS },
  ];

  const ticketTypes = [
    { name: "Bug", value: tickets.filter((t) => t.type === "bug").length, color: "hsl(0 75% 60%)" },
    { name: "Melhoria", value: tickets.filter((t) => t.type === "melhoria").length, color: CHART_ACCENT },
    { name: "Dúvida", value: tickets.filter((t) => t.type === "duvida").length, color: "hsl(220 6% 50%)" },
  ];

  const solicitacoesPorFase = useMemo(
    () => [
      {
        name: "Abertos",
        value: tickets.filter((t) => t.status === "open").length,
        color: "hsl(var(--primary))",
      },
      {
        name: "Em andamento",
        value: tickets.filter((t) => t.status === "progress").length,
        color: "hsl(var(--warning))",
      },
      {
        name: "Resolvidos",
        value: tickets.filter((t) => t.status === "done").length,
        color: "hsl(var(--success))",
      },
    ],
    [tickets]
  );

  const implantacoesPorFase = useMemo(
    () => [
      {
        name: "Em andamento",
        value: implantationCards.filter((c) => c.status === "progress").length,
        color: "hsl(var(--primary))",
      },
      {
        name: "Impedimento",
        value: implantationCards.filter((c) => c.status === "blocked").length,
        color: "hsl(var(--warning))",
      },
      {
        name: "Concluído",
        value: implantationCards.filter((c) => c.status === "done").length,
        color: "hsl(var(--success))",
      },
    ],
    [implantationCards]
  );

  const topMrrRows = useMemo(
    () =>
      [...clients]
        .sort((a, b) => b.mrr - a.mrr)
        .slice(0, 5)
        .map((c, i) => ({ ...c, rank: i + 1 })),
    [clients]
  );

  type TopRow = Client & { rank: number };

  const topMrrColDefs = useMemo<ColDef<TopRow>[]>(
    () => [
      { field: "rank", headerName: "#", width: 48, maxWidth: 56 },
      { field: "nome", headerName: "Cliente", flex: 1.2, minWidth: 140 },
      {
        colId: "loc",
        headerName: "Local",
        flex: 0.8,
        minWidth: 100,
        valueGetter: (p) => `${p.data?.cidade}/${p.data?.estado}`,
      },
      {
        field: "mrr",
        headerName: "MRR",
        minWidth: 110,
        valueFormatter: (p) => fmtMRR(p.value as number),
      },
    ],
    []
  );

  const topMrrDefault = useMemo<ColDef<TopRow>>(
    () => ({
      sortable: false,
      filter: false,
      resizable: true,
    }),
    []
  );

  return (
    <div>
      {atRisk > 0 && (
        <div className="mb-5 flex items-center gap-2.5 rounded-lg border border-danger/25 bg-danger/10 px-5 py-3.5 text-sm font-medium text-danger-foreground">
          <AlertTriangle size={16} className="shrink-0" />
          {atRisk} cliente(s) em risco identificado(s). Ação imediata recomendada.
        </div>
      )}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="MRR Total" value={fmtMRR(totalMRR)} trend="+8.2% vs mês anterior" trendUp={true} />
        <MetricCard label="Clientes Ativos" value={String(clients.length)} trend={`${healthCounts.green} saudáveis`} trendUp={true} />
        <MetricCard
          label="NPS Médio"
          value={String(avgNPS)}
          trend={avgNPS >= 70 ? "Zona excelente" : avgNPS >= 50 ? "Zona de melhoria" : "Zona crítica"}
          trendUp={avgNPS >= 50 ? true : false}
        />
        <MetricCard
          label="Tickets Abertos"
          value={String(openTickets)}
          trend={`${tickets.filter((t) => t.status === "progress").length} em andamento`}
          trendUp={null}
        />
      </div>

      <div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="app-card-surface rounded-xl p-6">
          <div className="mb-1 text-[15px] font-bold text-foreground">Evolução NPS</div>
          <div className="mb-5 text-xs text-muted-foreground">Últimos 6 meses</div>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={npsHistory}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} />
              <XAxis dataKey="month" tick={{ fill: CHART_TICK, fontSize: 12 }} axisLine={false} />
              <YAxis tick={{ fill: CHART_TICK, fontSize: 12 }} axisLine={false} domain={[0, 100]} />
              <Tooltip contentStyle={tooltipStyle} />
              <Line type="monotone" dataKey="value" stroke={CHART_ACCENT} strokeWidth={2.5} dot={{ fill: CHART_ACCENT, r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="app-card-surface rounded-xl p-6">
          <div className="mb-1 text-[15px] font-bold text-foreground">Saúde da Base</div>
          <div className="mb-5 text-xs text-muted-foreground">Distribuição atual</div>
          <div className="flex items-center justify-center">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={healthData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={90}
                  paddingAngle={4}
                  dataKey="value"
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {healthData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="app-card-surface rounded-xl p-6">
          <div className="mb-1 text-[15px] font-bold text-foreground">Solicitações</div>
          <div className="mb-5 text-xs text-muted-foreground">Volume por fase no kanban (abertos, em andamento, resolvidos)</div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={solicitacoesPorFase} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
              <XAxis dataKey="name" tick={{ fill: CHART_TICK, fontSize: 11 }} axisLine={false} interval={0} />
              <YAxis allowDecimals={false} tick={{ fill: CHART_TICK, fontSize: 12 }} axisLine={false} width={36} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [v, "Quantidade"]} />
              <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={56}>
                {solicitacoesPorFase.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="app-card-surface rounded-xl p-6">
          <div className="mb-1 text-[15px] font-bold text-foreground">Implantações</div>
          <div className="mb-5 text-xs text-muted-foreground">Cartões por coluna (andamento, impedimento, concluído)</div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={implantacoesPorFase} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} vertical={false} />
              <XAxis dataKey="name" tick={{ fill: CHART_TICK, fontSize: 11 }} axisLine={false} interval={0} />
              <YAxis allowDecimals={false} tick={{ fill: CHART_TICK, fontSize: 12 }} axisLine={false} width={36} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [v, "Quantidade"]} />
              <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={56}>
                {implantacoesPorFase.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="app-card-surface rounded-xl p-6">
          <div className="mb-1 text-[15px] font-bold text-foreground">Tickets por Tipo</div>
          <div className="mb-5 text-xs text-muted-foreground">Mês atual</div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={ticketTypes}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} />
              <XAxis dataKey="name" tick={{ fill: CHART_TICK, fontSize: 12 }} axisLine={false} />
              <YAxis tick={{ fill: CHART_TICK, fontSize: 12 }} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                {ticketTypes.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="app-card-surface overflow-hidden rounded-xl p-0">
          <div className="border-b border-border px-6 py-4">
            <div className="mb-1 text-[15px] font-bold text-foreground">Top MRR Clientes</div>
            <div className="text-xs text-muted-foreground">5 maiores receitas</div>
          </div>
          <div className="ag-theme-quartz-dark ag-grid-app px-0" style={{ height: 260, width: "100%" }}>
            <AgGridReact<TopRow>
              theme={AG_GRID_THEME_LEGACY}
              rowData={topMrrRows}
              columnDefs={topMrrColDefs}
              defaultColDef={topMrrDefault}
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

export default Dashboard;
