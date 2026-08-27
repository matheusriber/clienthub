import { useMemo } from "react";
import { useData } from "@/contexts/DataContext";
import {
  hasPermission,
  type Permission,
  canMutateClients,
} from "@/domain/permissions";
import { memberRoleLegacy } from "@/data/seedData";
import type { WorkspaceRole } from "@/data/seedData";

export function useWorkspacePermissions() {
  const {
    currentUser,
    currentWorkspaceId,
    workspaceMembers,
    workspaces,
    currentPermissions,
    can,
  } = useData();

  const currentMember = useMemo(() => {
    if (!currentUser || currentWorkspaceId == null) return null;
    return (
      workspaceMembers.find(
        (member) => member.workspaceId === currentWorkspaceId && member.userId === currentUser.id
      ) ?? null
    );
  }, [currentUser, currentWorkspaceId, workspaceMembers]);

  const role: WorkspaceRole | null = useMemo(() => {
    if (!currentMember) return null;
    return memberRoleLegacy(currentMember);
  }, [currentMember]);

  const canMutate = canMutateClients(currentPermissions);
  const isGestor = role === "gestor";
  const isOwner = useMemo(() => {
    if (!currentWorkspaceId || !currentUser) return false;
    const ws = workspaces.find((workspace) => workspace.id === currentWorkspaceId);
    return ws?.ownerId === currentUser.id;
  }, [currentWorkspaceId, currentUser, workspaces]);

  const canManageUsers = can("users.create") || can("users.edit") || can("users.remove");

  const has = (permission: Permission) => hasPermission(currentPermissions, permission);

  return {
    role,
    rolePreset: currentMember?.rolePreset ?? null,
    permissions: currentPermissions,
    can,
    has,
    canMutate,
    isGestor,
    isOwner,
    canManageUsers,
  };
}
