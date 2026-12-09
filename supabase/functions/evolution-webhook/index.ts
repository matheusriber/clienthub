// Recebe eventos da Evolution API. Autenticação por token na URL (?token=...).
import {
  adminClient,
  corsHeaders,
  ensureOpenTicket,
  evolutionFetch,
  fetchEvolutionMedia,
  jidToPhone,
  json,
  loadEvolutionConfig,
  resumeIfPending,
  storeMedia,
} from "../_shared/common.ts";

function normalizeEvent(event: unknown): string {
  return String(event ?? "").toLowerCase().replace(/_/g, ".");
}

function extractText(message: any): { body: string; mediaType: string | null } {
  if (!message) return { body: "", mediaType: null };
  if (typeof message.conversation === "string") return { body: message.conversation, mediaType: null };
  if (message.extendedTextMessage?.text) return { body: message.extendedTextMessage.text, mediaType: null };
  if (message.imageMessage) return { body: message.imageMessage.caption ?? "", mediaType: "image" };
  if (message.videoMessage) return { body: message.videoMessage.caption ?? "", mediaType: "video" };
  if (message.audioMessage) return { body: "", mediaType: "audio" };
  if (message.documentMessage) {
    return { body: message.documentMessage.fileName ?? message.documentMessage.caption ?? "", mediaType: "document" };
  }
  if (message.stickerMessage) return { body: "", mediaType: "sticker" };
  return { body: "", mediaType: "other" };
}

function previewOf(body: string, mediaType: string | null): string {
  if (body) return body.slice(0, 140);
  const labels: Record<string, string> = {
    image: "📷 Imagem",
    video: "🎥 Vídeo",
    audio: "🎤 Áudio",
    document: "📄 Documento",
    sticker: "Figurinha",
    other: "Mensagem",
  };
  return labels[mediaType ?? "other"] ?? "Mensagem";
}

