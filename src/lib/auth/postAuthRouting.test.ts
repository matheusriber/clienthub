import { describe, expect, it } from "vitest";
import {
  CREATE_WORKSPACE_PATH,
  DASHBOARD_PATH,
  SELECT_WORKSPACE_PATH,
  loginResultFromMembershipCount,
  postAuthRoute,
  resolvePostAuthDestination,
} from "@/lib/auth/postAuthRouting";
import type { Workspace, WorkspaceMember } from "@/data/seedData";

const userId = "user-1";

function member(workspaceId: string, status: WorkspaceMember["status"] = "active"): WorkspaceMember {
  return {
    id: `m-${workspaceId}`,
    workspaceId,
    userId,
    rolePreset: "owner",
    status,
    permissions: [],
  };
}

function workspace(id: string): Workspace {
  return {
    id,
    name: `Workspace ${id}`,
    ownerId: userId,
    license: "trial",
    createdAt: "2026-01-01",
  };
}

describe("postAuthRouting", () => {
  it("0 memberships → create-workspace", () => {
    expect(
      resolvePostAuthDestination({
        authReady: true,
        hasSession: true,
        isPasswordRecovery: false,
        workspaces: [],
        workspaceMembers: [],
        userId,
        currentWorkspaceId: null,
      })
    ).toBe("create-workspace");

    expect(postAuthRoute("create-workspace")).toBe(CREATE_WORKSPACE_PATH);
    expect(loginResultFromMembershipCount(0, null)).toBe("no-workspace");
  });

  it("1 membership → dashboard com auto-seleção", () => {
    const ws = workspace("ws-1");
    expect(
      resolvePostAuthDestination({
        authReady: true,
        hasSession: true,
        isPasswordRecovery: false,
        workspaces: [ws],
        workspaceMembers: [member("ws-1")],
        userId,
        currentWorkspaceId: "ws-1",
      })
    ).toBe("dashboard");

    expect(loginResultFromMembershipCount(1, "ws-1")).toBe("ok");
    expect(postAuthRoute("dashboard")).toBe(DASHBOARD_PATH);
  });

  it("2+ memberships sem seleção → select-workspace", () => {
    const ws1 = workspace("ws-1");
    const ws2 = workspace("ws-2");
    expect(
      resolvePostAuthDestination({
        authReady: true,
        hasSession: true,
        isPasswordRecovery: false,
        workspaces: [ws1, ws2],
        workspaceMembers: [member("ws-1"), member("ws-2")],
        userId,
        currentWorkspaceId: null,
      })
    ).toBe("select-workspace");

    expect(loginResultFromMembershipCount(2, null)).toBe("choose-workspace");
    expect(postAuthRoute("select-workspace")).toBe(SELECT_WORKSPACE_PATH);
  });

  it("2+ memberships com workspace salvo → dashboard", () => {
    const ws1 = workspace("ws-1");
    const ws2 = workspace("ws-2");
    expect(
      resolvePostAuthDestination({
        authReady: true,
        hasSession: true,
        isPasswordRecovery: false,
        workspaces: [ws1, ws2],
        workspaceMembers: [member("ws-1"), member("ws-2")],
        userId,
        currentWorkspaceId: "ws-2",
      })
    ).toBe("dashboard");

    expect(loginResultFromMembershipCount(2, "ws-2")).toBe("ok");
  });
});
