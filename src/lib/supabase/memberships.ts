import {
  permissionsFromPreset,
  type Permission,
  type RolePreset,
  isPermission,
  type MemberStatus,
} from "@/domain/permissions";
import type { LicenseType, User, Workspace, WorkspaceMember } from "@/data/seedData";
import { supabase } from "@/lib/supabase/client";

const CURRENT_WORKSPACE_KEY = "ch-current-workspace-id";

type MembershipRow = {
  id: string;
  workspace_id: string;
  user_id: string;
  role_preset: string;
  status: MemberStatus;
  workspace: {
    id: string;
    name: string;
    slug: string;
    owner_id: string;
    license: LicenseType;
    created_at: string;
  } | null;
  workspace_member_permissions: Array<{ permission: string }> | null;
};

export function readStoredWorkspaceId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(CURRENT_WORKSPACE_KEY);
}

export function storeWorkspaceId(workspaceId: string | null): void {
  if (typeof window === "undefined") return;
  if (workspaceId) localStorage.setItem(CURRENT_WORKSPACE_KEY, workspaceId);
  else localStorage.removeItem(CURRENT_WORKSPACE_KEY);
}

function mapWorkspace(row: NonNullable<MembershipRow["workspace"]>): Workspace {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    ownerId: row.owner_id,
    license: row.license,
    createdAt: row.created_at.slice(0, 10),
  };
}

function mapMember(row: MembershipRow): WorkspaceMember {
  const permissions = (row.workspace_member_permissions ?? [])
    .map((entry) => entry.permission)
    .filter(isPermission);

  return {
    id: row.id,
    workspaceId: row.workspace_id,
    userId: row.user_id,
    rolePreset: row.role_preset as RolePreset,
    status: row.status,
    permissions,
  };
}

export async function fetchMembershipBundle(userId: string): Promise<{
  workspaces: Workspace[];
  workspaceMembers: WorkspaceMember[];
}> {
  const { data, error } = await supabase
    .from("workspace_members")
    .select(
      `
        id,
        workspace_id,
        user_id,
        role_preset,
        status,
        workspace:workspaces (
          id,
          name,
          slug,
          owner_id,
          license,
          created_at
        ),
        workspace_member_permissions (permission)
      `
    )
    .eq("user_id", userId)
    .in("status", ["active", "pending"]);

  if (error) throw error;

  const rows = (data ?? []) as MembershipRow[];
  const workspaces = rows
    .map((row) => row.workspace)
    .filter((workspace): workspace is NonNullable<MembershipRow["workspace"]> => Boolean(workspace))
    .map(mapWorkspace);

  const uniqueWorkspaces = [...new Map(workspaces.map((workspace) => [workspace.id, workspace])).values()];

  return {
    workspaces: uniqueWorkspaces,
    workspaceMembers: rows.map(mapMember),
  };
}

export async function fetchWorkspaceProfiles(
  userIds: string[]
): Promise<Array<{ id: string; nome: string; email: string }>> {
  if (userIds.length === 0) return [];

  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email")
    .in("id", userIds);

  if (error) throw error;

  return (data ?? []).map((profile) => ({
    id: profile.id,
    nome: profile.full_name,
    email: profile.email,
  }));
}

export async function activatePendingMemberships(userId: string): Promise<void> {
  const { error } = await supabase
    .from("workspace_members")
    .update({ status: "active", joined_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("status", "pending");

  // Sem memberships pendentes (ou RLS sem linhas) não deve abortar o bootstrap.
  if (error) {
    console.warn("activatePendingMemberships:", error.message);
  }
}

export async function replaceMemberPermissions(
  memberId: string,
  permissions: Permission[]
): Promise<void> {
  const { error: deleteError } = await supabase
    .from("workspace_member_permissions")
    .delete()
    .eq("workspace_member_id", memberId);

  if (deleteError) throw deleteError;

  if (permissions.length === 0) return;

  const { error: insertError } = await supabase.from("workspace_member_permissions").insert(
    permissions.map((permission) => ({
      workspace_member_id: memberId,
      permission,
    }))
  );

  if (insertError) throw insertError;
}

export async function upsertWorkspaceMember(input: {
  workspaceId: string;
  userId: string;
  rolePreset: RolePreset;
  status?: MemberStatus;
  permissions?: Permission[];
  invitedBy?: string;
}): Promise<WorkspaceMember> {
  const permissions = input.permissions ?? permissionsFromPreset(input.rolePreset);

  const { data: existing, error: existingError } = await supabase
    .from("workspace_members")
    .select("id")
    .eq("workspace_id", input.workspaceId)
    .eq("user_id", input.userId)
    .maybeSingle();

  if (existingError) throw existingError;

  let memberId = existing?.id;

  if (memberId) {
    const { error: updateError } = await supabase
      .from("workspace_members")
      .update({
        role_preset: input.rolePreset,
        status: input.status ?? "active",
      })
      .eq("id", memberId);

    if (updateError) throw updateError;
  } else {
    const { data: inserted, error: insertError } = await supabase
      .from("workspace_members")
      .insert({
        workspace_id: input.workspaceId,
        user_id: input.userId,
        role_preset: input.rolePreset,
        status: input.status ?? "pending",
        invited_by: input.invitedBy ?? null,
        invited_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (insertError) throw insertError;
    memberId = inserted.id;
  }

  await replaceMemberPermissions(memberId, permissions);

  return {
    id: memberId,
    workspaceId: input.workspaceId,
    userId: input.userId,
    rolePreset: input.rolePreset,
    status: input.status ?? "pending",
    permissions,
  };
}

export function profileToUser(profile: { id: string; full_name: string; email: string }): User {
  return {
    id: profile.id,
    nome: profile.full_name,
    email: profile.email,
  };
}
