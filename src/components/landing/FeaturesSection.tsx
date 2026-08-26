import { motion } from "framer-motion";
import { Activity, Shield, TrendingUp, Users, BarChart3, Zap } from "lucide-react";

const features = [
  {
    icon: Activity,
    title: "Health Score Inteligente",
    description: "Algoritmo proprietário que cruza uso, NPS, tickets e engajamento para gerar um indicador de saúde em tempo real.",
  },
  {
    icon: Shield,
    title: "Prevenção de Churn",
    description: "Identifique sinais de insatisfação antes que vire cancelamento. Alertas automáticos e playbooks de retenção prontos.",
  },
  {
    icon: TrendingUp,
    title: "NPS & Satisfação",
    description: "Pesquisas automatizadas, análise de sentimento e acompanhamento contínuo de promotores, neutros e detratores.",
  },
  {
    icon: Users,
    title: "Gestão de Carteira 360°",
    description: "Visão completa de cada cliente: segmentação, custo, LTV, contratos e histórico de interações em um só lugar.",
  },
  {
    icon: BarChart3,
    title: "Relatórios Executivos",
    description: "Dashboards de BI com MRR, churn rate, distribuição de saúde e performance por CSM — prontos para o board.",
  },
  {
    icon: Zap,
    title: "Automações & Playbooks",
    description: "Fluxos automatizados para onboarding, renovação, escalonamento e qualquer cenário do seu time de CS.",
  },
];

const FeaturesSection = () => {
  return (
    <section id="recursos" className="relative py-28 hairline">
      <div className="relative z-10 max-w-[1200px] mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="max-w-2xl mb-16"
        >
          <span className="text-xs font-mono text-muted-foreground tracking-[0.12em] uppercase">
            Recursos
          </span>
          <h2 className="text-3xl md:text-[2.75rem] font-normal tracking-[-0.02em] leading-[1.08] mt-4 text-foreground">
            Tudo que seu time de CS precisa em uma única plataforma
          </h2>
          <p className="text-base md:text-lg text-muted-foreground mt-5 leading-relaxed">
            Monitore, antecipe e aja sobre cada movimento da sua base — sem planilhas, sem ruído.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-px bg-border rounded-2xl overflow-hidden border border-border">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: (i % 3) * 0.06 }}
              className="group relative bg-card p-8 hover:bg-secondary/40 transition-colors duration-300"
            >
              <div className="w-10 h-10 rounded-lg border border-border bg-secondary/60 flex items-center justify-center mb-5 text-foreground">
                <f.icon size={18} strokeWidth={1.75} />
              </div>
              <h3 className="text-[15px] font-medium text-foreground mb-2">{f.title}</h3>
              <p className="text-[13.5px] text-muted-foreground leading-relaxed">{f.description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;
