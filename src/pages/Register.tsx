import { useState } from "react";
import { useNavigate, Link, Navigate } from "react-router-dom";
import { CREATE_WORKSPACE_PATH, postAuthRoute } from "@/lib/auth/postAuthRouting";
import { motion } from "framer-motion";
import { useData } from "@/contexts/DataContext";
import { LogoMark } from "@/components/brand/Logo";
import { ArrowLeft, Mail, Lock, User, AlertCircle } from "lucide-react";

const Register = () => {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const {
    register,
    isAuthenticated,
    isPasswordRecovery,
    authReady,
    postAuthDestination,
  } = useData();
  const navigate = useNavigate();

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
        Restaurando sessão…
      </div>
    );
  }

  if (isPasswordRecovery) return <Navigate to="/redefinir-senha" replace />;

  if (isAuthenticated && postAuthDestination !== "pending") {
    return <Navigate to={postAuthRoute(postAuthDestination)} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("A senha deve ter pelo menos 8 caracteres.");
      return;
    }
    if (password !== confirm) {
      setError("As senhas não coincidem.");
      return;
    }
    const res = await register(nome, email, password);
    if (res.ok) {
      navigate(CREATE_WORKSPACE_PATH, { replace: true });
    } else {
      setError(res.error ?? "Não foi possível criar a conta.");
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center relative overflow-hidden bg-background">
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

      <Link
        to="/login"
        className="absolute top-6 left-6 z-20 flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft size={16} />
        Voltar ao login
      </Link>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="relative z-10 w-[440px] max-w-[92vw] glass rounded-2xl p-10"
        style={{
          boxShadow: "0 0 80px hsl(var(--glow-primary) / 0.08), 0 20px 60px rgba(0,0,0,0.5)",
        }}
      >
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-4">
            <LogoMark className="h-9 w-9 text-foreground" />
            <span className="text-xl font-bold tracking-tight text-foreground">ClientHub</span>
          </div>
          <h1 className="text-lg font-semibold text-foreground">Criar conta</h1>
          <p className="text-sm text-muted-foreground mt-1">Depois você configura seu espaço de trabalho</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[1px] mb-2">Nome</label>
            <div className="relative">
              <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Seu nome"
                required
                className="w-full pl-10 pr-4 py-3 rounded-lg text-sm text-foreground placeholder:text-muted-foreground bg-secondary/50 border border-border focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[1px] mb-2">E-mail</label>
            <div className="relative">
              <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                required
                className="w-full pl-10 pr-4 py-3 rounded-lg text-sm text-foreground placeholder:text-muted-foreground bg-secondary/50 border border-border focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[1px] mb-2">Senha</label>
            <div className="relative">
              <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 8 caracteres"
                required
                minLength={6}
                className="w-full pl-10 pr-4 py-3 rounded-lg text-sm text-foreground placeholder:text-muted-foreground bg-secondary/50 border border-border focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[1px] mb-2">Confirmar senha</label>
            <div className="relative">
              <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
                className="w-full pl-10 pr-4 py-3 rounded-lg text-sm text-foreground placeholder:text-muted-foreground bg-secondary/50 border border-border focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
              />
            </div>
          </div>

          {error && (
            <div
              className="flex items-center gap-2 px-4 py-3 rounded-lg text-sm text-destructive-foreground"
              style={{
                background: "hsl(var(--destructive) / 0.1)",
                border: "1px solid hsl(var(--destructive) / 0.3)",
              }}
            >
              <AlertCircle size={16} />
              {error}
            </div>
          )}

          <button
            type="submit"
            className="w-full py-3.5 mt-2 rounded-lg text-sm font-semibold bg-foreground text-background hover:bg-foreground/90 transition-all"
            style={{ boxShadow: "0 4px 20px hsl(var(--glow-primary) / 0.25)" }}
          >
            Criar conta e configurar espaço
          </button>
        </form>
      </motion.div>
    </div>
  );
};

export default Register;
