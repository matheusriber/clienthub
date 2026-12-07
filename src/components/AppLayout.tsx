import { useEffect, useMemo, useState } from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useData } from "@/contexts/DataContext";
import { useWorkspacePermissions } from "@/hooks/useWorkspacePermissions";
import { workspacesForUser, licenseLabel } from "@/data/seedData";
import { LogoMark } from "@/components/brand/Logo";
import {
  LayoutDashboard, Users, Star, Target,
  FolderKanban, Heart, MessageCircle, KanbanSquare, BarChart3, LogOut, Pencil, Check, X, Map, ChevronsUpDown
} from "lucide-react";

const navItems = [
  { section: "Visão Geral" },
  { id: "dashboard", label: "Dashboard BI", icon: LayoutDashboard, path: "/app" },
  { section: "Clientes" },
  { id: "clients", label: "Todos os Clientes", icon: Users, path: "/app/clients" },
  { id: "top", label: "Top 10%", icon: Star, path: "/app/top" },
  { id: "radar", label: "Radar de Saúde", icon: Target, path: "/app/radar" },
  { id: "map", label: "Mapa de Clientes", icon: Map, path: "/app/mapa" },
  { section: "Gestão" },
  { id: "chat", label: "Conversas", icon: MessageCircle, path: "/app/conversas", permission: "chat.view" },
  { id: "atendimentos", label: "Atendimentos", icon: KanbanSquare, path: "/app/atendimentos", permission: "chat.view" },
  { id: "gestao", label: "Gestão", icon: FolderKanban, path: "/app/gestao" },
  { id: "nps", label: "NPS & Satisfação", icon: Heart, path: "/app/nps" },
  { section: "Relatórios" },
  { id: "reports", label: "Exportar Relatórios", icon: BarChart3, path: "/app/reports" },
] as const;

const pageTitles: Record<string, { title: string; sub: string }> = {
  "/app": { title: "Dashboard BI", sub: "Visão geral da operação" },
  "/app/clients": { title: "Clientes", sub: "Gestão completa da base" },
  "/app/top": { title: "Top 10%", sub: "Seus melhores clientes" },
  "/app/radar": { title: "Radar de Saúde", sub: "Monitoramento em tempo real" },
  "/app/mapa": { title: "Mapa de Clientes", sub: "Distribuição geográfica da carteira" },
  "/app/conversas": { title: "Conversas", sub: "WhatsApp com seus clientes" },
  "/app/atendimentos": { title: "Atendimentos", sub: "Indicadores e quadro de chamados" },
  "/app/gestao": { title: "Gestão", sub: "Solicitações e implantação" },
  "/app/nps": { title: "NPS & Satisfação", sub: "Análise de satisfação" },
  "/app/reports": { title: "Relatórios", sub: "Exportar dados" },
};

