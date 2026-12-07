export const PERMISSIONS = [
  "dashboard.view",
  "clients.view",
  "clients.create",
  "clients.edit",
  "clients.delete",
  "clients.import",
  "map.view",
  "reports.view",
  "reports.export",
  "nps.view",
  "nps.edit",
  "tickets.view",
  "tickets.edit",
  "implantation.view",
  "implantation.edit",
  "radar.view",
  "radar.edit",
  "chat.view",
  "chat.send",
  "chat.manage",
  "users.view",
  "users.create",
  "users.edit",
  "users.remove",
  "workspace.manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export type RolePreset =
  | "owner"
  | "admin"
  | "comercial"
  | "customer_success"
  | "implantation"
  | "viewer"
  | "custom";

export type MemberStatus = "active" | "pending" | "disabled";

export const PERMISSION_LABELS: Record<Permission, string> = {
  "dashboard.view": "Dashboard — visualizar",
  "clients.view": "Clientes — visualizar",
  "clients.create": "Clientes — criar",
  "clients.edit": "Clientes — editar",
  "clients.delete": "Clientes — excluir",
  "clients.import": "Clientes — importar",
  "map.view": "Mapa — visualizar",
  "reports.view": "Relatórios — visualizar",
  "reports.export": "Relatórios — exportar",
  "nps.view": "NPS — visualizar",
  "nps.edit": "NPS — editar",
  "tickets.view": "Solicitações — visualizar",
  "tickets.edit": "Solicitações — editar",
  "implantation.view": "Implantação — visualizar",
  "implantation.edit": "Implantação — editar",
  "radar.view": "Radar — visualizar",
  "radar.edit": "Radar — editar",
  "chat.view": "Conversas — visualizar",
  "chat.send": "Conversas — enviar mensagens",
  "chat.manage": "Conversas — conectar WhatsApp",
  "users.view": "Usuários — visualizar",
  "users.create": "Usuários — convidar",
  "users.edit": "Usuários — editar",
  "users.remove": "Usuários — remover",
  "workspace.manage": "Licença — gerenciar",
};

export const PERMISSION_GROUPS: Array<{ title: string; permissions: Permission[] }> = [
  {
    title: "Dashboard",
    permissions: ["dashboard.view"],
  },
  {
    title: "Clientes",
    permissions: [
      "clients.view",
      "clients.create",
      "clients.edit",
      "clients.delete",
      "clients.import",
    ],
  },
  {
    title: "Mapa",
    permissions: ["map.view"],
  },
  {
    title: "Relatórios",
    permissions: ["reports.view", "reports.export"],
  },
  {
    title: "NPS",
    permissions: ["nps.view", "nps.edit"],
  },
  {
    title: "Solicitações",
    permissions: ["tickets.view", "tickets.edit"],
  },
  {
    title: "Implantação",
    permissions: ["implantation.view", "implantation.edit"],
  },
  {
    title: "Radar",
    permissions: ["radar.view", "radar.edit"],
  },
  {
    title: "Conversas",
    permissions: ["chat.view", "chat.send", "chat.manage"],
  },
  {
    title: "Usuários",
    permissions: ["users.view", "users.create", "users.edit", "users.remove"],
  },
  {
    title: "Licença",
    permissions: ["workspace.manage"],
  },
];

const ALL = new Set<Permission>(PERMISSIONS);

export const ROLE_PRESET_PERMISSIONS: Record<
  Exclude<RolePreset, "custom">,
  ReadonlySet<Permission>
> = {
  owner: ALL,
  admin: ALL,
  comercial: new Set([
    "dashboard.view",
    "clients.view",
    "clients.create",
    "clients.edit",
    "clients.import",
    "map.view",
    "reports.view",
    "radar.view",
    "radar.edit",
    "chat.view",
    "chat.send",
  ]),
  customer_success: new Set([
    "dashboard.view",
    "clients.view",
    "clients.edit",
    "map.view",
    "reports.view",
    "nps.view",
    "nps.edit",
    "tickets.view",
    "tickets.edit",
    "implantation.view",
    "radar.view",
    "radar.edit",
    "chat.view",
    "chat.send",
  ]),
  implantation: new Set([
    "dashboard.view",
    "clients.view",
    "implantation.view",
    "implantation.edit",
    "tickets.view",
    "tickets.edit",
    "radar.view",
    "chat.view",
    "chat.send",
  ]),
  viewer: new Set([
    "dashboard.view",
    "clients.view",
    "map.view",
    "reports.view",
    "nps.view",
    "tickets.view",
    "implantation.view",
    "radar.view",
  ]),
};

export const ROLE_PRESET_LABELS: Record<RolePreset, string> = {
  owner: "Owner",
  admin: "Administrador",
  comercial: "Comercial",
  customer_success: "Customer Success",
  implantation: "Implantação",
  viewer: "Visualização",
  custom: "Perfil personalizado",
};

export function permissionsFromPreset(preset: RolePreset): Permission[] {
  if (preset === "custom") return [];
  return [...ROLE_PRESET_PERMISSIONS[preset]];
}

export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value);
}

export function hasPermission(
  granted: ReadonlySet<Permission> | Permission[] | null | undefined,
  permission: Permission
): boolean {
  if (!granted) return false;
  if (granted instanceof Set) return granted.has(permission);
  return granted.includes(permission);
}

export function hasAnyPermission(
  granted: ReadonlySet<Permission> | Permission[] | null | undefined,
  permissions: Permission[]
): boolean {
  return permissions.some((permission) => hasPermission(granted, permission));
}

export function canMutateClients(granted: ReadonlySet<Permission> | Permission[]): boolean {
  return hasAnyPermission(granted, [
    "clients.create",
    "clients.edit",
    "clients.delete",
    "clients.import",
  ]);
}

export function detectCustomPreset(
  preset: RolePreset,
  selected: Permission[]
): RolePreset {
  if (preset === "custom") return "custom";
  const expected = permissionsFromPreset(preset);
  const selectedSet = new Set(selected);
  const sameLength = expected.length === selected.length;
  const sameValues = expected.every((permission) => selectedSet.has(permission));
  return sameLength && sameValues ? preset : "custom";
}
