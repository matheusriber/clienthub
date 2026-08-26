import { LayoutDashboard, Users, Target, Heart, BarChart3, AlertTriangle, TrendingUp } from "lucide-react";

/* Paleta de saúde sóbria e quente, alinhada ao creme premium */
const SAGE = "#6f9e85";
const GOLD = "#bd8f2e";
const CLAY = "#c06a59";

const navMini = [
  { icon: LayoutDashboard, label: "Dashboard", active: true },
  { icon: Users, label: "Clientes" },
  { icon: Target, label: "Radar" },
  { icon: Heart, label: "NPS" },
  { icon: BarChart3, label: "Relatórios" },
];

const kpis = [
  { label: "Clientes ativos", value: "247", delta: "+12", up: true },
  { label: "Health médio", value: "87", delta: "+3,4", up: true },
  { label: "NPS", value: "72", delta: "+5", up: true },
  { label: "Churn (90d)", value: "2,1%", delta: "-0,8", up: true },
];

const clients = [
  { initials: "AT", name: "Aurora Tech", seg: "Enterprise", score: 92, color: SAGE },
  { initials: "NV", name: "Nuvem Varejo", seg: "Growth", score: 74, color: GOLD },
  { initials: "MB", name: "Marca Brasil", seg: "Starter", score: 41, color: CLAY },
];