const AppLayout = () => {
  const {
    isAuthenticated,
    userName,
    logout,
    currentUser,
    workspaces,
    workspaceMembers,
    currentWorkspaceId,
    selectWorkspace,
    can,
    updateWorkspaceName,
  } = useData();
  const { isGestor } = useWorkspacePermissions();
  const navigate = useNavigate();
  const location = useLocation();

  const [editingOrgName, setEditingOrgName] = useState(false);
  const [orgNameDraft, setOrgNameDraft] = useState("");

  const myWs = useMemo(
    () => (currentUser ? workspacesForUser(workspaces, workspaceMembers, currentUser.id) : []),
    [workspaces, workspaceMembers, currentUser]
  );

  const activeWorkspace = useMemo(
    () => (currentWorkspaceId != null ? workspaces.find((w) => w.id === currentWorkspaceId) : undefined),
    [workspaces, currentWorkspaceId]
  );

  useEffect(() => {
    if (!currentUser || myWs.length === 0) return;
    if (myWs.length > 1 && currentWorkspaceId == null) {
      navigate("/app/workspaces", { replace: true });
      return;
    }
    if (currentWorkspaceId == null) {
      selectWorkspace(myWs[0].id);
      return;
    }
    if (!myWs.some((w) => w.id === currentWorkspaceId)) {
      selectWorkspace(myWs[0].id);
    }
  }, [myWs, currentWorkspaceId, selectWorkspace, currentUser, navigate]);

  useEffect(() => {
    if (!activeWorkspace) return;
    setOrgNameDraft(activeWorkspace.name);
    setEditingOrgName(false);
  }, [activeWorkspace?.id]);

  if (!isAuthenticated || !currentUser) return <Navigate to="/login" replace />;

  if (myWs.length === 0) {
    return <Navigate to="/criar-workspace" replace />;
  }

  if (currentWorkspaceId == null) {
    return (
      <div className="h-screen flex items-center justify-center bg-background text-muted-foreground text-sm">
        Carregando espaço de trabalho…
      </div>
    );
  }

  const currentPage = pageTitles[location.pathname] || pageTitles["/app"];
  const initials = userName.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      {/* Sidebar — vidro + borda como landing */}
      <aside className="relative z-20 flex w-[260px] flex-shrink-0 flex-col overflow-y-auto border-r border-border/80 bg-card/50 backdrop-blur-xl">
        <div className="border-b border-border/60 px-5 pb-5 pt-6">
          <div className="flex items-center gap-2.5 text-foreground">
            <LogoMark className="h-7 w-7" />
            <span className="text-sm font-semibold tracking-tight">ClientHub</span>
          </div>
          {activeWorkspace && (
            <div className="mt-4 border-t border-border/50 pt-4 space-y-3">
              {myWs.length > 1 && (
                <div>
                  <label className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                    Licença ativa
                  </label>
                  <div className="relative mt-1">
                    <select
                      value={currentWorkspaceId ?? ""}
                      onChange={(event) => {
                        selectWorkspace(event.target.value);
                        navigate("/app", { replace: true });
                      }}
                      className="w-full appearance-none rounded-md border border-border bg-secondary/60 py-2 pl-3 pr-8 text-[12px] font-medium text-foreground outline-none focus:border-primary/50"
                    >
                      {myWs.map((workspace) => (
                        <option key={workspace.id} value={workspace.id}>
                          {workspace.name}
                        </option>
                      ))}
                    </select>
                    <ChevronsUpDown size={14} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  </div>
                </div>
              )}

              {editingOrgName && can("workspace.manage") ? (
                <div className="flex flex-col gap-2">
                  <label className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Empresa</label>
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={orgNameDraft}
                      onChange={(e) => setOrgNameDraft(e.target.value)}
                      className="min-w-0 flex-1 rounded-md border border-border bg-secondary/60 px-2 py-1.5 text-[12px] font-semibold text-foreground outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          void updateWorkspaceName(orgNameDraft);
                          setEditingOrgName(false);
                        }
                        if (e.key === "Escape") {
                          setEditingOrgName(false);
                          setOrgNameDraft(activeWorkspace.name);
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-primary hover:bg-secondary"
                      onClick={() => {
                        void updateWorkspaceName(orgNameDraft);
                        setEditingOrgName(false);
                      }}
                      aria-label="Guardar nome"
                    >
                      <Check size={16} />
                    </button>
                    <button
                      type="button"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
                      onClick={() => {
                        setEditingOrgName(false);
                        setOrgNameDraft(activeWorkspace.name);
                      }}
                      aria-label="Cancelar"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-1.5">
                  <div className="min-w-0 flex-1 truncate text-[13px] font-semibold text-foreground" title={activeWorkspace.name}>
                    {activeWorkspace.name}
                  </div>
                  {can("workspace.manage") && (
                    <button
                      type="button"
                      className="mt-0.5 shrink-0 rounded p-0.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                      onClick={() => {
                        setOrgNameDraft(activeWorkspace.name);
                        setEditingOrgName(true);
                      }}
                      aria-label="Editar nome da empresa"
                      title="Editar nome da empresa"
                    >
                      <Pencil size={14} />
                    </button>
                  )}
                </div>
              )}
              <div className="mt-1 text-[10px] text-muted-foreground">
                Licença{" "}
                <span className="rounded-md bg-secondary/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-foreground">
                  {licenseLabel(activeWorkspace.license)}
                </span>
              </div>
            </div>
          )}
        </div>

        <nav className="flex-1 py-2">
          {navItems.map((item, i) => {
            if ("section" in item) {
              return (
                <div key={i} className="px-4 pb-1.5 pt-5 text-[10px] font-semibold uppercase tracking-[1.2px] text-muted-foreground">
                  {item.section}
                </div>
              );
            }
            if ("permission" in item && !can(item.permission)) return null;
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.path)}
                className={`group relative mx-2.5 mb-0.5 flex w-[calc(100%-1.25rem)] items-center gap-2.5 rounded-lg px-3.5 py-2 text-left text-[13.5px] transition-colors ${
                  isActive
                    ? "bg-secondary font-medium text-foreground"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-foreground/80" />
                )}
                <Icon size={16} className={isActive ? "opacity-90" : "opacity-60 group-hover:opacity-90"} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-border/60 p-4">
          <div className="mb-3 flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold text-primary-foreground"
              style={{ background: "var(--gradient-brand)", boxShadow: "0 2px 12px hsl(var(--glow-primary) / 0.35)" }}
            >
              {initials}
            </div>
            <div className="min-w-0">
              <div className="truncate text-[13px] font-semibold text-foreground">{userName}</div>
              <div className="text-[11px] text-muted-foreground">Sessão ativa</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void logout();
              navigate("/login");
            }}
            className="flex items-center gap-2 text-[12px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <LogOut size={14} />
            Sair
          </button>
        </div>
      </aside>

      {/* Área principal — mesh + grid como login/landing */}
      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <div className="app-shell-bg" aria-hidden>
          <div className="app-shell-bg-mesh" />
          <div className="app-shell-bg-grid" />
        </div>

        <header className="relative z-10 flex h-16 flex-shrink-0 items-center justify-between border-b border-border/60 bg-background/50 px-6 backdrop-blur-md lg:px-8">
          <div>
            <h1 className="text-[15px] font-semibold tracking-tight text-foreground">{currentPage.title}</h1>
            <p className="text-[12px] text-muted-foreground">{currentPage.sub}</p>
          </div>
        </header>

        {isGestor && (
          <div className="relative z-10 border-b border-warning/40 bg-warning/10 px-6 py-2 text-center text-[12px] text-foreground lg:px-8">
            Modo leitura: o seu perfil pode consultar todas as áreas, mas não criar, editar ou excluir dados.
          </div>
        )}

        <main className="relative z-10 flex-1 overflow-y-auto p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AppLayout;
