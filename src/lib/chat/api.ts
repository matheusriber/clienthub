import { supabase } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";

export type ChatConversation = Database["public"]["Tables"]["chat_conversations"]["Row"];
export type ChatMessage = Database["public"]["Tables"]["chat_messages"]["Row"];
export type ChatTicket = Database["public"]["Tables"]["chat_tickets"]["Row"];
export type ChatTag = Database["public"]["Tables"]["chat_tags"]["Row"];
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

export async function resolveTicket(ticketId: string): Promise<void> {
  const { error } = await supabase.rpc("chat_resolve_ticket", { p_ticket_id: ticketId });
  if (error) throw error;
}

export async function reopenTicket(ticketId: string): Promise<void> {
  const { error } = await supabase.rpc("chat_reopen_ticket", { p_ticket_id: ticketId });
  if (error) throw error;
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
