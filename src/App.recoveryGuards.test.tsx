import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Navigate, Route, Routes } from "react-router-dom";

function RequireAuthLike({
  isAuthenticated,
  isPasswordRecovery,
}: {
  isAuthenticated: boolean;
  isPasswordRecovery: boolean;
}) {
  if (isPasswordRecovery) return <Navigate to="/redefinir-senha" replace />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <div>Área autenticada</div>;
}

describe("guards de recovery", () => {
  it("sessão PASSWORD_RECOVERY não vai para /app nem /login", () => {
    render(
      <MemoryRouter initialEntries={["/app"]}>
        <Routes>
          <Route
            path="/app"
            element={<RequireAuthLike isAuthenticated={false} isPasswordRecovery />}
          />
          <Route path="/redefinir-senha" element={<div>Recovery OK</div>} />
          <Route path="/login" element={<div>Login</div>} />
          <Route path="/recuperar-senha" element={<div>Recuperar</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Recovery OK")).toBeInTheDocument();
    expect(screen.queryByText("Login")).not.toBeInTheDocument();
    expect(screen.queryByText("Recuperar")).not.toBeInTheDocument();
    expect(screen.queryByText("Área autenticada")).not.toBeInTheDocument();
  });

  it("login normal autenticado permanece no app", () => {
    render(
      <MemoryRouter initialEntries={["/app"]}>
        <Routes>
          <Route
            path="/app"
            element={<RequireAuthLike isAuthenticated isPasswordRecovery={false} />}
          />
          <Route path="/redefinir-senha" element={<div>Recovery OK</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText("Área autenticada")).toBeInTheDocument();
  });
});
