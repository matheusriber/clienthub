import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const useDataMock = vi.fn();

vi.mock("@/contexts/DataContext", () => ({
  useData: () => useDataMock(),
}));

import Login from "@/pages/Login";

describe("Login pós-auth navigation", () => {
  beforeEach(() => {
    useDataMock.mockReset();
  });

  it("com 0 memberships redireciona para /criar-workspace", async () => {
    useDataMock.mockReturnValue({
      login: vi.fn(),
      authReady: true,
      isAuthenticated: true,
      isPasswordRecovery: false,
      postAuthDestination: "create-workspace",
    });

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/criar-workspace" element={<div>Nova licença</div>} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Nova licença")).toBeInTheDocument();
    });
  });

  it("com 1 workspace redireciona para /app", async () => {
    useDataMock.mockReturnValue({
      login: vi.fn(),
      authReady: true,
      isAuthenticated: true,
      isPasswordRecovery: false,
      postAuthDestination: "dashboard",
    });

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/app" element={<div>Dashboard</div>} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Dashboard")).toBeInTheDocument();
    });
  });

  it("enquanto pending mostra formulário (não redireciona)", () => {
    useDataMock.mockReturnValue({
      login: vi.fn(),
      authReady: true,
      isAuthenticated: true,
      isPasswordRecovery: false,
      postAuthDestination: "pending",
    });

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Routes>
          <Route path="/login" element={<Login />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByRole("button", { name: /Entrar na plataforma/i })).toBeInTheDocument();
  });
});
