import { describe, expect, it } from "vitest";
import {
  FORGOT_PASSWORD_PATH,
  GENERIC_RESET_MESSAGE,
  MIN_PASSWORD_LENGTH,
  RESET_PASSWORD_PATH,
  hasRecoveryCallbackParams,
  parseRecoveryUrlError,
  passwordResetRedirectTo,
  validateNewPassword,
} from "@/lib/auth/passwordRecovery";

describe("passwordRecovery helpers", () => {
  it("monta redirectTo com origin atual e /redefinir-senha", () => {
    expect(passwordResetRedirectTo("https://clienthub.space")).toBe(
      "https://clienthub.space/redefinir-senha"
    );
    expect(passwordResetRedirectTo("http://localhost:8080/")).toBe(
      "http://localhost:8080/redefinir-senha"
    );
    expect(RESET_PASSWORD_PATH).toBe("/redefinir-senha");
    expect(FORGOT_PASSWORD_PATH).toBe("/recuperar-senha");
  });

  it("não usa /recuperar-senha como destino do reset", () => {
    expect(passwordResetRedirectTo("https://clienthub.space")).not.toContain(
      "/recuperar-senha"
    );
  });

  it("detecta erro de link expirado na query", () => {
    const parsed = parseRecoveryUrlError(
      "?error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid"
    );
    expect(parsed?.error).toBe("access_denied");
    expect(parsed?.errorCode).toBe("otp_expired");
  });

  it("detecta callback PKCE e type=recovery", () => {
    expect(hasRecoveryCallbackParams("?code=abc123")).toBe(true);
    expect(hasRecoveryCallbackParams("?type=recovery")).toBe(true);
    expect(hasRecoveryCallbackParams("", "#access_token=x&refresh_token=y&type=recovery")).toBe(
      true
    );
    expect(hasRecoveryCallbackParams("")).toBe(false);
  });

  it("valida nova senha", () => {
    expect(validateNewPassword("", "")).toMatch(/Preencha/);
    expect(validateNewPassword("curta", "curta")).toMatch(
      new RegExp(String(MIN_PASSWORD_LENGTH))
    );
    expect(validateNewPassword("senha-forte-1", "outra")).toMatch(/coincidem/);
    expect(validateNewPassword("senha-forte-1", "senha-forte-1")).toBeNull();
  });

  it("mantém mensagem genérica de reset", () => {
    expect(GENERIC_RESET_MESSAGE).toMatch(/Se existir uma conta/i);
  });
});
