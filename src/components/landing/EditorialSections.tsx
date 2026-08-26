import { motion } from "framer-motion";
import {
  Zap, ChevronRight, Activity, Mail, CheckCircle2, Sparkles,
  MessageCircle, Instagram, Send, ShieldCheck, ArrowRight,
} from "lucide-react";
import { PaintingStage, FloatingWindow, canvases } from "./PaintingStage";

const { canvas1, canvas2, canvas3 } = canvases;

/* Paleta de status sóbria, alinhada ao restante da landing */
const SAGE = "#6f9e85";
const GOLD = "#bd8f2e";
const CLAY = "#c06a59";

const Chrome = ({ path }: { path: string }) => (
  <div className="flex items-center gap-2 h-10 px-4 border-b border-border bg-secondary/50">
    <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--border))" }} />
    <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--border))" }} />
    <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--border))" }} />
    <span className="ml-3 text-[11px] font-mono text-muted-foreground">{path}</span>
  </div>
);

const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.7 },
};

/* ------------------------------------------------------------------ */
/* 1 · Automações em tempo real                                        */
/* ------------------------------------------------------------------ */
const AutomationWindow = () => (
  <div className="w-full text-left select-none">
    <Chrome path="clienthub.app/automacoes" />
    <div className="p-5">
      <div className="flex items-center justify-between mb-5">
        <div>
          <div className="text-[13px] font-semibold text-foreground">Playbook · Retenção proativa</div>
          <div className="text-[10.5px] text-muted-foreground">Dispara sozinho quando o risco aumenta</div>
        </div>
        <span className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-medium" style={{ background: `${SAGE}1f`, color: SAGE }}>
          <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: SAGE }} /> Ativo
        </span>
      </div>

      {/* Fluxo */}
      <div className="flex flex-col sm:flex-row items-stretch gap-2">
        <div className="flex-1 rounded-xl border border-border bg-background/70 p-3">
          <div className="flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
            <Zap size={11} style={{ color: GOLD }} /> Gatilho
          </div>
          <div className="text-[12px] font-medium text-foreground">Health score &lt; 50</div>
          <div className="text-[10.5px] text-muted-foreground mt-0.5">verificado a cada hora</div>
        </div>
        <div className="hidden sm:flex items-center"><ChevronRight size={16} className="text-muted-foreground" /></div>
        <div className="flex-1 rounded-xl border border-border bg-background/70 p-3">
          <div className="flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
            <Activity size={11} /> Condição
          </div>
          <div className="text-[12px] font-medium text-foreground">Segmento Enterprise</div>
          <div className="text-[10.5px] text-muted-foreground mt-0.5">MRR acima de R$ 5k</div>
        </div>
        <div className="hidden sm:flex items-center"><ChevronRight size={16} className="text-muted-foreground" /></div>
        <div className="flex-1 rounded-xl border border-border bg-background/70 p-3">
          <div className="flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
            <CheckCircle2 size={11} style={{ color: SAGE }} /> Ações
          </div>
          <div className="text-[11.5px] text-foreground flex items-center gap-1.5"><span className="w-1 h-1 rounded-full bg-foreground/60" /> Tarefa p/ CSM</div>
          <div className="text-[11.5px] text-foreground flex items-center gap-1.5 mt-1"><span className="w-1 h-1 rounded-full bg-foreground/60" /> E-mail de check-in</div>
        </div>
      </div>

      {/* Execuções ao vivo */}
      <div className="mt-4 rounded-xl border border-border bg-background/70 overflow-hidden">
        <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-border">
          <span className="text-[11.5px] font-medium text-foreground">Execuções ao vivo</span>
          <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: SAGE }} /> em tempo real
          </span>
        </div>
        {[
          { t: "agora", c: "Marca Brasil", m: "Health caiu para 41 — playbook acionado", icon: Zap, color: CLAY },
          { t: "2 min", c: "Loja Kappa", m: "E-mail de retenção enviado", icon: Mail, color: SAGE },
          { t: "11 min", c: "Vale Software", m: "Tarefa criada para CSM Marina", icon: CheckCircle2, color: SAGE },
        ].map((r, i) => (
          <div key={i} className={`flex items-center gap-3 px-3.5 py-2.5 ${i < 2 ? "border-b border-border/70" : ""}`}>
            <div className="w-6 h-6 rounded-md border border-border bg-secondary/60 flex items-center justify-center" style={{ color: r.color }}>
              <r.icon size={12} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11.5px] text-foreground truncate"><span className="font-medium">{r.c}</span> · {r.m}</div>
            </div>
            <span className="text-[10px] text-muted-foreground shrink-0">{r.t}</span>
          </div>
        ))}
      </div>
    </div>
  </div>
);

