import { motion } from "framer-motion";

const testimonials = [
  {
    quote: "O ClientHub transformou completamente nossa operação de CS. Reduzimos o churn em 40% nos primeiros 3 meses.",
    name: "Marina Silva",
    role: "Head de CS",
    company: "TechCorp",
    initials: "MS",
  },
  {
    quote: "A visibilidade que temos agora sobre a saúde dos clientes é incomparável. Nenhum cliente fica esquecido.",
    name: "Carlos Mendes",
    role: "VP Customer Success",
    company: "DataFlow",
    initials: "CM",
  },
  {
    quote: "Implementação rápida e resultado imediato. O health score nos ajuda a priorizar quem realmente precisa de atenção.",
    name: "Ana Rodrigues",
    role: "Diretora de Operações",
    company: "SaaSBrasil",
    initials: "AR",
  },
];

const TestimonialsSection = () => {
  return (
    <section id="depoimentos" className="relative py-28 hairline">
      <div className="max-w-[1200px] mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="max-w-2xl mb-16"
        >
          <span className="text-xs font-mono text-muted-foreground tracking-[0.12em] uppercase">
            Depoimentos
          </span>
          <h2 className="text-3xl md:text-[2.75rem] font-normal tracking-[-0.02em] leading-[1.08] mt-4 text-foreground">
            Quem usa, recomenda
          </h2>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-5">
          {testimonials.map((t, i) => (
            <motion.div
              key={t.name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.08 }}
              className="flex flex-col justify-between rounded-2xl border border-border bg-card p-7 hover:bg-secondary/40 transition-colors duration-300"
            >
              <p className="text-foreground/90 text-[15px] leading-relaxed mb-8">
                "{t.quote}"
              </p>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full border border-border bg-secondary/60 flex items-center justify-center text-[11px] font-medium text-foreground">
                  {t.initials}
                </div>
                <div>
                  <p className="text-[13.5px] font-medium text-foreground">{t.name}</p>
                  <p className="text-[12px] text-muted-foreground">{t.role} · {t.company}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TestimonialsSection;
