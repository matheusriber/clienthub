// Envia mensagem de texto pelo WhatsApp (Evolution API) e registra no histórico.
import {
  adminClient,
  corsHeaders,
  digitsOnly,
  ensureOpenTicket,
  evolutionFetch,
  jidToPhone,
  json,
  loadEvolutionConfig,
  requirePermission,
  resumeIfPending,
} from "../_shared/common.ts";

type Body = {
  workspaceId: string;
  text: string;
  conversationId?: string;
  /** Para iniciar uma conversa nova */
  phone?: string;
  contactName?: string;
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = (await request.json()) as Body;
    const text = body.text?.trim();
    if (!body.workspaceId || !text) return json({ error: "Dados inválidos." }, 400);
    if (text.length > 4000) return json({ error: "Mensagem muito longa." }, 400);

    const auth = await requirePermission(request, body.workspaceId, "chat.send");
    if (auth instanceof Response) return auth;

    const admin = adminClient();
    const [cfg, profileRes] = await Promise.all([
      loadEvolutionConfig(admin, body.workspaceId),
      admin.from("profiles").select("full_name, email").eq("id", auth.userId).maybeSingle(),
    ]);
    if (!cfg) return json({ error: "WhatsApp não configurado para este workspace." }, 409);
    if (profileRes.error) console.error("profile lookup failed", profileRes.error);

    // Identifica quem está atendendo: "*Matheus:* texto" (primeiro nome em negrito no WhatsApp)
    let fullName = profileRes.data?.full_name?.trim() || profileRes.data?.email?.split("@")[0] || "";
    if (!fullName) {
      // Plano B: dados da conta de login
      const { data: authUser } = await admin.auth.admin.getUserById(auth.userId);
      const meta = authUser?.user?.user_metadata ?? {};
      fullName = String(meta.full_name ?? meta.name ?? "").trim() || authUser?.user?.email?.split("@")[0] || "";
    }
    const agentName = fullName.split(/\s+/)[0] ?? "";
    const outgoingText = agentName ? `*${agentName}:* ${text}` : text;

    let conversation: { id: string; remote_jid: string } | null = null;

    if (body.conversationId) {
      const { data } = await admin
        .from("chat_conversations")
        .select("id, remote_jid")
        .eq("id", body.conversationId)
        .eq("workspace_id", body.workspaceId)
        .maybeSingle();
      conversation = data;
    } else if (body.phone) {
      let phone = digitsOnly(body.phone);
      if (phone.length < 10) return json({ error: "Telefone inválido." }, 400);
      if (phone.length <= 11) phone = `55${phone}`; // assume Brasil quando sem DDI
      const jid = `${phone}@s.whatsapp.net`;
      const { data } = await admin
        .from("chat_conversations")
        .upsert(
          {
            workspace_id: body.workspaceId,
            remote_jid: jid,
            contact_phone: phone,
            contact_name: body.contactName?.trim() || phone,
          },
          { onConflict: "workspace_id,remote_jid", ignoreDuplicates: false },
        )
        .select("id, remote_jid")
        .single();
      conversation = data;
    }

    if (!conversation) return json({ error: "Conversa não encontrada." }, 404);

    const sent = await evolutionFetch(cfg, `/message/sendText/${encodeURIComponent(cfg.instance)}`, {
      method: "POST",
      body: { number: conversation.remote_jid.endsWith("@g.us") ? conversation.remote_jid : jidToPhone(conversation.remote_jid) || conversation.remote_jid, text: outgoingText },
    });

    if (!sent.ok) {
      console.error("sendText failed", sent.status, sent.data);
      return json({ error: "A Evolution API recusou o envio. Verifique se o WhatsApp está conectado." }, 502);
    }

    const externalId: string | null = sent.data?.key?.id ?? null;
    const now = new Date().toISOString();

    // Quem responde assume o chamado; se a conversa estava resolvida, abre um novo
    const ticket = await ensureOpenTicket(admin, body.workspaceId, conversation.id, now, auth.userId);
    await resumeIfPending(admin, ticket);

    // Grava tudo em paralelo para responder mais rápido
    const [, messageRes] = await Promise.all([
      admin
        .from("chat_tickets")
        .update({
          assigned_to: ticket.assigned_to ?? auth.userId,
          first_response_at: ticket.first_response_at ?? now,
        })
        .eq("id", ticket.id),
      admin
        .from("chat_messages")
        .insert({
          workspace_id: body.workspaceId,
          conversation_id: conversation.id,
          ticket_id: ticket.id,
          external_id: externalId,
          direction: "out",
          body: text,
          status: "sent",
          sent_by: auth.userId,
          created_at: now,
        })
        .select("id")
        .maybeSingle(),
      admin
        .from("chat_conversations")
        .update({ last_message_at: now, last_message_preview: text.slice(0, 140) })
        .eq("id", conversation.id),
    ]);
    const message = messageRes.data;

    // O webhook pode ter registrado a mensagem antes (23505): não é erro.
    if (messageRes.error && messageRes.error.code !== "23505") throw messageRes.error;

    return json({ ok: true, conversationId: conversation.id, messageId: message?.id ?? null });
  } catch (error) {
    console.error("evolution-send error", error);
    return json({ error: "Falha ao enviar mensagem." }, 500);
  }
});
