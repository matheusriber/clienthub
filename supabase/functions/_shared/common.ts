import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export function adminClient(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
}

/** Valida o JWT do usuário e a permissão no workspace. Retorna o user id ou uma Response de erro. */
export async function requirePermission(
  request: Request,
  workspaceId: string,
  permission: string,
): Promise<{ userId: string } | Response> {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader) return json({ error: "Não autenticado." }, 401);

  const userClient = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    { global: { headers: { Authorization: authHeader } } },
  );

  // Valida o usuário e a permissão em paralelo (ambos usam o mesmo JWT)
  const [{ data, error }, { data: allowed, error: permError }] = await Promise.all([
    userClient.auth.getUser(),
    userClient.rpc("member_has_permission", {
      target_workspace_id: workspaceId,
      target_permission: permission,
    }),
  ]);
  if (error || !data.user) return json({ error: "Sessão inválida." }, 401);
  if (permError || !allowed) return json({ error: "Sem permissão." }, 403);

  return { userId: data.user.id };
}

export type EvolutionConfig = { apiUrl: string; apiKey: string; instance: string };

export async function loadEvolutionConfig(
  admin: SupabaseClient,
  workspaceId: string,
): Promise<(EvolutionConfig & { webhookToken: string }) | null> {
  const [{ data: conn }, { data: secret }] = await Promise.all([
    admin
      .from("whatsapp_connections")
      .select("api_url, instance_name")
      .eq("workspace_id", workspaceId)
      .maybeSingle(),
    admin
      .from("whatsapp_connection_secrets")
      .select("api_key, webhook_token")
      .eq("workspace_id", workspaceId)
      .maybeSingle(),
  ]);
  if (!conn || !secret) return null;
  return {
    apiUrl: conn.api_url,
    apiKey: secret.api_key,
    instance: conn.instance_name,
    webhookToken: secret.webhook_token,
  };
}

export async function evolutionFetch(
  cfg: EvolutionConfig,
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<{ ok: boolean; status: number; data: any }> {
  const response = await fetch(`${cfg.apiUrl}${path}`, {
    method: init.method ?? "GET",
    headers: { "Content-Type": "application/json", apikey: cfg.apiKey },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  let data: any = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return { ok: response.ok, status: response.status, data };
}

/** Evita SSRF básico: exige https e bloqueia hosts locais/privados. */
export function validateApiUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host === "[::1]"
  ) {
    return null;
  }
  return `${url.origin}${url.pathname.replace(/\/+$/, "")}`;
}

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

export function jidToPhone(jid: string): string {
  return digitsOnly(jid.split("@")[0] ?? "");
}

export type TicketRow = {
  id: string;
  assigned_to: string | null;
  first_response_at: string | null;
  status: string;
};

/** Retorna o chamado aberto da conversa; se não houver, abre um novo (protocolo sequencial). */
export async function ensureOpenTicket(
  admin: SupabaseClient,
  workspaceId: string,
  conversationId: string,
  openedAt: string,
  assignTo: string | null = null,
): Promise<TicketRow> {
  const columns = "id, assigned_to, first_response_at, status";

  const { data: open } = await admin
    .from("chat_tickets")
    .select(columns)
    .eq("conversation_id", conversationId)
    .in("status", ["open", "pending"])
    .maybeSingle();
  if (open) return open as TicketRow;

  const { data: created, error } = await admin
    .from("chat_tickets")
    .insert({
      workspace_id: workspaceId,
      conversation_id: conversationId,
      opened_at: openedAt,
      assigned_to: assignTo,
    })
    .select(columns)
    .single();

  if (error || !created) {
    // 23505: outro evento abriu o chamado ao mesmo tempo
    const { data: again } = await admin
      .from("chat_tickets")
      .select(columns)
      .eq("conversation_id", conversationId)
      .in("status", ["open", "pending"])
      .maybeSingle();
    if (again) return again as TicketRow;
    throw error ?? new Error("ticket insert failed");
  }

  await admin
    .from("chat_conversations")
    .update({ current_ticket_id: created.id })
    .eq("id", conversationId);

  return created as TicketRow;
}

/** Atendimento pendente que recebe/envia mensagem volta a ser "aberto" e sai do quadro. */
export async function resumeIfPending(admin: SupabaseClient, ticket: TicketRow): Promise<void> {
  if (ticket.status !== "pending") return;
  await admin
    .from("chat_tickets")
    .update({ status: "open", outcome: null, closed_at: null, resolved_at: null, resolved_by: null, board_column_id: null })
    .eq("id", ticket.id);
}

// ---------------------------------------------------------------------------
// Mídia (áudio, imagem, vídeo, documento)
// ---------------------------------------------------------------------------
const MIME_EXT: Record<string, string> = {
  "audio/ogg": "ogg",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/aac": "aac",
  "audio/webm": "webm",
  "audio/amr": "amr",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/3gpp": "3gp",
  "application/pdf": "pdf",
};

const MAX_MEDIA_BYTES = 15 * 1024 * 1024;

function cleanMime(mime: unknown): string {
  return typeof mime === "string" ? mime.split(";")[0].trim().toLowerCase() : "";
}

function decodeBase64(value: string): Uint8Array {
  const raw = value.includes(",") ? value.slice(value.indexOf(",") + 1) : value;
  const binary = atob(raw);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Pede à Evolution o arquivo (base64) de uma mensagem de mídia já recebida. */
export async function fetchEvolutionMedia(
  cfg: EvolutionConfig,
  externalId: string,
): Promise<{ base64: string; mime: string | null } | null> {
  const res = await evolutionFetch(cfg, `/chat/getBase64FromMediaMessage/${encodeURIComponent(cfg.instance)}`, {
    method: "POST",
    body: { message: { key: { id: externalId } }, convertToMp4: false },
  });
  const base64 = res.data?.base64 ?? res.data?.media;
  if (!res.ok || typeof base64 !== "string" || !base64) {
    console.error("getBase64FromMediaMessage failed", res.status, JSON.stringify(res.data)?.slice(0, 300));
    return null;
  }
  return { base64, mime: res.data?.mimetype ?? res.data?.mimeType ?? null };
}

/** Guarda a mídia no Storage e grava o caminho na mensagem. */
export async function storeMedia(
  admin: SupabaseClient,
  input: {
    workspaceId: string;
    conversationId: string;
    messageId: string;
    base64: string;
    mime: string | null;
  },
): Promise<{ path: string; mime: string } | null> {
  const mime = cleanMime(input.mime) || "application/octet-stream";
  const bytes = decodeBase64(input.base64);
  if (bytes.length === 0 || bytes.length > MAX_MEDIA_BYTES) return null;

  const path = `${input.workspaceId}/${input.conversationId}/${input.messageId}.${MIME_EXT[mime] ?? "bin"}`;
  const { error } = await admin.storage.from("chat-media").upload(path, bytes, { contentType: mime, upsert: true });
  if (error) {
    console.error("media upload failed", error);
    return null;
  }
  const { error: updateError } = await admin
    .from("chat_messages")
    .update({ media_path: path, media_mime: mime })
    .eq("id", input.messageId);
  if (updateError) {
    console.error("media path update failed", updateError);
    return null;
  }
  return { path, mime };
}
