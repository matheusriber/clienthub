// Gerencia a conexão do workspace com a Evolution API: salvar, QR code, status, desconectar.
import {
  adminClient,
  corsHeaders,
  evolutionFetch,
  json,
  loadEvolutionConfig,
  requirePermission,
  validateApiUrl,
} from "../_shared/common.ts";

type Body = {
  workspaceId: string;
  action: "save" | "connect" | "status" | "disconnect";
  apiUrl?: string;
  apiKey?: string;
  instanceName?: string;
};

const WEBHOOK_EVENTS = ["MESSAGES_UPSERT", "MESSAGES_UPDATE", "CONNECTION_UPDATE"];

function webhookUrl(token: string): string {
  return `${Deno.env.get("SUPABASE_URL")}/functions/v1/evolution-webhook?token=${token}`;
}

function mapState(state: unknown): "connected" | "connecting" | "disconnected" {
  if (state === "open") return "connected";
  if (state === "connecting") return "connecting";
  return "disconnected";
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = (await request.json()) as Body;
    if (!body.workspaceId || !body.action) return json({ error: "Dados inválidos." }, 400);

    const auth = await requirePermission(request, body.workspaceId, "chat.manage");
    if (auth instanceof Response) return auth;

    const admin = adminClient();

    if (body.action === "save") {
      const apiUrl = validateApiUrl(body.apiUrl ?? "");
      const instanceName = body.instanceName?.trim();
      if (!apiUrl) return json({ error: "URL inválida. Use o endereço https público da sua Evolution API." }, 400);
      if (!instanceName || !/^[A-Za-z0-9_-]{3,60}$/.test(instanceName)) {
        return json({ error: "Nome da instância inválido (3–60 letras, números, - ou _)." }, 400);
      }

      const existing = await loadEvolutionConfig(admin, body.workspaceId);
      const apiKey = body.apiKey?.trim() || existing?.apiKey;
      if (!apiKey) return json({ error: "Informe a API key da Evolution." }, 400);

      const connUp = await admin.from("whatsapp_connections").upsert({
        workspace_id: body.workspaceId,
        api_url: apiUrl,
        instance_name: instanceName,
        status: "disconnected",
      });
      if (connUp.error) {
        console.error("whatsapp_connections upsert failed", connUp.error);
        return json({ error: `Falha ao salvar conexão: ${connUp.error.message}` }, 500);
      }
      const secUp = await admin
        .from("whatsapp_connection_secrets")
        .upsert(
          existing
            ? { workspace_id: body.workspaceId, api_key: apiKey, webhook_token: existing.webhookToken }
            : { workspace_id: body.workspaceId, api_key: apiKey },
        );
      if (secUp.error) {
        console.error("whatsapp_connection_secrets upsert failed", secUp.error);
        return json({ error: `Falha ao salvar segredo: ${secUp.error.message}` }, 500);
      }

      const cfg = await loadEvolutionConfig(admin, body.workspaceId);
      if (!cfg) return json({ error: "Falha ao salvar." }, 500);

      // Cria a instância (ignora "já existe") e aponta o webhook para o ClientHub
      const created = await evolutionFetch(cfg, "/instance/create", {
        method: "POST",
        body: { instanceName: cfg.instance, integration: "WHATSAPP-BAILEYS", qrcode: true, groupsIgnore: false },
      });
      if (!created.ok && created.status !== 403 && created.status !== 409) {
        if (created.status === 401) return json({ error: "API key recusada pela Evolution." }, 400);
        console.error("instance/create failed", created.status, created.data);
        return json({ error: "Não consegui falar com a Evolution API. Confira a URL e a API key." }, 502);
      }

      // Garante que as mensagens de grupos não sejam ignoradas pela Evolution
      const settings = await evolutionFetch(cfg, `/settings/set/${encodeURIComponent(cfg.instance)}`, {
        method: "POST",
        body: {
          rejectCall: false,
          msgCall: "",
          groupsIgnore: false,
          alwaysOnline: false,
          readMessages: false,
          readStatus: false,
          syncFullHistory: false,
        },
      });
      if (!settings.ok) console.error("settings/set failed", settings.status, JSON.stringify(settings.data)?.slice(0, 200));

      const hook = await evolutionFetch(cfg, `/webhook/set/${encodeURIComponent(cfg.instance)}`, {
        method: "POST",
        body: {
          webhook: {
            enabled: true,
            url: webhookUrl(cfg.webhookToken),
            webhookByEvents: false,
            webhookBase64: true,
            events: WEBHOOK_EVENTS,
          },
        },
      });
      if (!hook.ok) {
        console.error("webhook/set failed", hook.status, hook.data);
        return json({ error: "Instância criada, mas não consegui configurar o webhook." }, 502);
      }

      return json({ ok: true });
    }

    const cfg = await loadEvolutionConfig(admin, body.workspaceId);
    if (!cfg) return json({ error: "Salve primeiro a configuração da Evolution API." }, 409);

    if (body.action === "connect") {
      const res = await evolutionFetch(cfg, `/instance/connect/${encodeURIComponent(cfg.instance)}`);
      if (!res.ok) return json({ error: "Não foi possível gerar o QR code." }, 502);
      if (res.data?.instance?.state === "open") {
        await admin.from("whatsapp_connections").update({ status: "connected" }).eq("workspace_id", body.workspaceId);
        return json({ ok: true, status: "connected" });
      }
      await admin.from("whatsapp_connections").update({ status: "connecting" }).eq("workspace_id", body.workspaceId);
      return json({
        ok: true,
        status: "connecting",
        qrCode: res.data?.base64 ?? null,
        pairingCode: res.data?.pairingCode ?? null,
      });
    }

    if (body.action === "status") {
      const res = await evolutionFetch(cfg, `/instance/connectionState/${encodeURIComponent(cfg.instance)}`);
      if (!res.ok) return json({ ok: true, status: "disconnected" });
      const status = mapState(res.data?.instance?.state ?? res.data?.state);
      await admin.from("whatsapp_connections").update({ status }).eq("workspace_id", body.workspaceId);
      return json({ ok: true, status });
    }

    if (body.action === "disconnect") {
      await evolutionFetch(cfg, `/instance/logout/${encodeURIComponent(cfg.instance)}`, { method: "DELETE" });
      await admin
        .from("whatsapp_connections")
        .update({ status: "disconnected", phone_number: null })
        .eq("workspace_id", body.workspaceId);
      return json({ ok: true, status: "disconnected" });
    }

    return json({ error: "Ação desconhecida." }, 400);
  } catch (error) {
    console.error("evolution-manage error", error);
    return json({ error: "Falha ao processar a solicitação." }, 500);
  }
});
