import { describe, expect, it } from "vitest";
import { shouldNavigatePostAuth } from "@/components/PostAuthRedirect";
import { CREATE_WORKSPACE_PATH, DASHBOARD_PATH } from "@/lib/auth/postAuthRouting";

describe("shouldNavigatePostAuth", () => {
  it("destination === location.pathname → não navega", () => {
    expect(shouldNavigatePostAuth("/criar-workspace", CREATE_WORKSPACE_PATH)).toBe(false);
    expect(shouldNavigatePostAuth("/app", DASHBOARD_PATH)).toBe(false);
  });

  it("pathname diferente do destino → pode navegar", () => {
    expect(shouldNavigatePostAuth("/login", CREATE_WORKSPACE_PATH)).toBe(true);
    expect(shouldNavigatePostAuth("/login", DASHBOARD_PATH)).toBe(true);
  });
});
