import { Navigate, useNavigate } from "react-router-dom";
import { Building2, Check } from "lucide-react";
import { useData } from "@/contexts/DataContext";
import { DASHBOARD_PATH, CREATE_WORKSPACE_PATH } from "@/lib/auth/postAuthRouting";
import { licenseLabel } from "@/data/seedData";
import { LogoMark } from "@/components/brand/Logo";

const SelectWorkspace = () => {
  const { isAuthenticated, authReady, workspaces, workspaceMembers, currentUser, selectWorkspace } = useData();
  const navigate = useNavigate();

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
        Carregando licenças…
      </div>
    );
  }

  if (!isAuthenticated || !currentUser) {
    return <Navigate to="/login" replace />;
  }

  const myWorkspaces = workspaces.filter((workspace) =>
    workspaceMembers.some(
      (member) =>
        member.workspaceId === workspace.id &&
        member.userId === currentUser.id &&
        member.status === "active"
    )
  );

  if (myWorkspaces.length === 0) {
    return <Navigate to={CREATE_WORKSPACE_PATH} replace />;
  }

  if (myWorkspaces.length === 1) {
    return <Navigate to={DASHBOARD_PATH} replace />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-2xl glass rounded-2xl p-8 border border-border/60">
        <div className="flex items-center gap-3 mb-6">
          <LogoMark className="h-8 w-8" />
          <div>
            <h1 className="text-lg font-bold">Escolha a licença</h1>
            <p className="text-sm text-muted-foreground">Selecione o espaço de trabalho que deseja acessar.</p>
          </div>
        </div>

        <div className="grid gap-3">
          {myWorkspaces.map((workspace) => (
            <button
              key={workspace.id}
              type="button"
              onClick={() => {
                selectWorkspace(workspace.id);
                navigate(DASHBOARD_PATH, { replace: true });
              }}
              className="flex items-center gap-4 rounded-xl border border-border/70 bg-secondary/20 px-4 py-4 text-left hover:border-primary/40 hover:bg-secondary/40 transition-colors"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Building2 size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold truncate">{workspace.name}</div>
                <div className="text-xs text-muted-foreground">
                  Licença {licenseLabel(workspace.license)}
                </div>
              </div>
              <Check size={18} className="text-muted-foreground" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default SelectWorkspace;
