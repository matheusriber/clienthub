// Devolve uma URL assinada da mídia de uma mensagem; se ainda não foi guardada, baixa da Evolution API.
import {
  adminClient,
  corsHeaders,
  fetchEvolutionMedia,
  json,
  loadEvolutionConfig,
  requirePermission,
  storeMedia,
} from "../_shared/common.ts";

type Body = { workspaceId: string; messageId: string };

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = (await request.json()) as Body;
    if (!body.workspaceId || !body.messageId) return json({ error: "Dados inválidos." }, 400);

    const auth = await requirePermission(request, body.workspaceId, "chat.view");
    if (auth instanceof Response) return auth;

    const admin = adminClient();
    const { data: message } = await admin
      .from("chat_messages")
      .select("id, conversation_id, external_id, media_type, media_path, media_mime")
      .eq("id", body.messageId)
      .eq("workspace_id", body.workspaceId)
      .maybeSingle();
    if (!message || !message.media_type) return json({ error: "Mídia não encontrada." }, 404);

    let path: string | null = message.media_path;
    let mime: string | null = message.media_mime;

    if (!path) {
      if (!message.external_id) return json({ error: "Esta mensagem não tem arquivo para baixar." }, 404);
      const cfg = await loadEvolutionConfig(admin, body.workspaceId);
      if (!cfg) return json({ error: "WhatsApp não configurado para este workspace." }, 409);

      const fetched = await fetchEvolutionMedia(cfg, message.external_id);
      if (!fetched) {
        return json({ error: "Não consegui baixar o arquivo. Ele pode ter expirado ou a Evolution não o tem mais." }, 502);
      }
      const stored = await storeMedia(admin, {
        workspaceId: body.workspaceId,
        conversationId: message.conversation_id,
        messageId: message.id,
        base64: fetched.base64,
        mime: fetched.mime,
      });
      if (!stored) return json({ error: "Não consegui guardar o arquivo (talvez seja maior que 15 MB)." }, 502);
      path = stored.path;
      mime = stored.mime;
    }

    const { data: signed, error } = await admin.storage.from("chat-media").createSignedUrl(path, 3600);
    if (error || !signed) return json({ error: "Falha ao gerar o link do arquivo." }, 500);
    return json({ ok: true, url: signed.signedUrl, mime });
  } catch (error) {
    console.error("evolution-media error", error);
    return json({ error: "Falha ao carregar a mídia." }, 500);
  }
});