/* Mini gráfico de área (MRR) — SVG suave */
const MrrChart = () => {
  const pts = [18, 22, 20, 28, 26, 34, 33, 42, 46, 52, 58, 64];
  const w = 280;
  const h = 84;
  const max = 70;
  const step = w / (pts.length - 1);
  const coords = pts.map((p, i) => [i * step, h - (p / max) * h]);
  const line = coords.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${w},${h} L0,${h} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[84px]" preserveAspectRatio="none">
      <defs>
        <linearGradient id="mrrFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={SAGE} stopOpacity="0.28" />
          <stop offset="100%" stopColor={SAGE} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#mrrFill)" />
      <path d={line} fill="none" stroke={SAGE} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

export const DashboardMockup = () => {
  return (
    <div className="w-full text-left select-none">
      {/* Chrome da janela */}
      <div className="flex items-center gap-2 h-10 px-4 border-b border-border bg-secondary/50">
        <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--border))" }} />
        <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--border))" }} />
        <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--border))" }} />
        <span className="ml-3 text-[11px] font-mono text-muted-foreground">clienthub.app/dashboard</span>
        <span className="ml-auto text-[10px] font-medium text-muted-foreground px-2 py-0.5 rounded-full border border-border">
          ao vivo
        </span>
      </div>

      <div className="flex">
        {/* Sidebar mini */}
        <div className="hidden sm:flex w-[150px] flex-col gap-0.5 p-3 border-r border-border bg-secondary/25">
          <div className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Visão geral
          </div>
          {navMini.map((n) => (
            <div
              key={n.label}
              className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] ${
                n.active
                  ? "bg-primary text-primary-foreground font-medium"
                  : "text-muted-foreground"
              }`}
            >
              <n.icon size={13} />
              {n.label}
            </div>
          ))}
        </div>

        {/* Conteúdo */}
        <div className="flex-1 p-4 sm:p-5 min-w-0">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[13px] font-semibold text-foreground">Dashboard BI</div>
              <div className="text-[10.5px] text-muted-foreground">Visão geral da operação</div>
            </div>
            <div className="flex items-center gap-2">
              <div className="text-[10.5px] text-muted-foreground hidden md:block">Últimos 30 dias</div>
              <div className="w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-[10px] font-semibold">
                MR
              </div>
            </div>
          </div>

          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mb-4">
            {kpis.map((k) => (
              <div key={k.label} className="rounded-xl border border-border bg-background/70 p-3">
                <div className="text-[10.5px] text-muted-foreground truncate">{k.label}</div>
                <div className="mt-1 flex items-end gap-1.5">
                  <span className="text-[19px] font-semibold tracking-tight text-foreground tabular-nums leading-none">
                    {k.value}
                  </span>
                  <span className="flex items-center gap-0.5 text-[10px] font-medium" style={{ color: SAGE }}>
                    <TrendingUp size={10} />
                    {k.delta}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Linha de gráficos */}
          <div className="grid lg:grid-cols-2 gap-2.5 mb-4">
            <div className="rounded-xl border border-border bg-background/70 p-3.5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11.5px] font-medium text-foreground">Distribuição de saúde</span>
                <span className="text-[10px] text-muted-foreground">247 contas</span>
              </div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-full">
                <div style={{ width: "62%", background: SAGE }} />
                <div style={{ width: "26%", background: GOLD }} />
                <div style={{ width: "12%", background: CLAY }} />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[10px] text-muted-foreground">
                <span className="flex items-center gap-1.5"><i className="w-2 h-2 rounded-full" style={{ background: SAGE }} />Saudável 62%</span>
                <span className="flex items-center gap-1.5"><i className="w-2 h-2 rounded-full" style={{ background: GOLD }} />Atenção 26%</span>
                <span className="flex items-center gap-1.5"><i className="w-2 h-2 rounded-full" style={{ background: CLAY }} />Risco 12%</span>
              </div>
            </div>
            <div className="rounded-xl border border-border bg-background/70 p-3.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11.5px] font-medium text-foreground">Receita recorrente</span>
                <span className="text-[10px] font-medium" style={{ color: SAGE }}>+18,4%</span>
              </div>
              <MrrChart />
            </div>
          </div>

          {/* Lista de clientes */}
          <div className="rounded-xl border border-border bg-background/70 overflow-hidden">
            <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-border">
              <span className="text-[11.5px] font-medium text-foreground">Contas em destaque</span>
              <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                <AlertTriangle size={10} style={{ color: CLAY }} /> 1 em risco
              </span>
            </div>
            {clients.map((c, i) => (
              <div
                key={c.name}
                className={`flex items-center gap-3 px-3.5 py-2.5 ${i < clients.length - 1 ? "border-b border-border/70" : ""}`}
              >
                <div className="w-7 h-7 rounded-full border border-border bg-secondary/70 flex items-center justify-center text-[10px] font-semibold text-foreground">
                  {c.initials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-medium text-foreground truncate">{c.name}</div>
                  <div className="text-[10px] text-muted-foreground">{c.seg}</div>
                </div>
                <div className="flex items-center gap-1.5 rounded-full px-2 py-1" style={{ background: `${c.color}1f` }}>
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: c.color }} />
                  <span className="text-[10.5px] font-semibold tabular-nums" style={{ color: c.color }}>{c.score}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/* Cartão 360 de um cliente — usado na seção "Quem somos" */
export const HealthCardMockup = () => {
  const score = 88;
  const rows = [
    { label: "Uso do produto", value: "Alto", pct: 84, color: SAGE },
    { label: "NPS", value: "9 · Promotor", pct: 90, color: SAGE },
    { label: "Tickets abertos", value: "2", pct: 30, color: GOLD },
    { label: "Renovação", value: "em 47 dias", pct: 62, color: GOLD },
  ];
  const spark = [40, 44, 42, 50, 55, 53, 62, 70, 74, 80, 86, 88];
  const w = 240, h = 40, max = 100, step = w / (spark.length - 1);
  const line = spark.map((p, i) => `${i === 0 ? "M" : "L"}${(i * step).toFixed(1)},${(h - (p / max) * h).toFixed(1)}`).join(" ");
  return (
    <div className="w-full text-left select-none">
      <div className="flex items-center gap-2 h-10 px-4 border-b border-border bg-secondary/50">
        <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--border))" }} />
        <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--border))" }} />
        <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--border))" }} />
        <span className="ml-3 text-[11px] font-mono text-muted-foreground">clienthub.app/clientes/aurora</span>
      </div>
      <div className="p-5">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 rounded-xl border border-border bg-secondary/70 flex items-center justify-center text-[13px] font-semibold text-foreground">
            AT
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[14px] font-semibold text-foreground">Aurora Tech</div>
            <div className="text-[11px] text-muted-foreground">Enterprise · CSM: Marina</div>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-muted-foreground">Health score</div>
            <div className="text-[22px] font-semibold tabular-nums leading-none" style={{ color: SAGE }}>{score}</div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-background/70 p-3.5 mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-medium text-foreground">Evolução de saúde</span>
            <span className="text-[10px] font-medium" style={{ color: SAGE }}>+12 no trimestre</span>
          </div>
          <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[40px]" preserveAspectRatio="none">
            <path d={line} fill="none" stroke={SAGE} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        <div className="space-y-2.5">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center gap-3">
              <span className="w-28 shrink-0 text-[11.5px] text-muted-foreground">{r.label}</span>
              <div className="flex-1 h-1.5 rounded-full bg-secondary overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${r.pct}%`, background: r.color }} />
              </div>
              <span className="w-24 shrink-0 text-right text-[11px] font-medium text-foreground">{r.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* Painel de sinais de churn — usado na quebra visual */
export const SignalsMockup = () => {
  const signals = [
    { initials: "MB", name: "Marca Brasil", reason: "Uso caiu 38% em 14 dias", risk: "Alto", color: CLAY },
    { initials: "LK", name: "Loja Kappa", reason: "NPS detrator + ticket crítico", risk: "Alto", color: CLAY },
    { initials: "VS", name: "Vale Software", reason: "Sem login há 9 dias", risk: "Médio", color: GOLD },
    { initials: "PR", name: "Praia Resort", reason: "Renovação em 12 dias", risk: "Médio", color: GOLD },
  ];
  return (
    <div className="w-full text-left select-none">
      <div className="flex items-center gap-2 h-10 px-4 border-b border-border bg-secondary/50">
        <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--border))" }} />
        <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--border))" }} />
        <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--border))" }} />
        <span className="ml-3 text-[11px] font-mono text-muted-foreground">clienthub.app/radar</span>
      </div>
      <div className="p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-[13px] font-semibold text-foreground">Radar de risco</div>
            <div className="text-[10.5px] text-muted-foreground">Sinais detectados automaticamente</div>
          </div>
          <span className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-medium" style={{ background: `${CLAY}1f`, color: CLAY }}>
            <AlertTriangle size={11} /> 4 alertas
          </span>
        </div>
        <div className="space-y-2">
          {signals.map((s) => (
            <div key={s.name} className="flex items-center gap-3 rounded-xl border border-border bg-background/70 px-3.5 py-2.5">
              <div className="w-8 h-8 rounded-full border border-border bg-secondary/70 flex items-center justify-center text-[10px] font-semibold text-foreground">
                {s.initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-medium text-foreground truncate">{s.name}</div>
                <div className="text-[10.5px] text-muted-foreground truncate">{s.reason}</div>
              </div>
              <span className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: `${s.color}1f`, color: s.color }}>
                {s.risk}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
