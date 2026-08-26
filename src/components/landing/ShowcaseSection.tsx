import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { HealthCardMockup } from "./ProductMockup";

const ShowcaseSection = () => {
  return (
    <section className="relative py-28 hairline">
      <div className="relative z-10 max-w-[1200px] mx-auto px-6">
        <div className="grid lg:grid-cols-2 gap-14 items-center">
          {/* Left — Image */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="relative order-last lg:order-first"
          >
            <div className="relative rounded-2xl overflow-hidden border border-border bg-card glow-md">
              <HealthCardMockup />
            </div>
          </motion.div>

          {/* Right — Content */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7, delay: 0.1 }}
          >
            <span className="text-xs font-mono text-muted-foreground tracking-[0.12em] uppercase">
              Quem somos
            </span>
            <h2 className="text-3xl md:text-[2.5rem] font-normal tracking-[-0.02em] mt-4 mb-6 leading-[1.1] text-foreground">
              Uma pessoa, uma ferramenta, toda a carteira sob controle
            </h2>
            <p className="text-muted-foreground text-base md:text-lg leading-relaxed mb-5">
              O ClientHub foi criado para que você não precise montar um time inteiro de Customer Success
              para cuidar bem dos seus clientes. Com a ferramenta certa em mãos, uma única pessoa consegue
              fazer a gestão completa da carteira — com clareza, agilidade e dados em tempo real.
            </p>
            <p className="text-muted-foreground text-[15px] leading-relaxed mb-8">
              Centralizamos saúde de clientes, sinais de churn, custo por conta e oportunidades em uma
              única tela. Menos planilhas, menos reuniões, menos pessoas envolvidas — e muito mais resultado.
            </p>
            <div className="space-y-3.5">
              {[
                "Gerencie toda a carteira sem precisar de um time de CS",
                "Saúde dos clientes e sinais de churn em uma única tela",
                "Decisões rápidas com dados consolidados em tempo real",
                "Menos planilhas, menos reuniões, mais resultado",
              ].map((item, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -16 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.15 + i * 0.08 }}
                  className="flex items-center gap-3"
                >
                  <div className="w-5 h-5 rounded-full border border-border bg-secondary/60 flex items-center justify-center flex-shrink-0">
                    <Check className="w-3 h-3 text-foreground" strokeWidth={2.5} />
                  </div>
                  <span className="text-foreground/90 text-[14px]">{item}</span>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default ShowcaseSection;
