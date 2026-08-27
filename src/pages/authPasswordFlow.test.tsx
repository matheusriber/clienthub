import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ForgotPassword from "@/pages/ForgotPassword";
import ResetPassword from "@/pages/ResetPassword";

const requestPasswordReset = vi.fn();
const updatePassword = vi.fn();

vi.mock("@/contexts/DataContext", () => ({
  useData: () => ({
    requestPasswordReset,
    updatePassword,
    isPasswordRecovery: false,
    recoverySessionReady: false,
    authReady: true,
  }),
}));

vi.mock("@/lib/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({ data: { session: null } })),
    },
  },
}));

describe("ForgotPassword", () => {
  beforeEach(() => {
    requestPasswordReset.mockReset();
    requestPasswordReset.mockResolvedValue({
      ok: true,
      message:
        "Se existir uma conta associada a este e-mail, enviaremos um link para redefinir sua senha.",
    });
  });

  it("solicita reset e mostra mensagem genérica com loading", async () => {
    render(
      <MemoryRouter>
        <ForgotPassword />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText("seu@email.com"), {
      target: { value: "user@clienthub.space" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Enviar instruções/i }));

    await waitFor(() => {
      expect(requestPasswordReset).toHaveBeenCalledWith("user@clienthub.space");
    });

    expect(
      await screen.findByText(/Se existir uma conta associada a este e-mail/i)
    ).toBeInTheDocument();
  });
});

describe("ResetPassword", () => {
  beforeEach(() => {
    updatePassword.mockReset();
    updatePassword.mockResolvedValue({ ok: true });
    window.history.replaceState({}, "", "/redefinir-senha");
  });

  it("mostra estado inválido quando não há sessão de recovery", async () => {
    render(
      <MemoryRouter initialEntries={["/redefinir-senha"]}>
        <ResetPassword />
      </MemoryRouter>
    );

    expect(
      await screen.findByText(/inválido ou expirou/i, {}, { timeout: 4000 })
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Solicitar novo link/i })).toHaveAttribute(
      "href",
      "/recuperar-senha"
    );
  });

  it("mostra erro imediato quando a URL traz otp_expired", async () => {
    window.history.replaceState(
      {},
      "",
      "/redefinir-senha?error=access_denied&error_code=otp_expired"
    );

    render(
      <MemoryRouter
        initialEntries={["/redefinir-senha?error=access_denied&error_code=otp_expired"]}
      >
        <ResetPassword />
      </MemoryRouter>
    );

    expect(await screen.findByText(/inválido ou expirou/i)).toBeInTheDocument();
  });
});
