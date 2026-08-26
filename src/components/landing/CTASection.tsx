import { motion } from "framer-motion";
import { forwardRef } from "react";

const CTASection = forwardRef<HTMLElement>((_, ref) => {
  return (
    <section ref={ref} id="contato" className="relative py-32 overflow-hidden hairline">
      <div className="absolute inset-0 bg-gradient-hero" />
      <div className="absolute inset-0 grid-bg opacity-50" />

      <div className="relative z-10 max-w-3xl mx-auto px-6 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
        >
          <h2 className="text-4xl md:text-[3.5rem] font-normal tracking-[-0.03em] leading-[1.05] mb-6 text-foreground">
            Pronto para revolucionar seu CS?
          </h2>
          <p className="text-base md:text-lg text-muted-foreground mb-10 max-w-xl mx-auto">
            Comece gratuitamente. Sem cartão de crédito. Setup em 12 minutos.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a
              href="https://wa.me/5512997515525?text=Ol%C3%A1%2C%20gostaria%20de%20come%C3%A7ar%20a%20usar%20o%20ClientHub!"
              target="_blank"
              rel="noopener noreferrer"
              className="px-7 py-3 rounded-full bg-foreground text-background text-[15px] font-medium hover:bg-foreground/90 transition-colors"
            >
              Começar agora — é grátis
            </a>
            <a
              href="https://wa.me/5512997515525?text=Ol%C3%A1%2C%20gostaria%20de%20falar%20com%20um%20especialista%20sobre%20o%20ClientHub!"
              target="_blank"
              rel="noopener noreferrer"
              className="px-7 py-3 rounded-full border border-border/60 bg-secondary text-[15px] font-medium text-foreground hover:bg-secondary/70 transition-colors"
            >
              Falar com especialista
            </a>
          </div>
        </motion.div>
      </div>
    </section>
  );
});

CTASection.displayName = "CTASection";

export default CTASection;
