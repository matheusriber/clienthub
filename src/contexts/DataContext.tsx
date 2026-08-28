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
import type { Session } from "@supabase/supabase-js";
import type { Client, Ticket, NpsResponse, ImplantationCard } from "@/data/seedData";
import {
  emptyWorkspaceSlice,
  nextId,
  normalizeClient,
  newTemperatureHistoryId,
  workspacesForUser,
  type User,
  type Workspace,
  type WorkspaceMember,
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
import {
  canMutateClients,
  hasPermission,
  permissionsFromPreset,
  type Permission,
  type RolePreset,
} from "@/domain/permissions";
import { appBaseUrl, supabase } from "@/lib/supabase/client";
import {
  activatePendingMemberships,
  fetchMembershipBundle,
  fetchWorkspaceProfiles,
  profileToUser,
  readStoredWorkspaceId,
  replaceMemberPermissions,
  storeWorkspaceId,
  upsertWorkspaceMember,
} from "@/lib/supabase/memberships";
import { loadWorkspaceSlice, persistWorkspaceSlice } from "@/lib/supabase/workspaceData";
import { isValidEmail, sanitizeText } from "@/lib/security";
import {
  GENERIC_RESET_MESSAGE,
  MIN_PASSWORD_LENGTH,
  passwordResetRedirectTo,
} from "@/lib/auth/passwordRecovery";
import {
  resolvePostAuthDestination,
  type PostAuthDestination,
} from "@/lib/auth/postAuthRouting";
import type { AuthChangeEvent } from "@supabase/supabase-js";

function authDebug(message: string, details?: Record<string, string | number | boolean | null | undefined>) {
  if (!import.meta.env.DEV) return;
  if (details) {
    console.debug(`[auth] ${message}`, details);
    return;
  }
  console.debug(`[auth] ${message}`);
}

function isWorkspaceMember(
  members: WorkspaceMember[],
  userId: string,
  workspaceId: string
): boolean {
  return members.some(
    (m) =>
      m.workspaceId === workspaceId &&
      m.userId === userId &&
      (m.status === "active" || m.status === "pending")
  );
}

interface DataContextType {
  authReady: boolean;
  /** Sessão temporária de recovery — não é login normal. */
  isPasswordRecovery: boolean;
  recoverySessionReady: boolean;
  userDirectory: Array<{ id: string; nome: string; email: string }>;
  workspaces: Workspace[];
  workspaceMembers: WorkspaceMember[];
  currentWorkspaceId: string | null;
  currentUser: User | null;
  currentPermissions: ReadonlySet<Permission>;
  /** Login normal concluído (não inclui sessão de PASSWORD_RECOVERY). */
  isAuthenticated: boolean;
  /** Destino pós-auth derivado das memberships ativas. */
  postAuthDestination: PostAuthDestination;
  /** Usuário autenticado sem nenhuma licença ativa. */
  needsFirstWorkspace: boolean;
  activeMembershipCount: number;
  userName: string;
  login: (email: string, password: string) => Promise<"ok" | "bad" | "rate-limited">;
  logout: () => Promise<void>;
  register: (nome: string, email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
  updatePassword: (password: string) => Promise<{ ok: boolean; error?: string }>;
  clearPasswordRecovery: () => void;
  createWorkspace: (name: string, license: LicenseType) => Promise<{ ok: boolean; error?: string }>;
  updateWorkspaceName: (name: string) => Promise<void>;
  selectWorkspace: (workspaceId: string) => boolean;
  inviteWorkspaceMember: (
    nome: string,
    email: string,
    rolePreset: RolePreset,
    permissions?: Permission[]
  ) => Promise<{ ok: boolean; error?: string }>;
  removeWorkspaceMember: (memberId: string) => Promise<boolean>;
  updateWorkspaceMemberAccess: (
    memberId: string,
    rolePreset: RolePreset,
    permissions: Permission[]
  ) => Promise<boolean>;
  can: (permission: Permission) => boolean;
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
  canMutateWorkspace: boolean;
  reloadWorkspaceData: () => Promise<void>;
}

const DataContext = createContext<DataContextType | null>(null);

export const DataProvider = ({ children }: { children: ReactNode }) => {
  const [authReady, setAuthReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [recoverySessionReady, setRecoverySessionReady] = useState(false);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [workspaceMembers, setWorkspaceMembers] = useState<WorkspaceMember[]>([]);
  const [userDirectory, setUserDirectory] = useState<Array<{ id: string; nome: string; email: string }>>([]);
  const [currentWorkspaceId, setCurrentWorkspaceId] = useState<string | null>(() => readStoredWorkspaceId());
  const [workspaceData, setWorkspaceData] = useState<Record<string, WorkspaceDataSlice>>({});
  const [dataLoading, setDataLoading] = useState(false);

  const persistTimer = useRef<number | null>(null);
  const skipPersist = useRef(true);
  const passwordRecoveryRef = useRef(false);
  const lastBootstrappedUserIdRef = useRef<string | null>(null);
  const bootstrapSeqRef = useRef(0);
  const bootstrapUserRef = useRef<
    (nextSession: Session | null, event?: AuthChangeEvent) => Promise<void>
  >(async () => undefined);

  const refreshMemberships = useCallback(async (userId: string) => {
    authDebug("refreshMemberships", { userId });
    await activatePendingMemberships(userId);
    const bundle = await fetchMembershipBundle(userId);
    setWorkspaces(bundle.workspaces);
    setWorkspaceMembers(bundle.workspaceMembers);

    const memberUserIds = [...new Set(bundle.workspaceMembers.map((member) => member.userId))];
    const profiles = await fetchWorkspaceProfiles(memberUserIds);
    setUserDirectory(profiles);

    return bundle;
  }, []);

  const applySessionUser = useCallback((nextSession: Session) => {
    const authUser = nextSession.user;
    setCurrentUser({
      id: authUser.id,
      nome: String(authUser.user_metadata?.full_name ?? authUser.email?.split("@")[0] ?? "Utilizador"),
      email: authUser.email ?? "",
    });
  }, []);

  const loadUserProfile = useCallback(async (authUserId: string, fallbackSession: Session): Promise<User> => {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, email")
      .eq("id", authUserId)
      .maybeSingle();

    if (profileError) throw profileError;

    return profile
      ? profileToUser(profile)
      : {
          id: authUserId,
          nome: String(
            fallbackSession.user.user_metadata?.full_name ??
              fallbackSession.user.email?.split("@")[0] ??
              "Utilizador"
          ),
          email: fallbackSession.user.email ?? "",
        };
  }, []);

  const applyMembershipRouting = useCallback(
    (
      userId: string,
      bundle: { workspaces: Workspace[]; workspaceMembers: WorkspaceMember[] }
    ) => {
      const activeWorkspaces = workspacesForUser(bundle.workspaces, bundle.workspaceMembers, userId);

      if (activeWorkspaces.length === 0) {
        setCurrentWorkspaceId(null);
        storeWorkspaceId(null);
        return { activeCount: 0, workspaceId: null as string | null };
      }

      const storedId = readStoredWorkspaceId();
      const preferred =
        storedId && activeWorkspaces.some((workspace) => workspace.id === storedId)
          ? storedId
          : activeWorkspaces.length === 1
            ? activeWorkspaces[0]?.id ?? null
            : null;

      const workspaceId =
        preferred ??
        (activeWorkspaces.length === 1 ? activeWorkspaces[0]?.id ?? null : null);

      setCurrentWorkspaceId(workspaceId);
      storeWorkspaceId(workspaceId);

      return { activeCount: activeWorkspaces.length, workspaceId };
    },
    []
  );

  const bootstrapUser = useCallback(
    async (nextSession: Session | null, event?: AuthChangeEvent) => {
      const seq = ++bootstrapSeqRef.current;
      authDebug("bootstrapUser:start", {
        event: event ?? "manual",
        userId: nextSession?.user?.id ?? null,
        seq,
      });

      if (event === "PASSWORD_RECOVERY") {
        passwordRecoveryRef.current = true;
        setIsPasswordRecovery(true);
        setRecoverySessionReady(Boolean(nextSession));
        setSession(nextSession);
        if (nextSession) applySessionUser(nextSession);
        lastBootstrappedUserIdRef.current = nextSession?.user?.id ?? null;
        setAuthReady(true);
        authDebug("bootstrapUser:done", { event, mode: "password-recovery", seq });
        return;
      }

      // Refresh de token não precisa recarregar memberships.
      if (
        event === "TOKEN_REFRESHED" &&
        nextSession?.user?.id &&
        nextSession.user.id === lastBootstrappedUserIdRef.current
      ) {
        setSession(nextSession);
        authDebug("bootstrapUser:done", { event, mode: "token-refresh-skip", seq });
        return;
      }

      setSession(nextSession);

      if (!nextSession?.user) {
        passwordRecoveryRef.current = false;
        setIsPasswordRecovery(false);
        setRecoverySessionReady(false);
        setCurrentUser(null);
        setWorkspaces([]);
        setWorkspaceMembers([]);
        setUserDirectory([]);
        setWorkspaceData({});
        setCurrentWorkspaceId(null);
        storeWorkspaceId(null);
        lastBootstrappedUserIdRef.current = null;
        setAuthReady(true);
        authDebug("bootstrapUser:done", { event: event ?? "manual", mode: "signed-out", seq });
        return;
      }

      // Durante recovery, não tratar como login normal / não carregar app.
      if (passwordRecoveryRef.current) {
        applySessionUser(nextSession);
        setIsPasswordRecovery(true);
        setRecoverySessionReady(true);
        lastBootstrappedUserIdRef.current = nextSession.user.id;
        setAuthReady(true);
        authDebug("bootstrapUser:done", { event: event ?? "manual", mode: "recovery-session", seq });
        return;
      }

      try {
        const authUser = nextSession.user;
        const user = await loadUserProfile(authUser.id, nextSession);
        if (seq !== bootstrapSeqRef.current) {
          authDebug("bootstrapUser:stale", { seq, current: bootstrapSeqRef.current });
          return;
        }
        setCurrentUser(user);

        const bundle = await refreshMemberships(authUser.id);
        if (seq !== bootstrapSeqRef.current) {
          authDebug("bootstrapUser:stale", { seq, current: bootstrapSeqRef.current });
          return;
        }
        applyMembershipRouting(authUser.id, bundle);
        lastBootstrappedUserIdRef.current = authUser.id;
        setAuthReady(true);
        authDebug("bootstrapUser:done", {
          event: event ?? "manual",
          mode: "full",
          memberships: bundle.workspaceMembers.length,
          seq,
        });
      } catch (error) {
        console.error("Falha no bootstrap de sessão:", error);
        if (seq === bootstrapSeqRef.current) {
          setAuthReady(true);
        }
      }
    },
    [refreshMemberships, applySessionUser, loadUserProfile, applyMembershipRouting]
  );

  bootstrapUserRef.current = bootstrapUser;

  useEffect(() => {
    let cancelled = false;

    // Fonte única: onAuthStateChange (inclui INITIAL_SESSION e SIGNED_IN).
    // setTimeout evita deadlock do GoTrue ao usar o client dentro do callback.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      authDebug("onAuthStateChange", {
        event,
        userId: nextSession?.user?.id ?? null,
      });

      window.setTimeout(() => {
        if (cancelled) return;

        if (
          event === "INITIAL_SESSION" ||
          event === "SIGNED_IN" ||
          event === "SIGNED_OUT" ||
          event === "PASSWORD_RECOVERY" ||
          event === "TOKEN_REFRESHED" ||
          event === "USER_UPDATED"
        ) {
          // Só bloqueia a UI no primeiro SIGNED_IN deste user — SIGNED_IN
          // duplicado não pode desmontar o <Navigate> do Login no meio do redirect.
          if (
            event === "SIGNED_IN" &&
            nextSession?.user?.id !== lastBootstrappedUserIdRef.current
          ) {
            setAuthReady(false);
          }
          void bootstrapUserRef.current(nextSession, event);
        }
      }, 0);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!currentWorkspaceId || !currentUser || isPasswordRecovery) return;

    let cancelled = false;
    setDataLoading(true);
    skipPersist.current = true;

    (async () => {
      try {
        const slice = await loadWorkspaceSlice(currentWorkspaceId);
        if (cancelled) return;
        setWorkspaceData((prev) => ({ ...prev, [currentWorkspaceId]: slice }));
      } catch (error) {
        console.error("Falha ao carregar dados do workspace:", error);
        if (!cancelled) {
          setWorkspaceData((prev) => ({
            ...prev,
            [currentWorkspaceId]: emptyWorkspaceSlice(),
          }));
        }
      } finally {
        if (!cancelled) {
          skipPersist.current = false;
          setDataLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentWorkspaceId, currentUser?.id, isPasswordRecovery]);

  const slice = useMemo(() => {
    if (currentWorkspaceId == null || currentUser == null) return null;
    if (!isWorkspaceMember(workspaceMembers, currentUser.id, currentWorkspaceId)) return null;
    return workspaceData[currentWorkspaceId] ?? null;
  }, [workspaceData, currentWorkspaceId, currentUser, workspaceMembers]);

  const currentMember = useMemo(() => {
    if (!currentUser || currentWorkspaceId == null) return null;
    return (
      workspaceMembers.find(
        (member) => member.workspaceId === currentWorkspaceId && member.userId === currentUser.id
      ) ?? null
    );
  }, [currentUser, currentWorkspaceId, workspaceMembers]);

  const currentPermissions = useMemo(() => {
    return new Set(currentMember?.permissions ?? []);
  }, [currentMember]);

  const can = useCallback(
    (permission: Permission) => hasPermission(currentPermissions, permission),
    [currentPermissions]
  );

  const canMutateWorkspace = canMutateClients(currentPermissions);

  const clients = useMemo(() => {
    const raw = slice?.clients ?? [];
    return raw.map((client) => normalizeClient(client as Client));
  }, [slice]);

  const tickets = slice?.tickets ?? [];
  const nps = slice?.nps ?? [];
  const implantationCards = slice?.implantationCards ?? [];

  const schedulePersist = useCallback(
    (workspaceId: string, nextSlice: WorkspaceDataSlice) => {
      if (skipPersist.current || dataLoading) return;
      if (persistTimer.current) window.clearTimeout(persistTimer.current);
      persistTimer.current = window.setTimeout(() => {
        void persistWorkspaceSlice(workspaceId, nextSlice).catch((error) => {
          console.error("Falha ao persistir workspace:", error);
        });
      }, 400);
    },
    [dataLoading]
  );

  const updateSlice = useCallback(
    (updater: (prev: WorkspaceDataSlice) => WorkspaceDataSlice) => {
      if (currentWorkspaceId == null) return;
      setWorkspaceData((prev) => {
        const raw = prev[currentWorkspaceId];
        const merged = { ...emptyWorkspaceSlice(), ...(raw ?? {}) };
        const cur: WorkspaceDataSlice = {
          ...merged,
          implantationCards: merged.implantationCards ?? [],
          tickets: (merged.tickets ?? []).map((ticket) => ({
            ...ticket,
            checklist: ticket.checklist ?? [],
            order: typeof ticket.order === "number" ? ticket.order : 0,
          })),
        };
        const nextSlice = updater(cur);
        schedulePersist(currentWorkspaceId, nextSlice);
        return {
          ...prev,
          [currentWorkspaceId]: nextSlice,
        };
      });
    },
    [currentWorkspaceId, schedulePersist]
  );

  const setClients: Dispatch<SetStateAction<Client[]>> = useCallback(
    (action) => {
      if (!can("clients.edit") && !can("clients.create") && !can("clients.delete")) return;
      updateSlice((state) => ({
        ...state,
        clients: typeof action === "function" ? action(state.clients) : action,
      }));
    },
    [updateSlice, can]
  );

  const updateClientTemperature = useCallback(
    (
      clientId: number,
      temperature: CustomerTemperature,
      note = ""
    ): TemperatureUpdateStatus => {
      if (!can("radar.edit") || !currentUser) return "forbidden";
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
    [can, currentUser, clients, setClients]
  );

  const updateClientAddress = useCallback(
    (
      clientId: number,
      location: CustomerLocation
    ): "ok" | "forbidden" | "not-found" | "invalid" => {
      if (!can("clients.edit") || !currentUser) return "forbidden";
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
    [can, currentUser, clients, setClients]
  );

  const setTickets: Dispatch<SetStateAction<Ticket[]>> = useCallback(
    (action) => {
      if (!can("tickets.edit")) return;
      updateSlice((state) => ({
        ...state,
        tickets: typeof action === "function" ? action(state.tickets) : action,
      }));
    },
    [updateSlice, can]
  );

  const setNps: Dispatch<SetStateAction<NpsResponse[]>> = useCallback(
    (action) => {
      if (!can("nps.edit")) return;
      updateSlice((state) => ({
        ...state,
        nps: typeof action === "function" ? action(state.nps) : action,
      }));
    },
    [updateSlice, can]
  );

  const setImplantationCards: Dispatch<SetStateAction<ImplantationCard[]>> = useCallback(
    (action) => {
      if (!can("implantation.edit")) return;
      updateSlice((state) => ({
        ...state,
        implantationCards: typeof action === "function" ? action(state.implantationCards) : action,
      }));
    },
    [updateSlice, can]
  );

  const login = useCallback(async (email: string, password: string): Promise<"ok" | "bad" | "rate-limited"> => {
    const em = email.trim().toLowerCase();
    setAuthReady(false);
    authDebug("login:start");

    const { data, error } = await supabase.auth.signInWithPassword({ email: em, password });

    if (error) {
      setAuthReady(true);
      authDebug("login:error", { message: error.message });
      if (error.message.toLowerCase().includes("rate")) return "rate-limited";
      return "bad";
    }

    if (!data.user) {
      setAuthReady(true);
      authDebug("login:error", { message: "missing-user" });
      return "bad";
    }

    // Bootstrap + navegação pós-login ficam a cargo de onAuthStateChange(SIGNED_IN)
    // e do useEffect em Login.tsx (sem PostAuthRedirect nesta página).
    authDebug("login:ok-waiting-signed-in", { userId: data.user.id });
    return "ok";
  }, []);

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(null);
    setCurrentUser(null);
    setCurrentWorkspaceId(null);
    storeWorkspaceId(null);
  }, []);

  const register = useCallback(async (nome: string, email: string, password: string) => {
    const name = sanitizeText(nome, 120);
    const em = email.trim().toLowerCase();
    if (name.length < 2) return { ok: false, error: "Indique um nome válido." };
    if (!isValidEmail(em)) return { ok: false, error: "Indique um e-mail válido." };
    if (password.length < 8) return { ok: false, error: "A senha deve ter pelo menos 8 caracteres." };

    const { error } = await supabase.auth.signUp({
      email: em,
      password,
      options: {
        data: { full_name: name },
        emailRedirectTo: `${appBaseUrl()}/login`,
      },
    });

    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    const em = email.trim().toLowerCase();
    if (!isValidEmail(em)) {
      return {
        ok: true,
        message: GENERIC_RESET_MESSAGE,
      };
    }

    const { error } = await supabase.auth.resetPasswordForEmail(em, {
      redirectTo: passwordResetRedirectTo(),
    });

    // Não revelar se o e-mail existe; erros de rate limit ainda devem ser genéricos na UI.
    if (error && !/rate|limit/i.test(error.message)) {
      // Aceite do Supabase: continua mensagem genérica para não vazar existência de conta.
    }

    return {
      ok: true,
      message: GENERIC_RESET_MESSAGE,
    };
  }, []);

  const clearPasswordRecovery = useCallback(() => {
    passwordRecoveryRef.current = false;
    setIsPasswordRecovery(false);
    setRecoverySessionReady(false);
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    if (password.length < MIN_PASSWORD_LENGTH) {
      return { ok: false, error: `A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.` };
    }

    const { error } = await supabase.auth.updateUser({ password });
    if (error) return { ok: false, error: error.message };

    clearPasswordRecovery();
    await supabase.auth.signOut();
    return { ok: true };
  }, [clearPasswordRecovery]);

  const createWorkspace = useCallback(async (name: string, license: LicenseType) => {
    if (!session?.user) return { ok: false, error: "Sessão inválida." };

    const { data, error } = await supabase.rpc("create_workspace_with_owner", {
      workspace_name: name.trim(),
      workspace_license: license,
    });

    if (error) return { ok: false, error: error.message };

    const workspaceId = data as string;
    await refreshMemberships(session.user.id);
    setCurrentWorkspaceId(workspaceId);
    storeWorkspaceId(workspaceId);
    return { ok: true };
  }, [session?.user, refreshMemberships]);

  const updateWorkspaceName = useCallback(
    async (name: string) => {
      if (currentWorkspaceId == null || !can("workspace.manage")) return;
      const trimmed = name.trim();
      if (trimmed.length < 2) return;

      const { error } = await supabase
        .from("workspaces")
        .update({ name: trimmed })
        .eq("id", currentWorkspaceId);

      if (error) {
        console.error(error);
        return;
      }

      setWorkspaces((prev) =>
        prev.map((workspace) =>
          workspace.id === currentWorkspaceId ? { ...workspace, name: trimmed } : workspace
        )
      );
    },
    [currentWorkspaceId, can]
  );

  const selectWorkspace = useCallback(
    (workspaceId: string): boolean => {
      if (!currentUser) return false;
      if (!isWorkspaceMember(workspaceMembers, currentUser.id, workspaceId)) return false;
      setCurrentWorkspaceId(workspaceId);
      storeWorkspaceId(workspaceId);
      return true;
    },
    [currentUser, workspaceMembers]
  );

  const inviteWorkspaceMember = useCallback(
    async (
      nome: string,
      email: string,
      rolePreset: RolePreset,
      permissions?: Permission[]
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!currentWorkspaceId || !can("users.create") || !session?.user) {
        return { ok: false, error: "Sem permissão para convidar utilizadores." };
      }

      const name = sanitizeText(nome, 120);
      const em = email.trim().toLowerCase();
      if (!name) return { ok: false, error: "Indique o nome." };
      if (!isValidEmail(em)) return { ok: false, error: "Indique um e-mail válido." };

      const resolvedPermissions = permissions ?? permissionsFromPreset(rolePreset);

      const { data, error } = await supabase.functions.invoke("invite-member", {
        body: {
          workspaceId: currentWorkspaceId,
          email: em,
          fullName: name,
          rolePreset,
          permissions: resolvedPermissions,
        },
      });

      if (error) {
        const existingProfile = await supabase
          .from("profiles")
          .select("id")
          .eq("email", em)
          .maybeSingle();

        if (existingProfile.error || !existingProfile.data) {
          return {
            ok: false,
            error:
              "Não foi possível enviar o convite. Confirme se a Edge Function invite-member está publicada.",
          };
        }

        if (
          workspaceMembers.some(
            (member) =>
              member.workspaceId === currentWorkspaceId && member.userId === existingProfile.data!.id
          )
        ) {
          return { ok: false, error: "Este utilizador já pertence a este espaço." };
        }

        await upsertWorkspaceMember({
          workspaceId: currentWorkspaceId,
          userId: existingProfile.data.id,
          rolePreset,
          status: "pending",
          permissions: resolvedPermissions,
          invitedBy: session.user.id,
        });
      } else if (data && typeof data === "object" && "error" in data && data.error) {
        return { ok: false, error: String(data.error) };
      }

      await refreshMemberships(session.user.id);
      const memberIds = workspaceMembers.map((member) => member.userId);
      const profiles = await fetchWorkspaceProfiles(memberIds);
      setUserDirectory(profiles);
      return { ok: true };
    },
    [currentWorkspaceId, can, session?.user, workspaceMembers, refreshMemberships]
  );

  const removeWorkspaceMember = useCallback(
    async (memberId: string): Promise<boolean> => {
      if (!currentWorkspaceId || !can("users.remove") || !session?.user) return false;

      const member = workspaceMembers.find(
        (entry) => entry.id === memberId && entry.workspaceId === currentWorkspaceId
      );
      if (!member || member.rolePreset === "owner") return false;

      const workspace = workspaces.find((entry) => entry.id === currentWorkspaceId);
      if (workspace && member.userId === workspace.ownerId) return false;

      const { error } = await supabase.from("workspace_members").delete().eq("id", memberId);
      if (error) return false;

      await refreshMemberships(session.user.id);
      return true;
    },
    [currentWorkspaceId, can, session?.user, workspaceMembers, workspaces, refreshMemberships]
  );

  const updateWorkspaceMemberAccess = useCallback(
    async (memberId: string, rolePreset: RolePreset, permissions: Permission[]): Promise<boolean> => {
      if (!currentWorkspaceId || !can("users.edit") || !session?.user) return false;

      const member = workspaceMembers.find(
        (entry) => entry.id === memberId && entry.workspaceId === currentWorkspaceId
      );
      if (!member || member.rolePreset === "owner") return false;

      const { error } = await supabase
        .from("workspace_members")
        .update({ role_preset: rolePreset })
        .eq("id", memberId);

      if (error) return false;

      await replaceMemberPermissions(memberId, permissions);
      await refreshMemberships(session.user.id);
      return true;
    },
    [currentWorkspaceId, can, session?.user, workspaceMembers, refreshMemberships]
  );

  const reloadWorkspaceData = useCallback(async () => {
    if (!currentWorkspaceId) return;
    const slice = await loadWorkspaceSlice(currentWorkspaceId);
    skipPersist.current = true;
    setWorkspaceData((prev) => ({ ...prev, [currentWorkspaceId]: slice }));
    skipPersist.current = false;
  }, [currentWorkspaceId]);

  const isAuthenticated = session?.user != null && !isPasswordRecovery;

  const activeMembershipCount = useMemo(() => {
    if (!currentUser) return 0;
    return workspacesForUser(workspaces, workspaceMembers, currentUser.id).length;
  }, [currentUser, workspaces, workspaceMembers]);

  const postAuthDestination = useMemo(
    (): PostAuthDestination =>
      resolvePostAuthDestination({
        authReady,
        hasSession: session !== null,
        isPasswordRecovery,
        workspaces,
        workspaceMembers,
        userId: session?.user?.id ?? null,
        currentWorkspaceId,
      }),
    [
      authReady,
      session,
      isPasswordRecovery,
      workspaces,
      workspaceMembers,
      currentWorkspaceId,
    ]
  );

  const needsFirstWorkspace = postAuthDestination === "create-workspace";
  const userName = currentUser?.nome ?? "Utilizador";

  const value: DataContextType = {
    authReady,
    isPasswordRecovery,
    recoverySessionReady,
    userDirectory,
    workspaces,
    workspaceMembers,
    currentWorkspaceId,
    currentUser,
    currentPermissions,
    isAuthenticated,
    postAuthDestination,
    needsFirstWorkspace,
    activeMembershipCount,
    userName,
    login,
    logout,
    register,
    requestPasswordReset,
    updatePassword,
    clearPasswordRecovery,
    createWorkspace,
    updateWorkspaceName,
    selectWorkspace,
    inviteWorkspaceMember,
    removeWorkspaceMember,
    updateWorkspaceMemberAccess,
    can,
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
    canMutateWorkspace,
    reloadWorkspaceData,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
};

export const useData = () => {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useData must be used within DataProvider");
  return ctx;
};
