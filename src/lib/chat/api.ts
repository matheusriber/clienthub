import { supabase } from "@/lib/supabase/client";
import type { Database, TicketOutcome } from "@/lib/supabase/database.types";

export type ChatConversation = Database["public"]["Tables"]["chat_conversations"]["Row"];
export type ChatMessage = Database["public"]["Tables"]["chat_messages"]["Row"];
export type ChatTicket = Database["public"]["Tables"]["chat_tickets"]["Row"];
export type BoardColumn = Database["public"]["Tables"]["chat_board_columns"]["Row"];
export type { TicketOutcome };
export type ChatTag = Database["public"]["Tables"]["chat_tags"]["Row"];
export type ChatTicketEvent = Database["public"]["Tables"]["chat_ticket_events"]["Row"];
export type ChatTicketTag = Database["public"]["Tables"]["chat_ticket_tags"]["Row"];
export type WhatsAppConnection = Database["public"]["Tables"]["whatsapp_connections"]["Row"];

async function invokeFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    // Edge Functions devolvem { error } no corpo mesmo com status != 2xx
    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === "function") {
      const payload = await context.json().catch(() => null);
      if (payload?.error) throw new Error(payload.error);
    }
    throw new Error(error.message);
  }
  if (data?.error) throw new Error(data.error);
  return data as T;
}

export async function fetchConversations(workspaceId: string): Promise<ChatConversation[]> {
  const { data, error } = await supabase
    .from("chat_conversations")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("last_message_at", { ascending: false })
    .limit(500);
  if (error) throw error;
  return data ?? [];
}

export async function fetchMessages(conversationId: string): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from("chat_messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .limit(500);
  if (error) throw error;
  return data ?? [];
}

export async function markConversationRead(conversationId: string): Promise<void> {
  const { error } = await supabase
    .from("chat_conversations")
    .update({ unread_count: 0 })
    .eq("id", conversationId);
  if (error) throw error;
}

