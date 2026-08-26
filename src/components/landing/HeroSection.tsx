import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { DashboardMockup } from "./ProductMockup";
import { PaintingStage, FloatingWindow, canvases } from "./PaintingStage";

const fade = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
};

const HeroSection = () => {
  return (
    <section className="relative overflow-hidden pt-40 pb-24">
      {/* Glow superior sutil + grelha desbotada */}
      <div className="absolute inset-0 bg-gradient-hero" />
      <div className="absolute inset-0 grid-bg opacity-60" />

      <div className="relative z-10 max-w-[1200px] mx-auto px-6 text-center">
        <motion.h1
          variants={fade}
          initial="initial"
          animate="animate"
          transition={{ duration: 0.6, delay: 0.05 }}
          className="text-[2.75rem] sm:text-6xl lg:text-[4.75rem] font-normal tracking-[-0.03em] leading-[1.04] text-foreground"
        >
          Coloque seus clientes no
          <br className="hidden sm:block" />{" "}
          <span className="text-gradient-brand">centro do seu crescimento.</span>
        </motion.h1>

        <motion.p
          variants={fade}
          initial="initial"
          animate="animate"
          transition={{ duration: 0.6, delay: 0.12 }}
          className="text-base md:text-lg text-muted-foreground max-w-2xl mx-auto mt-7 leading-relaxed"
        >
          Acompanhe a saúde da sua carteira em tempo real, antecipe cancelamentos e
          tome decisões baseadas em dados — tudo em uma plataforma feita para times de CS no Brasil.
        </motion.p>

        <motion.div
          variants={fade}
          initial="initial"
          animate="animate"
          transition={{ duration: 0.6, delay: 0.18 }}
          className="flex flex-col sm:flex-row gap-3 justify-center mt-10"
        >
          <a
            href="https://wa.me/5512997515525?text=Ol%C3%A1%2C%20gostaria%20de%20come%C3%A7ar%20a%20usar%20o%20ClientHub!"
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-foreground text-background text-[15px] font-medium hover:bg-foreground/90 transition-colors"
          >
            Começar grátis
            <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </a>
          <Link
            to="/login"
            className="inline-flex items-center justify-center px-6 py-3 rounded-full border border-border/60 bg-secondary text-[15px] font-medium text-foreground hover:bg-secondary/70 transition-colors"
          >
            Acessar plataforma
          </Link>
        </motion.div>

        {/* Painel de produto sobre tela pictórica */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.3, ease: "easeOut" }}
          className="relative max-w-5xl mx-auto mt-16"
        >
          <PaintingStage image={canvases.canvas2}>
            <FloatingWindow>
              <DashboardMockup />
            </FloatingWindow>
          </PaintingStage>
        </motion.div>
      </div>
    </section>
  );
};

export default HeroSection;
