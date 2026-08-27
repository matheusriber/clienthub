import { Navigate } from "react-router-dom";
import type { Permission } from "@/domain/permissions";
import { useWorkspacePermissions } from "@/hooks/useWorkspacePermissions";

export function RequirePermission({
  permission,
  children,
  fallback = <Navigate to="/app" replace />,
}: {
  permission: Permission;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  const { can } = useWorkspacePermissions();
  if (!can(permission)) return fallback;
  return children;
}