export const AutomationsSection = () => (
  <section className="relative py-28 hairline">
    <div className="max-w-[1200px] mx-auto px-6 grid lg:grid-cols-2 gap-14 items-center">
      <motion.div {...fadeUp}>
        <span className="text-xs font-mono text-muted-foreground tracking-[0.12em] uppercase">Automações</span>
        <h2 className="text-3xl md:text-[2.5rem] font-normal tracking-[-0.02em] mt-4 mb-5 leading-[1.1] text-foreground">
          Playbooks que agem antes de você
        </h2>
        <p className="text-muted-foreground text-base md:text-lg leading-relaxed mb-6 max-w-md">
          Configure uma vez e deixe o ClientHub trabalhar. Gatilhos de saúde, NPS e uso disparam
          tarefas, e-mails e alertas automaticamente — sem você precisar vigiar planilhas.
        </p>
        <div className="flex flex-wrap gap-2">
          {["Gatilhos por saúde", "Ações multi-etapa", "Execução em tempo real"].map((t) => (
            <span key={t} className="rounded-full border border-border bg-secondary/50 px-3 py-1 text-[12px] text-foreground/80">{t}</span>
          ))}
        </div>
      </motion.div>
      <motion.div {...fadeUp} transition={{ duration: 0.7, delay: 0.1 }} className="min-w-0">
        <PaintingStage image={canvas1}>
          <FloatingWindow>
            <AutomationWindow />
          </FloatingWindow>
        </PaintingStage>
      </motion.div>
    </div>
  </section>
);

/* ------------------------------------------------------------------ */
/* 2 · Atendimento omnichannel                                         */
/* ------------------------------------------------------------------ */
const conversations = [
  { icon: MessageCircle, ch: "WhatsApp", name: "Aurora Tech", snippet: "Perfeito, pode seguir com a renovação!", time: "09:42", unread: 0, active: true, color: SAGE },
  { icon: Mail, ch: "E-mail", name: "Nuvem Varejo", snippet: "Segue o relatório do trimestre…", time: "09:15", unread: 2, color: GOLD },
  { icon: Instagram, ch: "Instagram", name: "Marca Brasil", snippet: "O app está fora do ar?", time: "08:58", unread: 1, color: CLAY },
  { icon: MessageCircle, ch: "Chat", name: "Praia Resort", snippet: "Obrigado pela ajuda 🙌", time: "ontem", unread: 0, color: SAGE },
];