function mapStatus(raw: unknown): "sent" | "delivered" | "read" | null {
  const value = String(raw ?? "").toUpperCase();
  if (value.includes("READ") || value === "PLAYED") return "read";
  if (value.includes("DELIVERY")) return "delivered";
  if (value.includes("SERVER") || value === "SENT") return "sent";
  return null;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const token = new URL(request.url).searchParams.get("token");
  if (!token) return json({ error: "Unauthorized" }, 401);

  const admin = adminClient();
  const { data: secret } = await admin
    .from("whatsapp_connection_secrets")
    .select("workspace_id")
    .eq("webhook_token", token)
    .maybeSingle();
  if (!secret) return json({ error: "Unauthorized" }, 401);

  const workspaceId: string = secret.workspace_id;
  const payload = await request.json().catch(() => null);
  if (!payload) return json({ error: "Invalid payload" }, 400);

  const event = normalizeEvent(payload.event);

  try {
    if (event === "connection.update") {
      const state = payload.data?.state ?? payload.data?.connection;
      const status = state === "open" ? "connected" : state === "connecting" ? "connecting" : "disconnected";
      const owner = String(payload.data?.wuid ?? payload.sender ?? "").split("@")[0];
      await admin
        .from("whatsapp_connections")
        .update({ status, ...(status === "connected" && owner ? { phone_number: owner } : {}) })
        .eq("workspace_id", workspaceId);
      return json({ ok: true });
    }

    if (event === "messages.update") {
      const updates = Array.isArray(payload.data) ? payload.data : [payload.data];
      for (const item of updates) {
        const id = item?.keyId ?? item?.key?.id;
        const status = mapStatus(item?.status);
        if (id && status) {
          await admin
            .from("chat_messages")
            .update({ status })
            .eq("workspace_id", workspaceId)
            .eq("external_id", id)
            .eq("direction", "out");
        }
      }
      return json({ ok: true });
    }

    if (event === "messages.upsert") {
      const items = Array.isArray(payload.data) ? payload.data : [payload.data];
      let evolutionCfg: Awaited<ReturnType<typeof loadEvolutionConfig>> | undefined;
      for (const item of items) {
        const key = item?.key;
        const jid: string | undefined = key?.remoteJid;
        if (!jid || jid === "status@broadcast" || jid.endsWith("@newsletter")) continue;

        const isGroup = jid.endsWith("@g.us");
        const fromMe = Boolean(key.fromMe);
        // Em grupos, quem escreveu é o participante (pushName), não o grupo
        const senderName: string | null = isGroup
          ? (fromMe ? null : item.pushName || jidToPhone(key.participantAlt ?? key.participant ?? "") || null)
          : null;
        const { body, mediaType } = extractText(item.message);
        const timestamp = item.messageTimestamp
          ? new Date(Number(item.messageTimestamp) * 1000).toISOString()
          : new Date().toISOString();

        const { data: existing } = await admin
          .from("chat_conversations")
          .select("id, unread_count, contact_name")
          .eq("workspace_id", workspaceId)
          .eq("remote_jid", jid)
          .maybeSingle();

        let conversationId = existing?.id as string | undefined;
        if (!conversationId) {
          let groupName = "";
          if (isGroup) {
            evolutionCfg ??= await loadEvolutionConfig(admin, workspaceId);
            if (evolutionCfg) {
              const info = await evolutionFetch(
                evolutionCfg,
                `/group/findGroupInfos/${encodeURIComponent(evolutionCfg.instance)}?groupJid=${encodeURIComponent(jid)}`,
              );
              groupName = typeof info.data?.subject === "string" ? info.data.subject : "";
            }
          }
          const { data: created, error } = await admin
            .from("chat_conversations")
            .insert({
              workspace_id: workspaceId,
              remote_jid: jid,
              is_group: isGroup,
              contact_phone: isGroup ? "" : jidToPhone(jid),
              contact_name: isGroup
                ? groupName || "Grupo do WhatsApp"
                : !fromMe && item.pushName
                  ? item.pushName
                  : jidToPhone(jid),
            })
            .select("id")
            .single();
          if (error || !created) throw error ?? new Error("conversation insert failed");
          conversationId = created.id;
        }

        const externalId: string | null = key.id ?? null;

        // Evento duplicado ou eco de mensagem enviada pelo ClientHub: não abre chamado novo
        if (externalId) {
          const { data: dup } = await admin
            .from("chat_messages")
            .select("id")
            .eq("workspace_id", workspaceId)
            .eq("external_id", externalId)
            .maybeSingle();
          if (dup) continue;
        }

        // Toda mensagem pertence a um chamado: se não houver aberto, abre (fica na fila)
        const ticket = await ensureOpenTicket(admin, workspaceId, conversationId, timestamp);
        await resumeIfPending(admin, ticket);

        const { data: insertedMessage, error: msgError } = await admin.from("chat_messages").insert({
          workspace_id: workspaceId,
          conversation_id: conversationId,
          ticket_id: ticket.id,
          external_id: externalId,
          direction: fromMe ? "out" : "in",
          body,
          media_type: mediaType,
          sender_name: senderName,
          status: fromMe ? "sent" : "delivered",
          created_at: timestamp,
        }).select("id").single();

        // 23505 = já existe (mensagem enviada pelo ClientHub ou evento duplicado)
        if (msgError && msgError.code !== "23505") throw msgError;
        if (msgError) continue;

        // Resposta dada direto pelo celular também conta como primeira resposta
        if (fromMe && !ticket.first_response_at) {
          await admin
            .from("chat_tickets")
            .update({ first_response_at: timestamp })
            .eq("id", ticket.id)
            .is("first_response_at", null);
        }

        const preview = previewOf(body, mediaType);
        const patch: Record<string, unknown> = {
          last_message_at: timestamp,
          last_message_preview: isGroup && senderName ? `${senderName}: ${preview}`.slice(0, 140) : preview,
        };
        if (!fromMe) {
          patch.unread_count = (existing?.unread_count ?? 0) + 1;
          if (!isGroup && item.pushName && (!existing?.contact_name || existing.contact_name === jidToPhone(jid))) {
            patch.contact_name = item.pushName;
          }
        }
        await admin.from("chat_conversations").update(patch).eq("id", conversationId);

        // Guarda áudio/imagem/vídeo/documento para poder ouvir e ver no ClientHub
        if (mediaType && mediaType !== "other" && insertedMessage?.id) {
          try {
            const mediaMessage = item.message?.[`${mediaType}Message`];
            let base64: string | null =
              typeof item.message?.base64 === "string" ? item.message.base64 : typeof item.base64 === "string" ? item.base64 : null;
            let mime: string | null = mediaMessage?.mimetype ?? null;
            if (!base64 && externalId) {
              evolutionCfg ??= await loadEvolutionConfig(admin, workspaceId);
              const fetched = evolutionCfg ? await fetchEvolutionMedia(evolutionCfg, externalId) : null;
              if (fetched) {
                base64 = fetched.base64;
                mime = fetched.mime ?? mime;
              }
            }
            if (base64) {
              await storeMedia(admin, { workspaceId, conversationId, messageId: insertedMessage.id, base64, mime });
            }
          } catch (mediaError) {
            console.error("media handling failed", mediaError);
          }
        }
      }
      return json({ ok: true });
    }

    return json({ ok: true, ignored: event });
  } catch (error) {
    console.error("evolution-webhook error", error);
    return json({ error: "Falha ao processar evento." }, 500);
  }
});
