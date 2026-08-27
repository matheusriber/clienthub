import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useData } from "@/contexts/DataContext";
import { LogoMark } from "@/components/brand/Logo";
import { Lock, AlertCircle, CheckCircle2 } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import {
  FORGOT_PASSWORD_PATH,
  hasRecoveryCallbackParams,
  parseRecoveryUrlError,
  validateNewPassword,
} from "@/lib/auth/passwordRecovery";

type PageState = "loading" | "ready" | "invalid" | "success";

const RECOVERY_WAIT_MS = 8_000;

const ResetPassword = () => {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pageState, setPageState] = useState<PageState>("loading");
  const [submitting, setSubmitting] = useState(false);
  const { updatePassword, isPasswordRecovery, recoverySessionReady, authReady } = useData();
  const settledRef = useRef(false);

  useEffect(() => {
    const urlError = parseRecoveryUrlError(window.location.search, window.location.hash);
    if (urlError) {
      settledRef.current = true;
      setPageState("invalid");
      return;
    }

    let cancelled = false;
    const pendingCallback = hasRecoveryCallbackParams(
      window.location.search,
      window.location.hash
    );

    const markReady = () => {
      if (cancelled || settledRef.current) return;
      settledRef.current = true;
      setPageState("ready");
    };

    const markInvalid = () => {
      if (cancelled || settledRef.current) return;
      settledRef.current = true;
      setPageState("invalid");
    };

    // Aguarda o SDK processar PKCE/hash e o evento PASSWORD_RECOVERY.
    const timeoutId = window.setTimeout(() => {
      void (async () => {
        const { data } = await supabase.auth.getSession();
        if (data.session || isPasswordRecovery || recoverySessionReady) {
          markReady();
        } else {
          markInvalid();
        }
      })();
    }, pendingCallback ? RECOVERY_WAIT_MS : 2_500);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [isPasswordRecovery, recoverySessionReady]);

  useEffect(() => {
    if (settledRef.current) return;
    if (!authReady) return;

    if (isPasswordRecovery && recoverySessionReady) {
      settledRef.current = true;
      setPageState("ready");
      return;
    }

    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (settledRef.current) return;
      if (data.session && (isPasswordRecovery || recoverySessionReady)) {
        settledRef.current = true;
        setPageState("ready");
      }
    })();
  }, [authReady, isPasswordRecovery, recoverySessionReady]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    const validationError = validateNewPassword(password, confirm);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const result = await updatePassword(password);
      if (!result.ok) {
        setError(result.error ?? "Não foi possível atualizar a senha.");
        setSubmitting(false);
        return;
      }
      setPageState("success");
    } catch {
      setError("Falha de rede. Tente novamente.");
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center relative overflow-hidden bg-background">
      <div className="absolute inset-0 bg-mesh opacity-60" />
      <div className="absolute inset-0 grid-bg" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-[440px] max-w-[92vw] glass rounded-2xl p-10"
      >
        <div className="text-center mb-8">
          <LogoMark className="h-9 w-9 text-foreground mx-auto mb-4" />
          <h1 className="text-lg font-semibold text-foreground">Redefinir senha</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Crie uma nova senha para sua conta.
          </p>
        </div>

        {pageState === "loading" && (
          <p className="text-center text-sm text-muted-foreground">
            Validando link de recuperação…
          </p>
        )}

        {pageState === "invalid" && (
          <div className="space-y-4">
            <div className="flex items-start gap-2 px-4 py-3 rounded-lg text-sm bg-destructive/10 border border-destructive/30 text-destructive-foreground">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-medium">Este link de recuperação é inválido ou expirou.</p>
                <p className="mt-1 text-muted-foreground">
                  Solicite um novo link para redefinir sua senha.
                </p>
              </div>
            </div>
            <Link
              to={FORGOT_PASSWORD_PATH}
              className="block w-full py-3.5 rounded-lg text-sm font-semibold text-center bg-foreground text-background"
            >
              Solicitar novo link
            </Link>
          </div>
        )}

        {pageState === "success" && (
          <div className="space-y-4">
            <div className="flex items-start gap-2 px-4 py-3 rounded-lg text-sm bg-primary/10 border border-primary/20">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-medium">Senha alterada com sucesso.</p>
                <p className="mt-1 text-muted-foreground">Sua nova senha já está ativa.</p>
              </div>
            </div>
            <Link
              to="/login"
              className="block w-full py-3.5 rounded-lg text-sm font-semibold text-center bg-foreground text-background"
            >
              Ir para o login
            </Link>
          </div>
        )}

        {pageState === "ready" && (
          <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
            <div>
              <label
                htmlFor="reset-password"
                className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[1px] mb-2"
              >
                Nova senha
              </label>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="reset-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  disabled={submitting}
                  className="w-full pl-10 pr-4 py-3 rounded-lg text-sm bg-secondary/50 border border-border disabled:opacity-60"
                />
              </div>
            </div>
            <div>
              <label
                htmlFor="reset-password-confirm"
                className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-[1px] mb-2"
              >
                Confirmar nova senha
              </label>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="reset-password-confirm"
                  type="password"
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  disabled={submitting}
                  className="w-full pl-10 pr-4 py-3 rounded-lg text-sm bg-secondary/50 border border-border disabled:opacity-60"
                />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 px-4 py-3 rounded-lg text-sm text-destructive-foreground bg-destructive/10 border border-destructive/30">
                <AlertCircle size={16} />
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-lg text-sm font-semibold bg-foreground text-background disabled:opacity-60"
            >
              {submitting ? "Atualizando…" : "Atualizar senha"}
            </button>
          </form>
        )}
      </motion.div>
    </div>
  );
};

export default ResetPassword;
