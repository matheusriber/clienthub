import { useState } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useData } from "@/contexts/DataContext";
import { licenseLabel, type LicenseType } from "@/data/seedData";
import { LogoMark } from "@/components/brand/Logo";
import { Building2, Sparkles } from "lucide-react";

const plans: { value: LicenseType; title: string; desc: string }[] = [
  { value: "trial", title: "Trial", desc: "Teste completo — ideal para começar do zero" },
  { value: "pro", title: "Pro", desc: "Operação em crescimento" },
  { value: "enterprise", title: "Enterprise", desc: "Grandes volumes e suporte dedicado" },
];

const CreateWorkspace = () => {
  const [name, setName] = useState("");
  const [license, setLicense] = useState<LicenseType>("trial");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { createWorkspace, currentUser } = useData();
  const navigate = useNavigate();

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = name.trim();
    if (t.length < 2) {
      setError("Informe um nome com pelo menos 2 caracteres.");
      return;
    }
    setError("");
    setLoading(true);
    const result = await createWorkspace(t, license);
    setLoading(false);
    if (!result.ok) {
      setError(result.error ?? "Não foi possível criar o espaço.");
      return;
    }
    navigate("/app", { replace: true });
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center relative overflow-hidden bg-background p-4">
      <div className="absolute inset-0 bg-mesh opacity-60" />
      <div className="absolute inset-0 grid-bg" />
      <div
        className="absolute top-1/4 -left-32 h-96 w-96 rounded-full blur-3xl opacity-20"
        style={{ background: "var(--gradient-brand)" }}
      />
      <div
        className="absolute bottom-1/4 -right-32 h-96 w-96 rounded-full blur-3xl opacity-15"
        style={{ background: "var(--gradient-accent)" }}
      />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative z-10 w-full max-w-lg glass rounded-2xl p-8 md:p-10"
        style={{
          boxShadow: "0 0 80px hsl(var(--glow-primary) / 0.08), 0 20px 60px rgba(0,0,0,0.5)",
        }}
      >
        <div className="flex items-center gap-3 mb-6">
          <LogoMark className="h-8 w-8 text-foreground" />
          <span className="text-lg font-bold text-foreground">Novo espaço</span>
        </div>

        <div className="mb-8">
          <div className="w-12 h-12 rounded-xl bg-primary/15 flex items-center justify-center mb-4">
            <Building2 className="w-6 h-6 text-primary" />
          </div>
          <h1 className="text-xl font-bold text-foreground">Criar espaço de trabalho</h1>
          <p className="text-sm text-muted-foreground mt-2">
            O nome da sua empresa aparece no topo do painel. Você começa com a base vazia e cadastra clientes na área
            Clientes.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[1px] mb-2">
              Nome da empresa
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Minha empresa ou condomínio"
              required
              className="w-full px-4 py-3 rounded-lg text-sm text-foreground placeholder:text-muted-foreground bg-secondary/50 border border-border focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[1px] mb-3">
              Licença
            </label>
            <div className="space-y-2">
              {plans.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setLicense(p.value)}
                  className={`w-full text-left px-4 py-3 rounded-lg border transition-all ${
                    license === p.value
                      ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                      : "border-border bg-secondary/30 hover:border-muted-foreground/30"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-foreground text-sm">{p.title}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-secondary text-muted-foreground font-medium">
                      {licenseLabel(p.value)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{p.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="text-sm text-destructive text-center">{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-lg text-sm font-semibold bg-foreground text-background hover:bg-foreground/90 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
            style={{ boxShadow: "0 4px 20px hsl(var(--glow-primary) / 0.25)" }}
          >
            <Sparkles className="w-4 h-4" />
            {loading ? "Criando…" : "Criar espaço e entrar"}
          </button>
        </form>
      </motion.div>
    </div>
  );
};

export default CreateWorkspace;
