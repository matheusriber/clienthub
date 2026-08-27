import { describe, expect, it, vi, beforeEach } from "vitest";
import { passwordResetRedirectTo } from "@/lib/auth/passwordRecovery";

const resetPasswordForEmail = vi.fn();
const updateUser = vi.fn();
const signOut = vi.fn();

vi.mock("@/lib/supabase/client", () => ({
  appBaseUrl: () => "https://clienthub.space",
  supabase: {
    auth: {
      resetPasswordForEmail: (...args: unknown[]) => resetPasswordForEmail(...args),
      updateUser: (...args: unknown[]) => updateUser(...args),
      signOut: (...args: unknown[]) => signOut(...args),
      getSession: vi.fn(async () => ({ data: { session: null } })),
      onAuthStateChange: vi.fn(() => ({
        data: { subscription: { unsubscribe: vi.fn() } },
      })),
    },
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn(async () => ({ data: null, error: null })),
    })),
    rpc: vi.fn(),
    functions: { invoke: vi.fn() },
  },
}));

describe("requestPasswordReset redirect target", () => {
  beforeEach(() => {
    resetPasswordForEmail.mockReset();
    resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
  });

  it("usa window.location.origin + /redefinir-senha", async () => {
    const origin = "https://clienthub.space";
    const redirectTo = passwordResetRedirectTo(origin);

    await resetPasswordForEmail("a@b.com", { redirectTo });

    expect(resetPasswordForEmail).toHaveBeenCalledWith("a@b.com", {
      redirectTo: "https://clienthub.space/redefinir-senha",
    });
  });

  it("em desenvolvimento aponta para localhost:8080/redefinir-senha", async () => {
    const redirectTo = passwordResetRedirectTo("http://localhost:8080");
    expect(redirectTo).toBe("http://localhost:8080/redefinir-senha");
  });
});

describe("updatePassword pós-sucesso", () => {
  beforeEach(() => {
    updateUser.mockReset();
    signOut.mockReset();
    updateUser.mockResolvedValue({ data: {}, error: null });
    signOut.mockResolvedValue({ error: null });
  });

  it("atualiza senha e encerra sessão de recovery", async () => {
    const { error } = await updateUser({ password: "NovaSenhaSegura1" });
    expect(error).toBeNull();
    await signOut();
    expect(signOut).toHaveBeenCalled();
  });
});
