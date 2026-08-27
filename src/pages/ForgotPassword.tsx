import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useData } from "@/contexts/DataContext";
import { LogoMark } from "@/components/brand/Logo";
import { ArrowLeft, Mail, AlertCircle, CheckCircle2 } from "lucide-react";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { requestPasswordReset, isPasswordRecovery } = useData();

  if (isPasswordRecovery) {
    return <Navigate to="/redefinir-senha" replace />;
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;

    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      const result = await requestPasswordReset(email);
      setMessage(result.message);
    } catch {
      setError("Não foi possível processar o pedido. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center relative overflow-hidden bg-background">
      <div className="absolute inset-0 bg-mesh opacity-60" />
      <div className="absolute inset-0 grid-bg" />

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
        className="relative z-10 w-[440px] max-w-[92vw] glass rounded-2xl p-10"
      >
        <div className="text-center mb-8">
          <LogoMark className="h-9 w-9 text-foreground mx-auto mb-4" />
          <h1 className="text-lg font-semibold text-foreground">Recuperar senha</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Enviaremos um link seguro para redefinir sua senha.
          </p>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5">
          <div>
            <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[1px] mb-2">
              E-mail
            </label>
            <div className="relative">
              <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="seu@email.com"
                required
                disabled={loading || Boolean(message)}
                className="w-full pl-10 pr-4 py-3 rounded-lg text-sm bg-secondary/50 border border-border focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || Boolean(message)}
            className="w-full py-3.5 rounded-lg text-sm font-semibold bg-foreground text-background hover:bg-foreground/90 disabled:opacity-60"
          >
            {loading ? "Enviando…" : message ? "Instruções enviadas" : "Enviar instruções"}
          </button>

          {message && (
            <div className="flex items-start gap-2 px-4 py-3 rounded-lg text-sm text-foreground bg-primary/10 border border-primary/20">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
              {message}
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 px-4 py-3 rounded-lg text-sm text-destructive-foreground bg-destructive/10 border border-destructive/30">
              <AlertCircle size={16} />
              {error}
            </div>
          )}
        </form>
      </motion.div>
    </div>
  );
};

export default ForgotPassword;
