import {
  createContext,
  useContext,
  useState,
  useMemo,
  useCallback,
  useEffect,
  useRef,
  type ReactNode,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { Client, Ticket, NpsResponse, ImplantationCard } from "@/data/seedData";
import {
  seedClients,
  seedTickets,
  seedNps,
  seedImplantationCards,
  seedUsers,
  seedWorkspaces,
  seedWorkspaceMembers,
  emptyWorkspaceSlice,
  nextId,
  normalizeClient,
  newTemperatureHistoryId,
  workspacesForUser,
  type User,
  type Workspace,
  type WorkspaceMember,
  type WorkspaceRole,
  type LicenseType,
  type WorkspaceDataSlice,
} from "@/data/seedData";
import {
  isCustomerTemperature,
  type CustomerTemperature,
} from "@/domain/customerTemperature";
import {
  updateCustomerTemperature,
  type TemperatureUpdateStatus,
} from "@/domain/updateCustomerTemperature";
import { isValidBrazilCoordinate } from "@/lib/brazilLocations";
import {
  validateCustomerAddress,
  type CustomerLocation,
} from "@/domain/customerLocation";

function normalizeWorkspaceMembers(raw: WorkspaceMember[]): WorkspaceMember[] {
  return raw.map((m) => ({
    ...m,
    role: ((m.role as string) === "member" ? "gestor" : m.role) as WorkspaceRole,
  }));
}

import {
  safeParseJson,
  isValidEmail,
  sanitizeText,
  parsePositiveInt,
  verifyUserPassword,
  withHashedPassword,
  persistSession,
  clearSession,
  verifySessionToken,
  checkLoginRateLimit,
  recordLoginFailure,
  resetLoginAttempts,
  stripUserSecrets,
  userForStorage,
} from "@/lib/security";

function loadJson<T>(key: string, fallback: T): T {
  return safeParseJson(localStorage.getItem(key), fallback);
}

function isWorkspaceMember(
  members: WorkspaceMember[],
  userId: number,
  workspaceId: number
): boolean {
  return members.some((m) => m.workspaceId === workspaceId && m.userId === userId);
}

const LS_USERS = "ch-users";
const LS_WS = "ch-workspaces";
const LS_MEMBERS = "ch-workspace-members";
const LS_DATA = "ch-workspace-data";

const initialWorkspaceData: Record<number, WorkspaceDataSlice> = {
  1: { clients: seedClients, tickets: seedTickets, nps: seedNps, implantationCards: seedImplantationCards },
};

function loadWorkspaceData(): Record<number, WorkspaceDataSlice> {
  const stored = loadJson<Record<number, WorkspaceDataSlice>>(LS_DATA, initialWorkspaceData);
  return Object.fromEntries(
    Object.entries(stored).map(([workspaceId, rawSlice]) => {
      const slice = { ...emptyWorkspaceSlice(), ...(rawSlice ?? {}) };
      return [
        Number(workspaceId),
        {
          ...slice,
          clients: (slice.clients ?? []).map((client) => normalizeClient(client)),
          tickets: slice.tickets ?? [],
          nps: slice.nps ?? [],
          implantationCards: slice.implantationCards ?? [],
        },
      ];
    })
  );
}

interface DataContextType {
  /** Utilizadores visíveis (sem credenciais) */
  userDirectory: Array<{ id: number; nome: string; email: string }>;
  workspaces: Workspace[];
  workspaceMembers: WorkspaceMember[];
  currentWorkspaceId: number | null;
  currentUser: User | null;
  isAuthenticated: boolean;
  userName: string;
  login: (email: string, password: string) => Promise<"ok" | "bad" | "no-workspace" | "rate-limited">;
  logout: () => void;
  register: (nome: string, email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  createWorkspace: (name: string, license: LicenseType) => void;
  /** Atualiza o nome da empresa / espaço atual (detentor ou admin) */
  updateWorkspaceName: (name: string) => void;
  /** Seleciona workspace apenas se o utilizador for membro */
  selectWorkspace: (workspaceId: number) => boolean;
  inviteWorkspaceMember: (
    nome: string,
    email: string,
    password: string,
    role: "admin" | "gestor"
  ) => Promise<{ ok: boolean; error?: string }>;
  removeWorkspaceMember: (userId: number) => boolean;
  setWorkspaceMemberRole: (userId: number, role: "admin" | "gestor") => boolean;
  clients: Client[];
  setClients: Dispatch<SetStateAction<Client[]>>;
  updateClientTemperature: (
    clientId: number,
    temperature: CustomerTemperature,
    note?: string
  ) => TemperatureUpdateStatus;
  updateClientAddress: (
    clientId: number,
    location: CustomerLocation
  ) => "ok" | "forbidden" | "not-found" | "invalid";
  tickets: Ticket[];
  setTickets: Dispatch<SetStateAction<Ticket[]>>;
  nps: NpsResponse[];
  setNps: Dispatch<SetStateAction<NpsResponse[]>>;
  implantationCards: ImplantationCard[];
  setImplantationCards: Dispatch<SetStateAction<ImplantationCard[]>>;
  /** Papel no workspace atual */
  currentWorkspaceRole: WorkspaceRole | null;
  /** Pode criar/editar/apagar dados (owner ou admin) */
  canMutateWorkspace: boolean;
}

const DataContext = createContext<DataContextType | null>(null);

export const DataProvider = ({ children }: { children: ReactNode }) => {
  const [users, setUsers] = useState<User[]>(() => loadJson(LS_USERS, seedUsers));
  const [workspaces, setWorkspaces] = useState<Workspace[]>(() => loadJson(LS_WS, seedWorkspaces));
  const [workspaceMembers, setWorkspaceMembers] = useState<WorkspaceMember[]>(() =>
    normalizeWorkspaceMembers(loadJson(LS_MEMBERS, seedWorkspaceMembers))
  );
  const [workspaceData, setWorkspaceData] = useState<Record<number, WorkspaceDataSlice>>(() =>
    loadWorkspaceData()
  );
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentWorkspaceId, setCurrentWorkspaceId] = useState<number | null>(null);

  useEffect(() => {
    localStorage.setItem(LS_USERS, JSON.stringify(users.map(userForStorage)));
  }, [users]);
  useEffect(() => {
    localStorage.setItem(LS_WS, JSON.stringify(workspaces));
  }, [workspaces]);
  useEffect(() => {
    localStorage.setItem(LS_MEMBERS, JSON.stringify(workspaceMembers));
  }, [workspaceMembers]);
  useEffect(() => {
    localStorage.setItem(LS_DATA, JSON.stringify(workspaceData));
  }, [workspaceData]);

  const sessionBootstrapped = useRef(false);
  const passwordsMigrated = useRef(false);

  /** Migra senhas em texto puro para hash PBKDF2 (uma vez). */
  useEffect(() => {
    if (passwordsMigrated.current) return;
    let cancelled = false;
    (async () => {
      const pending = users.filter((u) => u.senha && !u.senhaHash);
      if (!pending.length) {
        passwordsMigrated.current = true;
        return;
      }
      const next = await Promise.all(
        users.map(async (u) =>
          u.senha && !u.senhaHash ? (await withHashedPassword(u, u.senha)) as User : userForStorage(u)
        )
      );
      if (!cancelled) {
        setUsers(next);
        passwordsMigrated.current = true;
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- migração única na montagem
  }, []);

  useEffect(() => {
    if (sessionBootstrapped.current) return;
    let cancelled = false;
    (async () => {
      const token = sessionStorage.getItem("ch-session");
      const legacyAuth = sessionStorage.getItem("ch-auth");
      let userId: number | null = null;

      if (token) {
        userId = await verifySessionToken(token);
      } else if (legacyAuth === "1") {
        userId = parsePositiveInt(sessionStorage.getItem("ch-user-id"));
      }

      if (userId == null) {
        if (legacyAuth === "1") clearSession();
        sessionBootstrapped.current = true;
        return;
      }

      const u = users.find((x) => x.id === userId);
      if (!u) {
        clearSession();
        sessionBootstrapped.current = true;
        return;
      }

      if (cancelled) return;
      setCurrentUser(u);

      const wid = parsePositiveInt(sessionStorage.getItem("ch-workspace-id"));
      const allowedWid =
        wid != null && isWorkspaceMember(workspaceMembers, u.id, wid) ? wid : null;
      if (allowedWid != null) setCurrentWorkspaceId(allowedWid);
      else sessionStorage.removeItem("ch-workspace-id");

      await persistSession(u.id, allowedWid, u.nome);
      sessionBootstrapped.current = true;
    })();
    return () => {
      cancelled = true;
    };
  }, [users, workspaceMembers]);

  const slice = useMemo(() => {
    if (currentWorkspaceId == null || currentUser == null) return null;
    if (!isWorkspaceMember(workspaceMembers, currentUser.id, currentWorkspaceId)) return null;
    return workspaceData[currentWorkspaceId] ?? null;
  }, [workspaceData, currentWorkspaceId, currentUser, workspaceMembers]);

  const clients = useMemo(() => {
    const raw = slice?.clients ?? [];
    return raw.map((c) => normalizeClient(c as Client));
  }, [slice]);
  const tickets = slice?.tickets ?? [];
  const nps = slice?.nps ?? [];
  const implantationCards = slice?.implantationCards ?? [];

  const currentWorkspaceRole = useMemo((): WorkspaceRole | null => {
    if (!currentUser || currentWorkspaceId == null) return null;
    const m = workspaceMembers.find(
      (x) => x.workspaceId === currentWorkspaceId && x.userId === currentUser.id
    );
    return m?.role ?? null;
  }, [currentUser, currentWorkspaceId, workspaceMembers]);

  const canMutateWorkspace = currentWorkspaceRole === "owner" || currentWorkspaceRole === "admin";

  const updateSlice = useCallback(
    (updater: (prev: WorkspaceDataSlice) => WorkspaceDataSlice) => {
      if (currentWorkspaceId == null) return;
      if (!canMutateWorkspace) return;
      setWorkspaceData((prev) => {
        const raw = prev[currentWorkspaceId];
        const merged = { ...emptyWorkspaceSlice(), ...(raw ?? {}) };
        const cur: WorkspaceDataSlice = {
          ...merged,
          implantationCards: merged.implantationCards ?? [],
          tickets: (merged.tickets ?? []).map((t) => ({
            ...t,
            checklist: t.checklist ?? [],
            order: typeof t.order === "number" ? t.order : 0,
          })),
        };
        return {
          ...prev,
          [currentWorkspaceId]: updater(cur),
        };
      });
    },
    [currentWorkspaceId, canMutateWorkspace]
  );

  const setClients: Dispatch<SetStateAction<Client[]>> = useCallback(
    (action) => {
      updateSlice((s) => ({
        ...s,
        clients: typeof action === "function" ? action(s.clients) : action,
      }));
    },
    [updateSlice]
  );

  const updateClientTemperature = useCallback(
    (
      clientId: number,
      temperature: CustomerTemperature,
      note = ""
    ): TemperatureUpdateStatus => {
      if (!canMutateWorkspace || !currentUser) return "forbidden";
      if (!Number.isInteger(clientId) || !isCustomerTemperature(temperature)) return "invalid";
      if (!clients.some((client) => client.id === clientId)) return "not-found";

      const changedAt = new Date().toISOString();
      const sanitizedNote = sanitizeText(note, 500);
      const historyId = newTemperatureHistoryId();
      setClients((latestClients) => {
        const result = updateCustomerTemperature({
          clients: latestClients.map((client) => normalizeClient(client)),
          clientId,
          temperature,
          note: sanitizedNote,
          actor: { id: currentUser.id, name: currentUser.nome },
          canMutate: true,
          changedAt,
          historyId,
        });
        return result.clients;
      });
      return "ok";
    },
    [canMutateWorkspace, currentUser, clients, setClients]
  );

  const updateClientAddress = useCallback(
    (
      clientId: number,
      location: CustomerLocation
    ): "ok" | "forbidden" | "not-found" | "invalid" => {
      if (!canMutateWorkspace || !currentUser) return "forbidden";
      if (!Number.isInteger(clientId)) return "invalid";
      if (!clients.some((client) => client.id === clientId)) return "not-found";
      if (validateCustomerAddress(location.address).length > 0) return "invalid";

      const { latitude, longitude } = location.geolocation;
      const hasCoordinates = latitude != null || longitude != null;
      if (hasCoordinates && !isValidBrazilCoordinate(latitude, longitude)) return "invalid";

      const updatedAt = new Date().toISOString();
      setClients((latestClients) =>
        latestClients.map((client) =>
          client.id === clientId
            ? normalizeClient({
                ...client,
                cidade: location.address.city.trim(),
                estado: location.address.stateCode.trim().toUpperCase(),
                latitude,
                longitude,
                localizacao: location,
                localizacaoAtualizadaEm: updatedAt,
              })
            : client
        )
      );
      return "ok";
    },
    [canMutateWorkspace, currentUser, clients, setClients]
  );

  const setTickets: Dispatch<SetStateAction<Ticket[]>> = useCallback(
    (action) => {
      updateSlice((s) => ({
        ...s,
        tickets: typeof action === "function" ? action(s.tickets) : action,
      }));
    },
    [updateSlice]
  );

  const setNps: Dispatch<SetStateAction<NpsResponse[]>> = useCallback(
    (action) => {
      updateSlice((s) => ({
        ...s,
        nps: typeof action === "function" ? action(s.nps) : action,
      }));
    },
    [updateSlice]
  );

  const setImplantationCards: Dispatch<SetStateAction<ImplantationCard[]>> = useCallback(
    (action) => {
      updateSlice((s) => ({
        ...s,
        implantationCards: typeof action === "function" ? action(s.implantationCards) : action,
      }));
    },
    [updateSlice]
  );

  const login = useCallback(
    async (email: string, password: string): Promise<"ok" | "bad" | "no-workspace" | "rate-limited"> => {
      if (!checkLoginRateLimit()) return "rate-limited";

      const em = email.trim().toLowerCase();
      const u = users.find((x) => x.email.toLowerCase() === em);
      if (!u || !(await verifyUserPassword(u, password))) {
        recordLoginFailure();
        return "bad";
      }

      resetLoginAttempts();

      let sessionUser: User = u;
      if (u.senha && !u.senhaHash) {
        const hashed = (await withHashedPassword(u, password)) as User;
        setUsers((prev) => prev.map((x) => (x.id === u.id ? hashed : x)));
        sessionUser = hashed;
      }

      setCurrentUser(sessionUser);
      const ws = workspacesForUser(workspaces, workspaceMembers, sessionUser.id);
      const wid = ws.length ? ws[0].id : null;
      setCurrentWorkspaceId(wid);
      await persistSession(sessionUser.id, wid, sessionUser.nome);
      return ws.length === 0 ? "no-workspace" : "ok";
    },
    [users, workspaces, workspaceMembers]
  );

  const logout = useCallback(() => {
    setCurrentUser(null);
    setCurrentWorkspaceId(null);
    clearSession();
  }, []);

  const register = useCallback(
    async (nome: string, email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      const name = sanitizeText(nome, 120);
      const em = email.trim().toLowerCase();
      if (name.length < 2) return { ok: false, error: "Indique um nome válido." };
      if (!isValidEmail(em)) return { ok: false, error: "Indique um e-mail válido." };
      if (users.some((x) => x.email.toLowerCase() === em)) {
        return { ok: false, error: "Este e-mail já está cadastrado." };
      }
      if (password.length < 8) return { ok: false, error: "A senha deve ter pelo menos 8 caracteres." };

      const id = nextId(users);
      const hashed = (await withHashedPassword({ id, nome: name, email: em } as User, password)) as User;
      setUsers((prev) => [...prev, hashed]);
      setCurrentUser(hashed);
      setCurrentWorkspaceId(null);
      await persistSession(hashed.id, null, hashed.nome);
      return { ok: true };
    },
    [users]
  );

  const createWorkspace = useCallback(
    (name: string, license: LicenseType) => {
      if (!currentUser) return;
      const today = new Date().toISOString().slice(0, 10);
      setWorkspaces((prev) => {
        const wsId = nextId(prev);
        const ws: Workspace = {
          id: wsId,
          name: name.trim(),
          ownerId: currentUser.id,
          license,
          createdAt: today,
        };
        setWorkspaceMembers((pm) => [...pm, { workspaceId: wsId, userId: currentUser.id, role: "owner" }]);
        setWorkspaceData((wd) => ({ ...wd, [wsId]: emptyWorkspaceSlice() }));
        setCurrentWorkspaceId(wsId);
        void persistSession(currentUser.id, wsId, currentUser.nome);
        return [...prev, ws];
      });
    },
    [currentUser]
  );

  const updateWorkspaceName = useCallback(
    (name: string) => {
      if (currentWorkspaceId == null) return;
      if (!canMutateWorkspace) return;
      const t = name.trim();
      if (t.length < 2) return;
      setWorkspaces((prev) =>
        prev.map((w) => (w.id === currentWorkspaceId ? { ...w, name: t } : w))
      );
    },
    [currentWorkspaceId, canMutateWorkspace]
  );

  const selectWorkspace = useCallback(
    (workspaceId: number): boolean => {
      if (!currentUser) return false;
      if (!isWorkspaceMember(workspaceMembers, currentUser.id, workspaceId)) return false;
      setCurrentWorkspaceId(workspaceId);
      void persistSession(currentUser.id, workspaceId, currentUser.nome);
      return true;
    },
    [currentUser, workspaceMembers]
  );

  const canManageUsersForCurrentWorkspace = useMemo(() => {
    if (!currentUser || currentWorkspaceId == null) return false;
    const ws = workspaces.find((w) => w.id === currentWorkspaceId);
    return ws?.ownerId === currentUser.id;
  }, [currentUser, currentWorkspaceId, workspaces]);

  const inviteWorkspaceMember = useCallback(
    async (
      nome: string,
      email: string,
      password: string,
      role: "admin" | "gestor"
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!canManageUsersForCurrentWorkspace || currentWorkspaceId == null) {
        return { ok: false, error: "Sem permissão para gerir utilizadores." };
      }

      const name = sanitizeText(nome, 120);
      const em = email.trim().toLowerCase();
      if (!name) return { ok: false, error: "Indique o nome." };
      if (!isValidEmail(em)) return { ok: false, error: "Indique um e-mail válido." };

      const existing = users.find((u) => u.email.toLowerCase() === em);
      if (existing) {
        if (workspaceMembers.some((m) => m.workspaceId === currentWorkspaceId && m.userId === existing.id)) {
          return { ok: false, error: "Este utilizador já pertence a este espaço." };
        }
        setWorkspaceMembers((prev) => [...prev, { workspaceId: currentWorkspaceId, userId: existing.id, role }]);
        return { ok: true };
      }

      if (password.length < 8) {
        return { ok: false, error: "Para um novo utilizador, a senha deve ter pelo menos 8 caracteres." };
      }

      const id = nextId(users);
      const hashed = (await withHashedPassword({ id, nome: name, email: em } as User, password)) as User;
      setUsers((prev) => [...prev, hashed]);
      setWorkspaceMembers((prev) => [...prev, { workspaceId: currentWorkspaceId, userId: id, role }]);
      return { ok: true };
    },
    [canManageUsersForCurrentWorkspace, currentWorkspaceId, users, workspaceMembers]
  );

  const removeWorkspaceMember = useCallback(
    (userId: number): boolean => {
      if (!canManageUsersForCurrentWorkspace || currentWorkspaceId == null) return false;
      const ws = workspaces.find((w) => w.id === currentWorkspaceId);
      if (!ws || userId === ws.ownerId) return false;
      const member = workspaceMembers.find(
        (m) => m.workspaceId === currentWorkspaceId && m.userId === userId
      );
      if (!member || member.role === "owner") return false;
      setWorkspaceMembers((prev) =>
        prev.filter((x) => !(x.workspaceId === currentWorkspaceId && x.userId === userId))
      );
      return true;
    },
    [canManageUsersForCurrentWorkspace, currentWorkspaceId, workspaces, workspaceMembers]
  );

  const setWorkspaceMemberRole = useCallback(
    (userId: number, role: "admin" | "gestor"): boolean => {
      if (!canManageUsersForCurrentWorkspace || currentWorkspaceId == null) return false;
      const ws = workspaces.find((w) => w.id === currentWorkspaceId);
      if (!ws || userId === ws.ownerId) return false;
      const member = workspaceMembers.find(
        (m) => m.workspaceId === currentWorkspaceId && m.userId === userId
      );
      if (!member || member.role === "owner") return false;
      setWorkspaceMembers((prev) =>
        prev.map((x) =>
          x.workspaceId === currentWorkspaceId && x.userId === userId ? { ...x, role } : x
        )
      );
      return true;
    },
    [canManageUsersForCurrentWorkspace, currentWorkspaceId, workspaces, workspaceMembers]
  );

  const userDirectory = useMemo(
    () => users.map((u) => stripUserSecrets(u)),
    [users]
  );

  const isAuthenticated = currentUser !== null;
  const userName = currentUser?.nome ?? "CS Manager";

  const value: DataContextType = {
    userDirectory,
    workspaces,
    workspaceMembers,
    currentWorkspaceId,
    currentUser,
    isAuthenticated,
    userName,
    login,
    logout,
    register,
    createWorkspace,
    updateWorkspaceName,
    selectWorkspace,
    inviteWorkspaceMember,
    removeWorkspaceMember,
    setWorkspaceMemberRole,
    clients,
    setClients,
    updateClientTemperature,
    updateClientAddress,
    tickets,
    setTickets,
    nps,
    setNps,
    implantationCards,
    setImplantationCards,
    currentWorkspaceRole,
    canMutateWorkspace,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
};

export const useData = () => {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData must be used within DataProvider");
  return ctx;
};
