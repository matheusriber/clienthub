import { useMemo } from "react";
import { useData } from "@/contexts/DataContext";
import type { WorkspaceRole } from "@/data/seedData";

/**
 * Permissões no workspace atual.
 * - owner / admin: podem alterar dados e gerir utilizadores
 * - gestor: navega em todas as áreas, sem mutações (só leitura)
 */
export function useWorkspacePermissions() {
  const { currentUser, currentWorkspaceId, workspaceMembers, workspaces } = useData();

  const role: WorkspaceRole | null = useMemo(() => {
    if (!currentUser || currentWorkspaceId == null) return null;
    const m = workspaceMembers.find(
      (x) => x.workspaceId === currentWorkspaceId && x.userId === currentUser.id
    );
    return m?.role ?? null;
  }, [currentUser, currentWorkspaceId, workspaceMembers]);

  const canMutate = role === "owner" || role === "admin";
  const isGestor = role === "gestor";
  const isOwner = useMemo(() => {
    if (!currentWorkspaceId || !currentUser) return false;
    const ws = workspaces.find((w) => w.id === currentWorkspaceId);
    return ws?.ownerId === currentUser.id;
  }, [currentWorkspaceId, currentUser, workspaces]);

  /** Detentor da licença (ownerId do workspace): cadastra utilizadores e perfis neste espaço */
  const canManageUsers = useMemo(() => {
    if (!currentWorkspaceId || !currentUser) return false;
    const ws = workspaces.find((w) => w.id === currentWorkspaceId);
    return ws?.ownerId === currentUser.id;
  }, [currentWorkspaceId, currentUser, workspaces]);

  return {
    role,
    canMutate,
    isGestor,
    isOwner,
    canManageUsers,
  };
}
