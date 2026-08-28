import { workspacesForUser, type Workspace, type WorkspaceMember } from "@/data/seedData";

export const CREATE_WORKSPACE_PATH = "/criar-workspace";
export const CREATE_WORKSPACE_APP_PATH = "/app/workspace/novo";
export const SELECT_WORKSPACE_PATH = "/app/workspaces";
export const DASHBOARD_PATH = "/app";

export type PostAuthDestination =
  | "pending"
  | "create-workspace"
  | "select-workspace"
  | "dashboard";

export function resolvePostAuthDestination(input: {
  authReady: boolean;
  hasSession: boolean;
  isPasswordRecovery: boolean;
  workspaces: Workspace[];
  workspaceMembers: WorkspaceMember[];
  userId: string | null;
  currentWorkspaceId: string | null;
}): PostAuthDestination {
  const {
    authReady,
    hasSession,
    isPasswordRecovery,
    workspaces,
    workspaceMembers,
    userId,
    currentWorkspaceId,
  } = input;

  if (!authReady || !hasSession || isPasswordRecovery || !userId) {
    return "pending";
  }

  const activeWorkspaces = workspacesForUser(workspaces, workspaceMembers, userId);
  const count = activeWorkspaces.length;

  if (count === 0) return "create-workspace";
  if (count > 1 && currentWorkspaceId == null) return "select-workspace";
  return "dashboard";
}

export function postAuthRoute(destination: PostAuthDestination): string {
  switch (destination) {
    case "create-workspace":
      return CREATE_WORKSPACE_PATH;
    case "select-workspace":
      return SELECT_WORKSPACE_PATH;
    case "dashboard":
      return DASHBOARD_PATH;
    default:
      return DASHBOARD_PATH;
  }
}

export type LoginResult =
  | "ok"
  | "bad"
  | "no-workspace"
  | "rate-limited"
  | "choose-workspace";

export function loginResultFromMembershipCount(
  activeCount: number,
  currentWorkspaceId: string | null
): LoginResult {
  if (activeCount === 0) return "no-workspace";
  if (activeCount > 1 && currentWorkspaceId == null) return "choose-workspace";
  return "ok";
}
