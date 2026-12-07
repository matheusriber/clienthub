import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { CSSProperties } from "react";
import { fetchMetrics } from "@/lib/chat/api";
import { formatDuration } from "@/lib/chat/format";

const CHART_GRID = "hsl(220 10% 15%)";
const CHART_TICK = "hsl(220 6% 50%)";
const tooltipStyle: CSSProperties = {
  background: "hsl(220 12% 7%)",
  border: "1px solid hsl(220 10% 15%)",
  borderRadius: "0.5rem",
  color: "hsl(220 10% 93%)",
  fontSize: 12,
};

type Preset = "hoje" | "7d" | "30d" | "mes";

function range(preset: Preset): { from: Date; to: Date } {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const tomorrow = new Date(start);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (preset === "hoje") return { from: start, to: tomorrow };
  if (preset === "7d") {
    const from = new Date(start);
    from.setDate(from.getDate() - 6);
    return { from, to: tomorrow };
  }
  if (preset === "30d") {
    const from = new Date(start);
    from.setDate(from.getDate() - 29);
    return { from, to: tomorrow };
  }
  return { from: new Date(start.getFullYear(), start.getMonth(), 1), to: tomorrow };
}

const PRESETS: Array<[Preset, string]> = [
  ["hoje", "Hoje"],
  ["7d", "7 dias"],
  ["30d", "30 dias"],
  ["mes", "Este mês"],
];

const secs = (value: number | null | undefined) => (value == null ? "—" : formatDuration(value * 1000));

function Kpi({ label, value, hint, tone }: { label: string; value: string | number; hint?: string; tone?: string }) {
  return (
    <div className="app-card-surface rounded-xl p-4">
      <div className="text-[11px] font-semibold uppercase tracking-[0.7px] text-muted-foreground">{label}</div>
      <div className={`mt-2 text-3xl font-extrabold tracking-tight ${tone ?? "text-foreground"}`}>{value}</div>
      {hint && <div className="mt-1 text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  );
}

export function IndicatorsView({ workspaceId }: { workspaceId: string }) {
  const [preset, setPreset] = useState<Preset>("7d");
  const { from, to } = useMemo(() => range(preset), [preset]);

  const query = useQuery({
    queryKey: ["chat-metrics", workspaceId, preset],
    queryFn: () => fetchMetrics(workspaceId, from, to),
    refetchInterval: 60_000,
  });
  const data = query.data;

  const chartData = (data?.by_day ?? []).map((row) => ({
    ...row,
    label: new Date(`${row.day}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[12px] text-muted-foreground">
          Período: {from.toLocaleDateString("pt-BR")} a {new Date(to.getTime() - 1).toLocaleDateString("pt-BR")}
        </p>
        <div className="flex gap-1 rounded-lg bg-secondary/50 p-1">
          {PRESETS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPreset(id)}
              className={`rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors ${
                preset === id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {query.isError && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm">
          Não foi possível carregar os indicadores. Confirme que a migration de atendimentos foi aplicada.
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Chamados abertos" value={data?.opened ?? "—"} hint="criados no período" />
        <Kpi label="Concluídos" value={data?.completed ?? "—"} hint="encerrados no período" tone="text-emerald-400" />
        <Kpi
          label="Pendentes"
          value={data?.pending_now ?? "—"}
          hint="continuam nos próximos dias"
          tone="text-orange-400"
        />
        <Kpi label="Cancelados" value={data?.cancelled ?? "—"} hint="encerrados no período" tone="text-slate-400" />
        <Kpi label="Em aberto agora" value={data?.open_now ?? "—"} hint="aguardando atendimento" tone="text-amber-400" />
        <Kpi label="Herdados" value={data?.carried_in ?? "—"} hint="abertos antes do período e ainda ativos" />
        <Kpi label="1ª resposta (média)" value={secs(data?.avg_first_response_seconds)} hint="da abertura à primeira resposta" />
        <Kpi
          label="Duração (média)"
          value={secs(data?.avg_resolution_seconds)}
          hint={`mediana ${secs(data?.median_resolution_seconds)} · só concluídos`}
        />
      </div>

      <div className="app-card-surface rounded-xl p-5">
        <h3 className="mb-4 text-[13px] font-semibold">Chamados por dia</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid stroke={CHART_GRID} vertical={false} />
              <XAxis dataKey="label" tick={{ fill: CHART_TICK, fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: CHART_TICK, fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "hsl(220 10% 12%)" }} />
              <Bar dataKey="opened" name="Abertos" fill="hsl(215 70% 60%)" radius={[3, 3, 0, 0]} />
              <Bar dataKey="completed" name="Concluídos" fill="hsl(155 60% 45%)" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="app-card-surface overflow-x-auto rounded-xl p-5 lg:col-span-2">
          <h3 className="mb-1 text-[13px] font-semibold">Por atendente</h3>
          <p className="mb-3 text-[11px] text-muted-foreground">Chamados abertos no período e o que aconteceu com eles.</p>
          <table className="w-full text-[12.5px]">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                <th className="pb-2 pr-3 font-semibold">Atendente</th>
                <th className="pb-2 pr-3 text-right font-semibold">Chamados</th>
                <th className="pb-2 pr-3 text-right font-semibold">Concluídos</th>
                <th className="pb-2 pr-3 text-right font-semibold">Pendentes</th>
                <th className="pb-2 pr-3 text-right font-semibold">Cancel.</th>
                <th className="pb-2 pr-3 text-right font-semibold">1ª resp.</th>
                <th className="pb-2 text-right font-semibold">Duração</th>
              </tr>
            </thead>
            <tbody>
              {(data?.by_assignee ?? []).map((row) => (
                <tr key={row.user_id ?? "none"} className="border-t border-border/40">
                  <td className="py-2 pr-3 font-medium">{row.user_id ? row.name : "Sem responsável"}</td>
                  <td className="py-2 pr-3 text-right">{row.opened}</td>
                  <td className="py-2 pr-3 text-right text-emerald-400">{row.completed}</td>
                  <td className="py-2 pr-3 text-right text-orange-400">{row.pending}</td>
                  <td className="py-2 pr-3 text-right text-slate-400">{row.cancelled}</td>
                  <td className="py-2 pr-3 text-right">{secs(row.avg_first_response_seconds)}</td>
                  <td className="py-2 text-right">{secs(row.avg_resolution_seconds)}</td>
                </tr>
              ))}
              {(data?.by_assignee ?? []).length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-muted-foreground">
                    Sem chamados no período.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="app-card-surface rounded-xl p-5">
          <h3 className="mb-3 text-[13px] font-semibold">Por tag</h3>
          <ul className="space-y-2">
            {(data?.by_tag ?? []).map((row) => (
              <li key={row.tag_id} className="flex items-center justify-between text-[12.5px]">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: row.color }} />
                  {row.name}
                </span>
                <span className="font-semibold">{row.count}</span>
              </li>
            ))}
            {(data?.by_tag ?? []).length === 0 && (
              <li className="py-4 text-center text-[12px] text-muted-foreground">Nenhuma tag usada no período.</li>
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
