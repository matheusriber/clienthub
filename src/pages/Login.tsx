import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useData } from "@/contexts/DataContext";
import { postAuthRoute } from "@/lib/auth/postAuthRouting";
import { LogoMark } from "@/components/brand/Logo";
import { ArrowLeft, Mail, Lock, AlertCircle } from "lucide-react";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<"bad" | "rate-limited" | false>(false);
  const [submitting, setSubmitting] = useState(false);
  const {
    login,
    isAuthenticated,
    isPasswordRecovery,
    authReady,
    postAuthDestination,
  } = useData();

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
        Restaurando sessão…
      </div>
    );
  }

  if (isPasswordRecovery) return <Navigate to="/redefinir-senha" replace />;

  // Redirect declarativo (sem useEffect/ref). Evita travar em "Entrando…" se o
  // bootstrap oscilar — o <Navigate> remonta e tenta de novo.
  if (isAuthenticated && postAuthDestination !== "pending") {
    return (
      <>
        <Navigate to={postAuthRoute(postAuthDestination)} replace />
        <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
          Entrando…
        </div>
      </>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setError(false);

    try {
      const result = await login(email, password);
      if (result === "bad" || result === "rate-limited") {
        setError(result);
        setTimeout(() => setError(false), 3000);
      }
      // Destino pós-auth: onAuthStateChange → bootstrap → <Navigate> acima.
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center relative overflow-hidden bg-background">
      {/* Mesh gradient background — same as landing */}
      <div className="absolute inset-0 bg-mesh opacity-60" />
      <div className="absolute inset-0 grid-bg" />

      {/* Floating orbs */}
      <div
        className="absolute top-1/4 -left-32 w-96 h-96 rounded-full blur-3xl opacity-20"
        style={{ background: "var(--gradient-brand)" }}
      />
      <div
        className="absolute bottom-1/4 -right-32 w-96 h-96 rounded-full blur-3xl opacity-15"
        style={{ background: "var(--gradient-accent)" }}
      />

      {/* Back to home */}
      <Link
        to="/"
        className="absolute top-6 left-6 z-20 flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft size={16} />
        Voltar
      </Link>

      {/* Login card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="relative z-10 w-[440px] max-w-[92vw] glass rounded-2xl p-10"
        style={{
          boxShadow:
            "0 0 80px hsl(var(--glow-primary) / 0.08), 0 20px 60px rgba(0,0,0,0.5)",
        }}
      >
        {/* Logo + brand */}
        <div className="text-center mb-10">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="inline-flex items-center gap-3 mb-5"
          >
            <LogoMark className="h-9 w-9 text-foreground" />
            <span className="text-xl font-bold tracking-tight text-foreground">
              ClientHub
            </span>
          </motion.div>
          <div className="text-[11px] font-mono text-muted-foreground tracking-[2px] uppercase">
            Customer Success Platform
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Email */}
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[1px] mb-2">
              E-mail
            </label>
            <div className="relative">
              <Mail
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                required
                autoComplete="email"
                className="w-full pl-10 pr-4 py-3 rounded-lg text-sm text-foreground placeholder:text-muted-foreground bg-secondary/50 border border-border focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
              />
            </div>
          </div>

          {/* Password */}
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[1px] mb-2">
              Senha
            </label>
            <div className="relative">
              <Lock
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Digite sua senha"
                required
                autoComplete="current-password"
                className="w-full pl-10 pr-4 py-3 rounded-lg text-sm text-foreground placeholder:text-muted-foreground bg-secondary/50 border border-border focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
              />
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 mt-2 rounded-lg text-sm font-semibold bg-foreground text-background hover:bg-foreground/90 transition-all hover:-translate-y-0.5 disabled:opacity-60 disabled:hover:translate-y-0"
            style={{
              boxShadow: "0 4px 20px hsl(var(--glow-primary) / 0.25)",
            }}
          >
            {submitting ? "Entrando…" : "Entrar na plataforma"}
          </button>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 px-4 py-3 rounded-lg text-sm text-destructive-foreground"
              style={{
                background: "hsl(var(--destructive) / 0.1)",
                border: "1px solid hsl(var(--destructive) / 0.3)",
              }}
            >
              <AlertCircle size={16} />
              {error === "rate-limited"
                ? "Muitas tentativas. Aguarde um minuto e tente novamente."
                : "Credenciais inválidas. Verifique e-mail e senha."}
            </motion.div>
          )}
        </form>

        <p className="text-center mt-4 text-sm text-muted-foreground">
          <Link to="/recuperar-senha" className="underline underline-offset-2 hover:text-foreground">
            Esqueci minha senha
          </Link>
        </p>

        <p className="text-center mt-6 text-sm text-muted-foreground">
          Não tem conta?{" "}
          <Link to="/cadastro" className="text-foreground font-semibold underline underline-offset-2 hover:text-primary">
            Criar minha conta
          </Link>
        </p>

        <div className="text-center mt-6 text-[11px] font-mono text-muted-foreground tracking-wider">
          ClientHub © 2026 — Todos os direitos reservados
        </div>
      </motion.div>
    </div>
  );
};

export default Login;
