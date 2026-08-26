import { motion, useInView } from "framer-motion";
import { useRef, useState, useEffect } from "react";

const metrics = [
  { value: 98, suffix: "%", label: "Retenção de Clientes", description: "Média dos nossos usuários" },
  { value: 3.2, suffix: "x", label: "ROI Médio", description: "Retorno sobre investimento" },
  { value: 45, suffix: "%", label: "Redução de Churn", description: "Nos primeiros 90 dias" },
  { value: 12, suffix: "min", label: "Tempo de Setup", description: "Do zero ao primeiro insight" },
];

const AnimatedCounter = ({ value, suffix }: { value: number; suffix: string }) => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true });
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!isInView) return;
    const duration = 2000;
    const steps = 60;
    const increment = value / steps;
    let current = 0;
    const timer = setInterval(() => {
      current += increment;
      if (current >= value) {
        setCount(value);
        clearInterval(timer);
      } else {
        setCount(Number(current.toFixed(1)));
      }
    }, duration / steps);
    return () => clearInterval(timer);
  }, [isInView, value]);

  return (
    <span ref={ref} className="text-4xl md:text-5xl font-normal text-foreground tabular-nums tracking-tight">
      {count}{suffix}
    </span>
  );
};

const MetricsSection = () => {
  return (
    <section id="métricas" className="relative py-28 hairline">
      <div className="max-w-[1200px] mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="max-w-2xl mb-16"
        >
          <span className="text-xs font-mono text-muted-foreground tracking-[0.12em] uppercase">
            Resultados reais
          </span>
          <h2 className="text-3xl md:text-[2.75rem] font-normal tracking-[-0.02em] leading-[1.08] mt-4 text-foreground">
            Números que falam por si
          </h2>
        </motion.div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-border rounded-2xl overflow-hidden border border-border">
          {metrics.map((m, i) => (
            <motion.div
              key={m.label}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.08 }}
              className="bg-card p-8"
            >
              <AnimatedCounter value={m.value} suffix={m.suffix} />
              <p className="text-foreground text-[14px] font-medium mt-4">{m.label}</p>
              <p className="text-[13px] text-muted-foreground mt-1">{m.description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default MetricsSection;
