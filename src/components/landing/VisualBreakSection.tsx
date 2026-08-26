import { motion } from "framer-motion";
import { SignalsMockup } from "./ProductMockup";

const VisualBreakSection = () => {
  return (
    <section className="relative py-28">
      <div className="max-w-[1200px] mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
          className="relative rounded-2xl overflow-hidden border border-border bg-card glow-md"
        >
          <div className="grid lg:grid-cols-2">
            <div className="p-8 md:p-12 flex flex-col justify-center">
              <span className="text-xs font-mono text-muted-foreground tracking-[0.12em] uppercase">
                Inteligência em ação
              </span>
              <h2 className="text-3xl md:text-[2.5rem] font-normal tracking-[-0.02em] mt-4 mb-5 leading-[1.1] text-foreground">
                Cada dado conta uma história
              </h2>
              <p className="text-muted-foreground text-base md:text-lg leading-relaxed max-w-md">
                Transforme cliques, contratos, NPS e tickets em insights claros para tomar
                decisões com confiança — antes que o churn aconteça.
              </p>
            </div>
            <div className="relative p-6 md:p-8 lg:pl-0 flex items-center">
              <div className="w-full rounded-xl overflow-hidden border border-border bg-background/60 glow-sm">
                <SignalsMockup />
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default VisualBreakSection;
