import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type InviteBody = {
  workspaceId: string;
  email: string;
  fullName: string;
  rolePreset: string;
  permissions: string[];
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const appUrl = Deno.env.get("APP_URL") ?? "https://clienthub.space";

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: "Configuração do servidor incompleta." }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const authHeader = request.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Não autenticado." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = (await request.json()) as InviteBody;
    const email = body.email?.trim().toLowerCase();
    const fullName = body.fullName?.trim();
    const workspaceId = body.workspaceId;
    const rolePreset = body.rolePreset ?? "viewer";
    const permissions = Array.isArray(body.permissions) ? body.permissions : [];

    if (!workspaceId || !email || !fullName) {
      return new Response(JSON.stringify({ error: "Dados do convite inválidos." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY") ?? "", {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: authData, error: authError } = await userClient.auth.getUser();
    if (authError || !authData.user) {
      return new Response(JSON.stringify({ error: "Sessão inválida." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: allowed, error: permissionError } = await userClient.rpc("member_has_permission", {
      target_workspace_id: workspaceId,
      target_permission: "users.create",
    });

    if (permissionError || !allowed) {
      return new Response(JSON.stringify({ error: "Sem permissão para convidar utilizadores." }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);

    const { data: existingProfile } = await admin
      .from("profiles")
      .select("id")
      .eq("email", email)
      .maybeSingle();

    let userId = existingProfile?.id ?? null;

    if (!userId) {
      const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
        data: { full_name: fullName },
        redirectTo: `${appUrl.replace(/\/$/, "")}/cadastro`,
      });

      if (inviteError || !invited.user) {
        return new Response(JSON.stringify({ error: inviteError?.message ?? "Falha ao convidar utilizador." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      userId = invited.user.id;
      await admin.from("profiles").upsert({
        id: userId,
        full_name: fullName,
        email,
      });
    }

    const { data: existingMember } = await admin
      .from("workspace_members")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("user_id", userId)
      .maybeSingle();

    let memberId = existingMember?.id;

    if (memberId) {
      await admin
        .from("workspace_members")
        .update({
          role_preset: rolePreset,
          status: "pending",
          invited_by: authData.user.id,
          invited_at: new Date().toISOString(),
        })
        .eq("id", memberId);
    } else {
      const { data: insertedMember, error: memberError } = await admin
        .from("workspace_members")
        .insert({
          workspace_id: workspaceId,
          user_id: userId,
          role_preset: rolePreset,
          status: "pending",
          invited_by: authData.user.id,
          invited_at: new Date().toISOString(),
        })
        .select("id")
        .single();

      if (memberError || !insertedMember) {
        return new Response(JSON.stringify({ error: memberError?.message ?? "Falha ao criar membership." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      memberId = insertedMember.id;
    }

    await admin.from("workspace_member_permissions").delete().eq("workspace_member_id", memberId);

    if (permissions.length > 0) {
      await admin.from("workspace_member_permissions").insert(
        permissions.map((permission) => ({
          workspace_member_id: memberId,
          permission,
        }))
      );
    }

    await admin.from("audit_log").insert({
      workspace_id: workspaceId,
      actor_user_id: authData.user.id,
      entity_type: "workspace_member",
      entity_id: memberId,
      action: "member.invited",
      metadata: { email, rolePreset, permissions },
    });

    return new Response(JSON.stringify({ ok: true, memberId, userId }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Erro inesperado." }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
