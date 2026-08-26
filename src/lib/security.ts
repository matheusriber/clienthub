/**
 * Utilitários de segurança do ClientHub (app client-side).
 * Mitiga armazenamento inseguro, sessão forjável e entradas inválidas.
 */

const PBKDF2_ITERATIONS = 120_000;
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_JSON_BYTES = 5 * 1024 * 1024;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function getTextEncoder(): TextEncoder {
  return new TextEncoder();
}

export function isValidEmail(email: string): boolean {
  const e = email.trim().toLowerCase();
  return e.length >= 5 && e.length <= 254 && EMAIL_RE.test(e);
}

export function sanitizeText(input: string, maxLen: number): string {
  return input.trim().slice(0, maxLen);
}

export function parsePositiveInt(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0 || !Number.isInteger(n)) return null;
  return n;
}

export function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  if (raw.length > MAX_JSON_BYTES) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getSessionKey(): string {
  let key = sessionStorage.getItem("ch-session-key");
  if (!key) {
    key = crypto.randomUUID();
    sessionStorage.setItem("ch-session-key", key);
  }
  return key;
}

async function hmacSign(payload: string): Promise<string> {
  const enc = getTextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(getSessionKey()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return bytesToBase64(new Uint8Array(sig));
}

export async function hashPassword(password: string, saltB64?: string): Promise<{ hash: string; salt: string }> {
  const saltBytes = saltB64 ? base64ToBytes(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const salt = saltB64 ?? bytesToBase64(saltBytes);
  const enc = getTextEncoder();
  const keyMaterial = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: saltBytes as BufferSource, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    keyMaterial,
    256
  );
  return { hash: bytesToBase64(new Uint8Array(bits)), salt };
}

export async function verifyPassword(password: string, hash: string, salt: string): Promise<boolean> {
  const next = await hashPassword(password, salt);
  return next.hash === hash;
}

export type StoredUserCredentials = {
  senha?: string;
  senhaHash?: string;
  senhaSalt?: string;
};

export async function verifyUserPassword(user: StoredUserCredentials, password: string): Promise<boolean> {
  if (user.senhaHash && user.senhaSalt) {
    return verifyPassword(password, user.senhaHash, user.senhaSalt);
  }
  if (user.senha) return user.senha === password;
  return false;
}

export async function withHashedPassword<T extends StoredUserCredentials>(
  user: T,
  password: string
): Promise<Omit<T, "senha"> & { senhaHash: string; senhaSalt: string }> {
  const { hash, salt } = await hashPassword(password);
  const { senha: _removed, ...rest } = user;
  return { ...rest, senhaHash: hash, senhaSalt: salt };
}

export async function createSessionToken(userId: number): Promise<string> {
  const issuedAt = Date.now();
  const payload = `${userId}:${issuedAt}`;
  const sig = await hmacSign(payload);
  return btoa(JSON.stringify({ userId, issuedAt, sig }));
}

export async function verifySessionToken(token: string | null): Promise<number | null> {
  if (!token) return null;
  try {
    const parsed = JSON.parse(atob(token)) as { userId: number; issuedAt: number; sig: string };
    const userId = parsePositiveInt(parsed.userId);
    const issuedAt = parsed.issuedAt;
    if (userId == null || !Number.isFinite(issuedAt)) return null;
    if (Date.now() - issuedAt > SESSION_MAX_AGE_MS) return null;
    const expected = await hmacSign(`${userId}:${issuedAt}`);
    if (parsed.sig !== expected) return null;
    return userId;
  } catch {
    return null;
  }
}

export async function persistSession(userId: number, workspaceId: number | null, userName: string): Promise<void> {
  const token = await createSessionToken(userId);
  sessionStorage.setItem("ch-session", token);
  sessionStorage.setItem("ch-user", userName);
  sessionStorage.setItem("ch-user-id", String(userId));
  if (workspaceId != null) sessionStorage.setItem("ch-workspace-id", String(workspaceId));
  else sessionStorage.removeItem("ch-workspace-id");
  sessionStorage.removeItem("ch-auth");
}

export function clearSession(): void {
  sessionStorage.removeItem("ch-session");
  sessionStorage.removeItem("ch-auth");
  sessionStorage.removeItem("ch-user");
  sessionStorage.removeItem("ch-user-id");
  sessionStorage.removeItem("ch-workspace-id");
}

const LOGIN_WINDOW_MS = 60_000;
const LOGIN_MAX_ATTEMPTS = 8;
let loginAttempts: { count: number; windowStart: number } = { count: 0, windowStart: 0 };

export function checkLoginRateLimit(): boolean {
  const now = Date.now();
  if (now - loginAttempts.windowStart > LOGIN_WINDOW_MS) {
    loginAttempts = { count: 0, windowStart: now };
  }
  return loginAttempts.count < LOGIN_MAX_ATTEMPTS;
}

export function recordLoginFailure(): void {
  const now = Date.now();
  if (now - loginAttempts.windowStart > LOGIN_WINDOW_MS) {
    loginAttempts = { count: 1, windowStart: now };
    return;
  }
  loginAttempts.count += 1;
}

export function resetLoginAttempts(): void {
  loginAttempts = { count: 0, windowStart: Date.now() };
}

/** Remove credenciais antes de expor utilizadores na UI. */
export function stripUserSecrets<T extends StoredUserCredentials>(user: T): Omit<T, "senha" | "senhaHash" | "senhaSalt"> {
  const { senha: _s, senhaHash: _h, senhaSalt: _t, ...safe } = user;
  return safe;
}

/** Persistência: nunca gravar senha em texto puro. */
export function userForStorage<T extends StoredUserCredentials>(user: T): T {
  if (user.senhaHash && user.senhaSalt) {
    const { senha: _removed, ...rest } = user;
    return rest as T;
  }
  return user;
}
