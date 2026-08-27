import { useCallback, useMemo, useState } from "react";
import { useData } from "@/contexts/DataContext";
import { useWorkspacePermissions } from "@/hooks/useWorkspacePermissions";
import {
  PERMISSION_GROUPS,
  ROLE_PRESET_LABELS,
  detectCustomPreset,
  permissionsFromPreset,
  type Permission,
  type RolePreset,
} from "@/domain/permissions";
import { memberRoleLegacy } from "@/data/seedData";
import type { WorkspaceMember } from "@/data/seedData";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Trash2, UserPlus } from "lucide-react";

const INVITE_PRESETS: RolePreset[] = ["admin", "viewer", "comercial", "customer_success", "implantation"];

const WorkspaceUsers = () => {
  const {
    userDirectory,
    workspaceMembers,
    inviteWorkspaceMember,
    removeWorkspaceMember,
    updateWorkspaceMemberAccess,
    currentWorkspaceId,
    workspaces,
  } = useData();
  const { canManageUsers } = useWorkspacePermissions();

  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<RolePreset>("viewer");
  const [invitePermissions, setInvitePermissions] = useState<Permission[]>(() =>
    permissionsFromPreset("viewer")
  );
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const workspace = useMemo(
    () => (currentWorkspaceId != null ? workspaces.find((w) => w.id === currentWorkspaceId) : undefined),
    [workspaces, currentWorkspaceId]
  );

  const members = useMemo(() => {
    if (currentWorkspaceId == null) return [];
    return workspaceMembers.filter((m) => m.workspaceId === currentWorkspaceId);
  }, [workspaceMembers, currentWorkspaceId]);

  const rows = useMemo(() => {
    return members.map((member) => {
      const user = userDirectory.find((entry) => entry.id === member.userId);
      return { member, user };
    });
  }, [members, userDirectory]);

  const handlePresetChange = useCallback((preset: RolePreset) => {
    setInviteRole(preset);
    setInvitePermissions(permissionsFromPreset(preset));
  }, []);

  const toggleInvitePermission = useCallback((permission: Permission, checked: boolean) => {
    setInvitePermissions((current) => {
      const next = checked
        ? [...new Set([...current, permission])]
        : current.filter((entry) => entry !== permission);
      setInviteRole(detectCustomPreset(inviteRole, next));
      return next;
    });
  }, [inviteRole]);

  const addMember = useCallback(async () => {
    if (!canManageUsers || currentWorkspaceId == null || !workspace) return;
    setError(null);
    setSuccess(null);
    setLoading(true);
    const resolvedPreset = detectCustomPreset(inviteRole, invitePermissions);
    const res = await inviteWorkspaceMember(nome, email, resolvedPreset, invitePermissions);
    setLoading(false);
    if (!res.ok) {
      setError(res.error ?? "Não foi possível enviar o convite.");
      return;
    }
    setSuccess("Convite enviado. A pessoa receberá um e-mail para ativar a conta e definir a senha.");
    setNome("");
    setEmail("");
  }, [
    canManageUsers,
    currentWorkspaceId,
    workspace,
    nome,
    email,
    inviteRole,
    invitePermissions,
    inviteWorkspaceMember,
  ]);

  const removeMember = useCallback(
    async (member: WorkspaceMember) => {
      if (!canManageUsers || currentWorkspaceId == null || !workspace) return;
      if (member.rolePreset === "owner" || member.userId === workspace.ownerId) return;
      await removeWorkspaceMember(member.id);
    },
    [canManageUsers, currentWorkspaceId, workspace, removeWorkspaceMember]
  );

  const updateMemberPreset = useCallback(
    async (member: WorkspaceMember, preset: RolePreset) => {
      if (!canManageUsers || currentWorkspaceId == null || !workspace) return;
      if (member.rolePreset === "owner" || member.userId === workspace.ownerId) return;
      await updateWorkspaceMemberAccess(member.id, preset, permissionsFromPreset(preset));
    },
    [canManageUsers, currentWorkspaceId, workspace, updateWorkspaceMemberAccess]
  );

  if (!workspace) return null;

  if (!canManageUsers) {
    return (
      <div className="rounded-xl border border-border/80 bg-secondary/20 p-6 text-sm text-muted-foreground">
        Você não tem permissão para gerir utilizadores neste espaço.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <div className="text-base font-bold text-foreground">Utilizadores do espaço</div>
        <p className="mt-1 text-xs text-muted-foreground">
          Convites são enviados por e-mail. A pessoa define a própria senha ao ativar a conta.
        </p>
      </div>

      <div className="app-card-surface rounded-xl border border-border/60 p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-foreground">
          <UserPlus size={18} className="text-primary" />
          Convidar utilizador
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="wu-nome">Nome</Label>
            <Input
              id="wu-nome"
              value={nome}
              onChange={(event) => setNome(event.target.value)}
              placeholder="Nome completo"
              className="bg-secondary/40"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="wu-email">E-mail</Label>
            <Input
              id="wu-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="email@empresa.com"
              className="bg-secondary/40"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="wu-perfil">Perfil base</Label>
            <select
              id="wu-perfil"
              value={inviteRole}
              onChange={(event) => handlePresetChange(event.target.value as RolePreset)}
              className="flex h-10 w-full max-w-md rounded-md border border-input bg-secondary/50 px-3 py-2 text-sm"
            >
              {INVITE_PRESETS.map((preset) => (
                <option key={preset} value={preset}>
                  {ROLE_PRESET_LABELS[preset]}
                </option>
              ))}
              <option value="custom">Personalizado</option>
            </select>
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {PERMISSION_GROUPS.map((group) => (
            <div key={group.title} className="rounded-lg border border-border/60 p-3">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {group.title}
              </div>
              <div className="space-y-2">
                {group.permissions.map((permission) => (
                  <label key={permission} className="flex items-center gap-2 text-xs">
                    <Checkbox
                      checked={invitePermissions.includes(permission)}
                      onCheckedChange={(checked) =>
                        toggleInvitePermission(permission, checked === true)
                      }
                    />
                    <span>{permission}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>

        {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
        {success && <p className="mt-3 text-sm text-primary">{success}</p>}
        <Button type="button" className="mt-4" disabled={loading} onClick={() => void addMember()}>
          {loading ? "Enviando convite…" : "Enviar convite"}
        </Button>
      </div>

      <div className="app-card-surface overflow-hidden rounded-xl border border-border/60">
        <div className="border-b border-border/60 px-4 py-3 text-sm font-semibold text-foreground">Membros atuais</div>
        <div className="divide-y divide-border/60">
          {rows.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">Nenhum membro.</div>
          ) : (
            rows.map(({ member, user }) => {
              const isOwnerRow = member.rolePreset === "owner" || member.userId === workspace.ownerId;
              const legacyRole = memberRoleLegacy(member);
              return (
                <div key={member.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-foreground">
                      {user?.nome ?? `Utilizador`}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">{user?.email ?? "—"}</div>
                    <div className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground">
                      {member.status === "pending" ? "Convite pendente" : "Ativo"} · {legacyRole}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isOwnerRow ? (
                      <span className="rounded-md bg-primary/15 px-2.5 py-1 text-[11px] font-semibold text-primary">
                        {ROLE_PRESET_LABELS.owner}
                      </span>
                    ) : (
                      <>
                        <select
                          value={member.rolePreset === "custom" ? "admin" : member.rolePreset}
                          onChange={(event) =>
                            void updateMemberPreset(member, event.target.value as RolePreset)
                          }
                          className="h-9 rounded-md border border-input bg-secondary/50 px-2 text-xs font-medium"
                        >
                          {INVITE_PRESETS.map((preset) => (
                            <option key={preset} value={preset}>
                              {ROLE_PRESET_LABELS[preset]}
                            </option>
                          ))}
                        </select>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-9 w-9 text-muted-foreground hover:text-destructive"
                          onClick={() => void removeMember(member)}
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
