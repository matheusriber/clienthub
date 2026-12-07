import { supabase } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";

export type ChatConversation = Database["public"]["Tables"]["chat_conversations"]["Row"];
export type ChatMessage = Database["public"]["Tables"]["chat_messages"]["Row"];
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