export async function fetchConnection(workspaceId: string): Promise<WhatsAppConnection | null> {
  const { data, error } = await supabase
    .from("whatsapp_connections")
    .select("*")
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export function sendMessage(input: {
  workspaceId: string;
  text: string;
  conversationId?: string;
  phone?: string;
  contactName?: string;
}) {
  return invokeFunction<{ ok: true; conversationId: string }>("evolution-send", input);
}

/** Baixa (se preciso) e devolve a URL assinada da mídia de uma mensagem. */
export function loadMessageMedia(input: { workspaceId: string; messageId: string }) {
  return invokeFunction<{ ok: true; url: string; mime: string | null }>("evolution-media", input);
}

type ManageResult = {
  ok: true;
  status?: "connected" | "connecting" | "disconnected";
  qrCode?: string | null;
  pairingCode?: string | null;
};

export function manageConnection(input: {
  workspaceId: string;
  action: "save" | "connect" | "status" | "disconnect";
  apiUrl?: string;
  apiKey?: string;
  instanceName?: string;
}) {
  return invokeFunction<ManageResult>("evolution-manage", input);
}

/** Chamados abertos + resolvidos nos últimos 30 dias. */
export async function fetchTickets(workspaceId: string): Promise<ChatTicket[]> {
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
  const { data, error } = await supabase
    .from("chat_tickets")
    .select("*")
    .eq("workspace_id", workspaceId)
    .or(`status.eq.open,resolved_at.gte.${since}`)
    .order("opened_at", { ascending: false })
    .limit(2000);
  if (error) throw error;
  return data ?? [];
}

export async function fetchConversationTickets(conversationId: string): Promise<ChatTicket[]> {
  const { data, error } = await supabase
    .from("chat_tickets")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("opened_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function fetchTags(workspaceId: string): Promise<ChatTag[]> {
  const { data, error } = await supabase
    .from("chat_tags")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("name", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function fetchTicketTags(workspaceId: string): Promise<ChatTicketTag[]> {
  const { data, error } = await supabase
    .from("chat_ticket_tags")
    .select("*")
    .eq("workspace_id", workspaceId)
    .limit(5000);
  if (error) throw error;
  return data ?? [];
}

export type TeamMember = { id: string; name: string };

export async function fetchTeamMembers(workspaceId: string): Promise<TeamMember[]> {
  const { data: members, error } = await supabase
    .from("workspace_members")
    .select("user_id")
    .eq("workspace_id", workspaceId)
    .eq("status", "active");
  if (error) throw error;
  const ids = (members ?? []).map((row) => row.user_id);
  if (ids.length === 0) return [];
  const { data: profiles, error: profileError } = await supabase
    .from("profiles")
    .select("id, full_name, email")
    .in("id", ids);
  if (profileError) throw profileError;
  return (profiles ?? []).map((profile) => ({
    id: profile.id,
    name: profile.full_name || profile.email,
  }));
}

export async function assignTicket(ticketId: string, userId: string | null): Promise<void> {
  const { error } = await supabase.rpc("chat_assign_ticket", { p_ticket_id: ticketId, p_user_id: userId });
  if (error) throw error;
}

export async function closeTicket(ticketId: string, outcome: TicketOutcome, note: string): Promise<void> {
  const { error } = await supabase.rpc("chat_close_ticket", {
    p_ticket_id: ticketId,
    p_outcome: outcome,
    p_note: note.trim() || null,
  });
  if (error) throw friendlyRpcError(error);
}

function friendlyRpcError(error: { message: string }): Error {
  if (error.message.includes("note required")) return new Error("Descreva o motivo para Pendente ou Cancelado.");
  if (error.message.includes("already has an active ticket")) {
    return new Error("Esta conversa já tem outro atendimento em andamento.");
  }
  if (error.message.includes("forbidden")) return new Error("Você não tem permissão para esta ação.");
  return new Error(error.message);
}

export async function reopenTicket(ticketId: string): Promise<void> {
  const { error } = await supabase.rpc("chat_reopen_ticket", { p_ticket_id: ticketId });
  if (error) throw friendlyRpcError(error);
}

export async function fetchBoardColumns(workspaceId: string): Promise<BoardColumn[]> {
  const { error: ensureError } = await supabase.rpc("chat_ensure_board", { p_workspace_id: workspaceId });
  if (ensureError) throw ensureError;
  const { data, error } = await supabase
    .from("chat_board_columns")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("position", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

/** Cards do quadro: atendimentos encerrados nos últimos 30 dias + todos os pendentes. */
export async function fetchBoardTickets(workspaceId: string): Promise<ChatTicket[]> {
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
  const { data, error } = await supabase
    .from("chat_tickets")
    .select("*")
    .eq("workspace_id", workspaceId)
    .not("closed_at", "is", null)
    .or(`status.eq.pending,closed_at.gte.${since}`)
    .order("closed_at", { ascending: false })
    .limit(1000);
  if (error) throw error;
  return data ?? [];
}

export async function moveCard(ticketId: string, columnId: string): Promise<void> {
  const { error } = await supabase.rpc("chat_move_card", { p_ticket_id: ticketId, p_column_id: columnId });
  if (error) throw friendlyRpcError(error);
}

export async function saveBoardColumn(
  workspaceId: string,
  column: { id?: string; name: string; color: string; position: number; outcome: TicketOutcome | null },
): Promise<void> {
  if (column.id) {
    const { error } = await supabase
      .from("chat_board_columns")
      .update({ name: column.name.trim(), color: column.color, position: column.position, outcome: column.outcome })
      .eq("id", column.id);
    if (error) throw error;
    return;
  }
  const { error } = await supabase.from("chat_board_columns").insert({
    workspace_id: workspaceId,
    name: column.name.trim(),
    color: column.color,
    position: column.position,
    outcome: column.outcome,
  });
  if (error) throw error;
}

export async function deleteBoardColumn(columnId: string): Promise<void> {
  const { error } = await supabase.from("chat_board_columns").delete().eq("id", columnId);
  if (error) throw error;
}

export type TicketMetrics = {
  opened: number;
  completed: number;
  cancelled: number;
  open_now: number;
  pending_now: number;
  carried_in: number;
  avg_first_response_seconds: number | null;
  avg_resolution_seconds: number | null;
  median_resolution_seconds: number | null;
  by_day: Array<{ day: string; opened: number; completed: number }>;
  by_assignee: Array<{
    user_id: string | null;
    name: string;
    opened: number;
    completed: number;
    pending: number;
    cancelled: number;
    avg_first_response_seconds: number | null;
    avg_resolution_seconds: number | null;
  }>;
  by_tag: Array<{ tag_id: string; name: string; color: string; count: number }>;
};

export async function fetchMetrics(workspaceId: string, from: Date, to: Date): Promise<TicketMetrics> {
  const { data, error } = await supabase.rpc("chat_ticket_metrics", {
    p_workspace_id: workspaceId,
    p_from: from.toISOString(),
    p_to: to.toISOString(),
  });
  if (error) throw error;
  return data as unknown as TicketMetrics;
}

export async function createTag(workspaceId: string, name: string, color: string): Promise<ChatTag> {
  const { data, error } = await supabase
    .from("chat_tags")
    .insert({ workspace_id: workspaceId, name: name.trim(), color })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

export async function addTicketTag(workspaceId: string, ticketId: string, tagId: string): Promise<void> {
  const { error } = await supabase
    .from("chat_ticket_tags")
    .insert({ workspace_id: workspaceId, ticket_id: ticketId, tag_id: tagId });
  if (error && error.code !== "23505") throw error;
}

export async function removeTicketTag(ticketId: string, tagId: string): Promise<void> {
  const { error } = await supabase
    .from("chat_ticket_tags")
    .delete()
    .eq("ticket_id", ticketId)
    .eq("tag_id", tagId);
  if (error) throw error;
}

/** Dígitos do telefone sem DDI 55, para casar com o cadastro de clientes. */
export function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  return digits.length > 11 && digits.startsWith("55") ? digits.slice(2) : digits;
}

export function samePhone(a: string, b: string): boolean {
  const x = normalizePhone(a);
  const y = normalizePhone(b);
  if (!x || !y) return false;
  // Compara os 8 últimos dígitos: tolera 9º dígito e formatação
  return x.slice(-8) === y.slice(-8) && x.slice(0, 2) === y.slice(0, 2);
}

// ---------------------------------------------------------------------------
// Histórico (lastro): chamados antigos, conversa de cada chamado e registro de eventos
// ---------------------------------------------------------------------------
export type HistoryTicket = ChatTicket & { contact_name: string; contact_phone: string };

export async function fetchTicketHistory(workspaceId: string, from: Date | null): Promise<HistoryTicket[]> {
  let query = supabase
    .from("chat_tickets")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("opened_at", { ascending: false })
    .limit(1000);
  if (from) query = query.gte("opened_at", from.toISOString());
  const { data: tickets, error } = await query;
  if (error) throw error;
  const rows = tickets ?? [];
  if (rows.length === 0) return [];

  const conversationIds = [...new Set(rows.map((ticket) => ticket.conversation_id))];
  const contacts = new Map<string, { contact_name: string; contact_phone: string }>();
  for (let i = 0; i < conversationIds.length; i += 200) {
    const { data, error: convError } = await supabase
      .from("chat_conversations")
      .select("id, contact_name, contact_phone")
      .in("id", conversationIds.slice(i, i + 200));
    if (convError) throw convError;
    for (const row of data ?? []) contacts.set(row.id, { contact_name: row.contact_name, contact_phone: row.contact_phone });
  }
  return rows.map((ticket) => ({
    ...ticket,
    contact_name: contacts.get(ticket.conversation_id)?.contact_name ?? "",
    contact_phone: contacts.get(ticket.conversation_id)?.contact_phone ?? "",
  }));
}

export async function fetchTicketMessages(ticketId: string): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from("chat_messages")
    .select("*")
    .eq("ticket_id", ticketId)
    .order("created_at", { ascending: true })
    .limit(5000);
  if (error) throw error;
  return data ?? [];
}

export async function fetchTicketEvents(ticketId: string): Promise<ChatTicketEvent[]> {
  const { data, error } = await supabase
    .from("chat_ticket_events")
    .select("*")
    .eq("ticket_id", ticketId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}