const OmnichannelWindow = () => (
  <div className="w-full text-left select-none">
    <Chrome path="clienthub.app/atendimento" />
    <div className="grid grid-cols-1 md:grid-cols-[230px_1fr] lg:grid-cols-[230px_1fr_220px]">
      {/* Lista de conversas */}
      <div className="border-r border-border bg-secondary/25">
        <div className="px-4 py-3 border-b border-border flex items-center justify-between">
          <span className="text-[11.5px] font-semibold text-foreground">Caixa unificada</span>
          <span className="text-[10px] text-muted-foreground">4 canais</span>
        </div>
        {conversations.map((c, i) => (
          <div key={i} className={`flex items-start gap-2.5 px-4 py-3 border-b border-border/60 ${c.active ? "bg-background/80" : ""}`}>
            <div className="mt-0.5 w-7 h-7 rounded-full border border-border bg-secondary/70 flex items-center justify-center" style={{ color: c.color }}>
              <c.icon size={13} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-foreground truncate">{c.name}</span>
                <span className="text-[9.5px] text-muted-foreground shrink-0">{c.time}</span>
              </div>
              <div className="text-[10.5px] text-muted-foreground truncate">{c.snippet}</div>
            </div>
            {c.unread > 0 && (
              <span className="mt-0.5 shrink-0 min-w-4 h-4 px-1 rounded-full bg-primary text-primary-foreground text-[9px] font-semibold flex items-center justify-center">{c.unread}</span>
            )}
          </div>
        ))}
      </div>

      {/* Thread */}
      <div className="flex flex-col min-h-[320px]">
        <div className="px-4 py-3 border-b border-border flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full border border-border bg-secondary/70 flex items-center justify-center" style={{ color: SAGE }}>
            <MessageCircle size={13} />
          </div>
          <div>
            <div className="text-[12px] font-medium text-foreground">Aurora Tech</div>
            <div className="text-[10px] text-muted-foreground">WhatsApp · online agora</div>
          </div>
        </div>
        <div className="flex-1 p-4 space-y-3">
          <div className="max-w-[78%] rounded-2xl rounded-tl-sm border border-border bg-secondary/50 px-3 py-2 text-[11.5px] text-foreground">
            Oi! Chegou a hora de renovar o contrato. Conseguem manter as condições atuais?
          </div>
          <div className="max-w-[78%] ml-auto rounded-2xl rounded-tr-sm bg-primary text-primary-foreground px-3 py-2 text-[11.5px]">
            Claro! Já preparei a proposta de renovação com 2 módulos extras sem custo no 1º trimestre.
          </div>
          <div className="max-w-[78%] rounded-2xl rounded-tl-sm border border-border bg-secondary/50 px-3 py-2 text-[11.5px] text-foreground">
            Perfeito, pode seguir com a renovação!
          </div>
        </div>
        <div className="p-3 border-t border-border">
          <div className="flex items-center gap-2 rounded-xl border border-border bg-background/70 px-3 py-2">
            <span className="text-[11.5px] text-muted-foreground flex-1">Responder Aurora Tech…</span>
            <span className="w-7 h-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center"><Send size={12} /></span>
          </div>
        </div>
      </div>

      {/* Contexto do cliente */}
      <div className="hidden lg:block border-l border-border bg-secondary/25 p-4">
        <div className="text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground mb-3">Contexto</div>
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-9 h-9 rounded-xl border border-border bg-secondary/70 flex items-center justify-center text-[11px] font-semibold text-foreground">AT</div>
          <div>
            <div className="text-[12px] font-medium text-foreground">Aurora Tech</div>
            <div className="text-[10px] text-muted-foreground">Enterprise</div>
          </div>
        </div>
        {[
          ["Health", "92", SAGE],
          ["MRR", "R$ 9.200", null],
          ["NPS", "9 · Promotor", SAGE],
          ["Renovação", "47 dias", GOLD],
        ].map(([k, v, color]) => (
          <div key={k as string} className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0">
            <span className="text-[10.5px] text-muted-foreground">{k}</span>
            <span className="text-[11px] font-medium" style={{ color: (color as string) || "hsl(var(--foreground))" }}>{v}</span>
          </div>
        ))}
      </div>
    </div>
  </div>
);

export const OmnichannelSection = () => (
  <section className="relative py-28 hairline">
    <div className="max-w-[1200px] mx-auto px-6">
      <motion.div {...fadeUp} className="max-w-2xl mb-12">
        <span className="text-xs font-mono text-muted-foreground tracking-[0.12em] uppercase">Atendimento</span>
        <h2 className="text-3xl md:text-[2.75rem] font-normal tracking-[-0.02em] leading-[1.08] mt-4 text-foreground">
          Todos os canais, uma só conversa
        </h2>
        <p className="text-base md:text-lg text-muted-foreground mt-5 leading-relaxed">
          WhatsApp, e-mail, chat e redes sociais reunidos numa caixa única — com o histórico e a
          saúde de cada cliente ao lado de cada mensagem.
        </p>
      </motion.div>
      <motion.div {...fadeUp} transition={{ duration: 0.7, delay: 0.1 }}>
        <PaintingStage image={canvas3}>
          <FloatingWindow>
            <OmnichannelWindow />
          </FloatingWindow>
        </PaintingStage>
      </motion.div>
    </div>
  </section>
);

