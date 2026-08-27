import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const updatePassword = vi.fn();

vi.mock("@/contexts/DataContext", () => ({
  useData: () => ({
    requestPasswordReset: vi.fn(),
    updatePassword,
    isPasswordRecovery: true,
    recoverySessionReady: true,
    authReady: true,
  }),
}));

vi.mock("@/lib/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({
        data: {
          session: {
            user: { id: "u1", email: "a@b.com", user_metadata: {} },
          },
        },
      })),
    },
  },
}));

import ResetPassword from "@/pages/ResetPassword";

describe("ResetPassword com sessão PASSWORD_RECOVERY", () => {
  it("mantém formulário acessível e chama updatePassword", async () => {
    updatePassword.mockResolvedValue({ ok: true });
    window.history.replaceState({}, "", "/redefinir-senha");

    render(
      <MemoryRouter initialEntries={["/redefinir-senha"]}>
        <ResetPassword />
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: /Redefinir senha/i })).toBeInTheDocument();
    expect(screen.getByLabelText("Nova senha", { selector: "#reset-password" })).toBeInTheDocument();

    fireEvent.change(document.getElementById("reset-password") as HTMLInputElement, {
      target: { value: "SenhaNova123" },
    });
    fireEvent.change(document.getElementById("reset-password-confirm") as HTMLInputElement, {
      target: { value: "SenhaNova123" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Atualizar senha/i }));

    await waitFor(() => {
      expect(updatePassword).toHaveBeenCalledWith("SenhaNova123");
    });

    expect(await screen.findByText(/Senha alterada com sucesso/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ir para o login/i })).toHaveAttribute(
      "href",
      "/login"
    );
  });

  it("bloqueia confirmação divergente sem chamar updatePassword", async () => {
    updatePassword.mockClear();
    window.history.replaceState({}, "", "/redefinir-senha");

    render(
      <MemoryRouter initialEntries={["/redefinir-senha"]}>
        <ResetPassword />
      </MemoryRouter>
    );

    await screen.findByRole("heading", { name: /Redefinir senha/i });
    fireEvent.change(document.getElementById("reset-password") as HTMLInputElement, {
      target: { value: "SenhaNova123" },
    });
    fireEvent.change(document.getElementById("reset-password-confirm") as HTMLInputElement, {
      target: { value: "outra" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Atualizar senha/i }));

    expect(await screen.findByText(/As senhas não coincidem/i)).toBeInTheDocument();
    expect(updatePassword).not.toHaveBeenCalled();
  });
});
