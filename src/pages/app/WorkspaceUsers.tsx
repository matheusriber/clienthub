import { useCallback, useMemo, useState } from "react";
import { useData } from "@/contexts/DataContext";
import { useWorkspacePermissions } from "@/hooks/useWorkspacePermissions";
import type { WorkspaceMember, WorkspaceRole } from "@/data/seedData";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Trash2, UserPlus } from "lucide-react";

const roleLabel: Record<WorkspaceRole, string> = {
  owner: "Detentor da licença",
  admin: "Administrador",
  gestor: "Gestor (só leitura)",
};

function memberRowLabel(role: WorkspaceRole): string {
  return roleLabel[role];
}

const WorkspaceUsers = () => {
  const {
    userDirectory,
    workspaceMembers,
    inviteWorkspaceMember,
    removeWorkspaceMember,
    setWorkspaceMemberRole,
    currentWorkspaceId,
    workspaces,
  } = useData();
  const { canManageUsers } = useWorkspacePermissions();

  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "gestor">("gestor");
  const [error, setError] = useState<string | null>(null);

  const workspace = useMemo(
    () => (currentWorkspaceId != null ? workspaces.find((w) => w.id === currentWorkspaceId) : undefined),
    [workspaces, currentWorkspaceId]
  );

  const members = useMemo(() => {
    if (currentWorkspaceId == null) return [];
    return workspaceMembers.filter((m) => m.workspaceId === currentWorkspaceId);
  }, [workspaceMembers, currentWorkspaceId]);

  const rows = useMemo(() => {
    return members.map((m) => {
      const u = userDirectory.find((x) => x.id === m.userId);
      return { member: m, user: u };
    });
  }, [members, userDirectory]);

  const addMember = useCallback(async () => {
    if (!canManageUsers || currentWorkspaceId == null || !workspace) return;
    setError(null);
    const res = await inviteWorkspaceMember(nome, email, senha, inviteRole);
    if (!res.ok) {
      setError(res.error ?? "Não foi possível adicionar o utilizador.");
      return;
    }
    setNome("");
    setEmail("");
    setSenha("");
  }, [canManageUsers, currentWorkspaceId, workspace, nome, email, senha, inviteRole, inviteWorkspaceMember]);

  const removeMember = useCallback(
    (m: WorkspaceMember) => {
      if (!canManageUsers || currentWorkspaceId == null || !workspace) return;
      if (m.role === "owner" || m.userId === workspace.ownerId) return;
      removeWorkspaceMember(m.userId);
    },
    [canManageUsers, currentWorkspaceId, workspace, removeWorkspaceMember]
  );

  const updateMemberRole = useCallback(
    (m: WorkspaceMember, role: "admin" | "gestor") => {
      if (!canManageUsers || currentWorkspaceId == null || !workspace) return;
      if (m.role === "owner" || m.userId === workspace.ownerId) return;
      setWorkspaceMemberRole(m.userId, role);
    },
    [canManageUsers, currentWorkspaceId, workspace, setWorkspaceMemberRole]
  );

  if (!workspace) return null;

  if (!canManageUsers) {
    return (
      <div className="rounded-xl border border-border/80 bg-secondary/20 p-6 text-sm text-muted-foreground">
        Apenas o detentor da licença deste espaço pode gerir utilizadores e perfis.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <div className="text-base font-bold text-foreground">Utilizadores do espaço</div>
        <p className="mt-1 text-xs text-muted-foreground">
          Convide equipa com perfil <span className="font-semibold text-foreground">Administrador</span> (pode alterar
          dados) ou <span className="font-semibold text-foreground">Gestor</span> (navega em todo o sistema em modo
          leitura). O detentor da
          licença mantém acesso total.
        </p>
      </div>

      <div className="app-card-surface rounded-xl border border-border/60 p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-foreground">
          <UserPlus size={18} className="text-primary" />
          Adicionar utilizador
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="wu-nome">Nome</Label>
            <Input
              id="wu-nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Nome completo"
              className="bg-secondary/40"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wu-email">E-mail</Label>
            <Input
              id="wu-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@empresa.com"
              className="bg-secondary/40"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="wu-senha">Senha (novos utilizadores)</Label>
            <Input
              id="wu-senha"
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="Mín. 8 caracteres se o e-mail for novo"
              className="bg-secondary/40"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="wu-perfil">Perfil no espaço</Label>
            <select
              id="wu-perfil"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as "admin" | "gestor")}
              className="flex h-10 w-full max-w-md rounded-md border border-input bg-secondary/50 px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="gestor">Gestor — visualização (sem editar ou excluir)</option>
              <option value="admin">Administrador — pode alterar dados como o detentor</option>
            </select>
          </div>
        </div>
        {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
        <Button type="button" className="mt-4" onClick={() => void addMember()}>
          Adicionar ao espaço
        </Button>
      </div>

      <div className="app-card-surface overflow-hidden rounded-xl border border-border/60">
        <div className="border-b border-border/60 px-4 py-3 text-sm font-semibold text-foreground">Membros atuais</div>
        <div className="divide-y divide-border/60">
          {rows.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">Nenhum membro.</div>
          ) : (
            rows.map(({ member: m, user: u }) => {
              const isOwnerRow = m.role === "owner" || m.userId === workspace.ownerId;
              return (
                <div key={`${m.workspaceId}-${m.userId}`} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-foreground">{u?.nome ?? `Utilizador #${m.userId}`}</div>
                    <div className="truncate text-xs text-muted-foreground">{u?.email ?? "—"}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isOwnerRow ? (
                      <span className="rounded-md bg-primary/15 px-2.5 py-1 text-[11px] font-semibold text-primary">
                        {memberRowLabel("owner")}
                      </span>
                    ) : (
                      <>
                        <select
                          value={m.role === "admin" ? "admin" : "gestor"}
                          onChange={(e) => updateMemberRole(m, e.target.value as "admin" | "gestor")}
                          className="h-9 rounded-md border border-input bg-secondary/50 px-2 text-xs font-medium"
                        >
                          <option value="gestor">Gestor</option>
                          <option value="admin">Administrador</option>
                        </select>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-9 w-9 text-muted-foreground hover:text-destructive"
                          onClick={() => removeMember(m)}
                          aria-label="Remover do espaço"
                        >
                          <Trash2 size={16} />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default WorkspaceUsers;