/* ------------------------------------------------------------------ */
/* 3 · IA operando dentro do sistema                                   */
/* ------------------------------------------------------------------ */
const AIWindow = () => (
  <div className="w-full text-left select-none">
    <Chrome path="clienthub.app/assistente" />
    <div className="p-5">
      {/* Pergunta do usuário */}
      <div className="flex items-start gap-2.5 mb-4">
        <div className="w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-[10px] font-semibold shrink-0">MR</div>
        <div className="rounded-2xl rounded-tl-sm border border-border bg-secondary/50 px-3 py-2 text-[12px] text-foreground">
          Resuma a conta <span className="font-medium">Aurora Tech</span> e diga qual a próxima ação.
        </div>
      </div>

      {/* Resposta da IA */}
      <div className="flex items-start gap-2.5">
        <div className="w-7 h-7 rounded-full border border-border bg-secondary/70 flex items-center justify-center shrink-0" style={{ color: SAGE }}>
          <Sparkles size={13} />
        </div>
        <div className="flex-1 rounded-2xl rounded-tl-sm border border-border bg-background/70 p-3.5">
          <div className="flex items-center gap-2 mb-2.5">
            <span className="text-[11.5px] font-medium text-foreground">Resumo da conta</span>
            <span className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: `${SAGE}1f`, color: SAGE }}>
              <ShieldCheck size={10} /> Risco baixo
            </span>
          </div>
          <ul className="space-y-1.5 text-[11.5px] text-muted-foreground">
            <li className="flex gap-2"><span className="mt-1.5 w-1 h-1 rounded-full bg-foreground/50 shrink-0" /> Uso estável (+8% no mês) e NPS 9 — promotora.</li>
            <li className="flex gap-2"><span className="mt-1.5 w-1 h-1 rounded-full bg-foreground/50 shrink-0" /> Renovação em 47 dias; sem tickets críticos abertos.</li>
            <li className="flex gap-2"><span className="mt-1.5 w-1 h-1 rounded-full bg-foreground/50 shrink-0" /> Oportunidade de upsell: 2 módulos compatíveis.</li>
          </ul>
          <div className="mt-3 rounded-xl border border-border bg-secondary/40 p-3">
            <div className="text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Próxima melhor ação</div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12px] text-foreground">Enviar proposta de renovação com upsell</span>
              <span className="flex items-center gap-1 rounded-full bg-primary text-primary-foreground px-2.5 py-1 text-[10.5px] font-medium shrink-0">
                Aplicar <ArrowRight size={11} />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Composer */}
      <div className="mt-4 flex items-center gap-2 rounded-xl border border-border bg-background/70 px-3 py-2">
        <span className="text-[11.5px] text-muted-foreground flex-1">Pergunte ao assistente…</span>
        <span className="text-[10px] font-mono text-muted-foreground rounded-md border border-border px-1.5 py-0.5">IA · ClientHub</span>
      </div>
    </div>
  </div>
);

export const AISection = () => (
  <section className="relative py-28 hairline">
    <div className="max-w-[1200px] mx-auto px-6 grid lg:grid-cols-2 gap-14 items-center">
      <motion.div {...fadeUp} className="order-last lg:order-first min-w-0">
        <PaintingStage image={canvas2}>
          <FloatingWindow>
            <AIWindow />
          </FloatingWindow>
        </PaintingStage>
      </motion.div>
      <motion.div {...fadeUp} transition={{ duration: 0.7, delay: 0.1 }}>
        <span className="text-xs font-mono text-muted-foreground tracking-[0.12em] uppercase">Inteligência artificial</span>
        <h2 className="text-3xl md:text-[2.5rem] font-normal tracking-[-0.02em] mt-4 mb-5 leading-[1.1] text-foreground">
          Uma IA que entende cada cliente
        </h2>
        <p className="text-muted-foreground text-base md:text-lg leading-relaxed mb-6 max-w-md">
          Pergunte em linguagem natural e receba resumos, análise de risco e a próxima melhor ação —
          com base em todos os dados da conta. A IA lê o histórico por você e sugere o que fazer agora.
        </p>
        <div className="flex flex-wrap gap-2">
          {["Resumos instantâneos", "Análise de risco", "Próxima melhor ação"].map((t) => (
            <span key={t} className="rounded-full border border-border bg-secondary/50 px-3 py-1 text-[12px] text-foreground/80">{t}</span>
          ))}
        </div>
      </motion.div>
    </div>
  </section>
);
