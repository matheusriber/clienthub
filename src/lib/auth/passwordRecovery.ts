/** Helpers for password recovery redirects and callback detection. */

export const RESET_PASSWORD_PATH = "/redefinir-senha";
export const FORGOT_PASSWORD_PATH = "/recuperar-senha";
export const MIN_PASSWORD_LENGTH = 8;

/** Always use the current browser origin so prod/dev redirects stay correct. */
export function passwordResetRedirectTo(origin = window.location.origin): string {
  return `${origin.replace(/\/$/, "")}${RESET_PASSWORD_PATH}`;
}

export type RecoveryUrlError = {
  error: string;
  errorCode: string | null;
  description: string | null;
};

/** Supabase may return error details in query or hash when the link is invalid/expired. */
export function parseRecoveryUrlError(
  search: string,
  hash = ""
): RecoveryUrlError | null {
  const fromSearch = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const hashQuery = hash.startsWith("#") ? hash.slice(1) : hash;
  const fromHash = new URLSearchParams(hashQuery.includes("=") ? hashQuery : "");

  const error = fromSearch.get("error") ?? fromHash.get("error");
  if (!error) return null;

  return {
    error,
    errorCode: fromSearch.get("error_code") ?? fromHash.get("error_code"),
    description:
      fromSearch.get("error_description") ?? fromHash.get("error_description"),
  };
}

/** True when the URL looks like a recovery callback (PKCE code or implicit tokens). */
export function hasRecoveryCallbackParams(search: string, hash = ""): boolean {
  if (parseRecoveryUrlError(search, hash)) return true;

  const fromSearch = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const hashQuery = hash.startsWith("#") ? hash.slice(1) : hash;
  const fromHash = new URLSearchParams(hashQuery.includes("=") ? hashQuery : "");

  const type = fromSearch.get("type") ?? fromHash.get("type");
  if (type === "recovery") return true;

  if (fromSearch.get("code")) return true;
  if (fromHash.get("access_token") && fromHash.get("type") === "recovery") return true;
  if (fromHash.get("access_token") && !fromHash.get("type")) {
    // Implicit flow without type still may be recovery; treat presence of tokens as pending.
    return Boolean(fromHash.get("refresh_token"));
  }

  return false;
}

export function validateNewPassword(
  password: string,
  confirm: string
): string | null {
  if (!password || !confirm) {
    return "Preencha a nova senha e a confirmação.";
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
  }
  if (password !== confirm) {
    return "As senhas não coincidem.";
  }
  return null;
}

export const GENERIC_RESET_MESSAGE =
  "Se existir uma conta associada a este e-mail, enviaremos um link para redefinir sua senha.";
