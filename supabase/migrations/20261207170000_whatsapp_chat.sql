-- ClientHub: conversas com clientes via WhatsApp (Evolution API)

-- ---------------------------------------------------------------------------
-- Permissões novas: chat.view / chat.send / chat.manage
-- ---------------------------------------------------------------------------
-- Backfill para membros existentes
insert into public.workspace_member_permissions (workspace_member_id, permission)
select wm.id, p.permission
from public.workspace_members wm
cross join (values ('chat.view'), ('chat.send'), ('chat.manage')) as p(permission)
where wm.role_preset in ('owner', 'admin')
on conflict do nothing;

insert into public.workspace_member_permissions (workspace_member_id, permission)
select wm.id, p.permission
from public.workspace_members wm
cross join (values ('chat.view'), ('chat.send')) as p(permission)
where wm.role_preset in ('comercial', 'customer_success', 'implantation')
on conflict do nothing;

-- Novos workspaces: o owner recebe as permissões de chat
create or replace function public.create_workspace_with_owner(
  workspace_name text,
  workspace_license text default 'trial'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_workspace_id uuid;
  new_member_id uuid;
  base_slug text;
  final_slug text;
  suffix integer := 0;
  owner_permissions text[] := array[
    'dashboard.view',
    'clients.view', 'clients.create', 'clients.edit', 'clients.delete', 'clients.import',
    'map.view',
    'reports.view', 'reports.export',
    'nps.view', 'nps.edit',
    'tickets.view', 'tickets.edit',
    'implantation.view', 'implantation.edit',
    'radar.view', 'radar.edit',
    'chat.view', 'chat.send', 'chat.manage',
    'users.view', 'users.create', 'users.edit', 'users.remove',
    'workspace.manage'
  ];
  permission_key text;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if length(trim(workspace_name)) < 2 then
    raise exception 'invalid workspace name';
  end if;

  if workspace_license not in ('trial', 'pro', 'enterprise') then
    raise exception 'invalid license';
  end if;

  base_slug := public.slugify_workspace_name(workspace_name);
  final_slug := base_slug;

  while exists (select 1 from public.workspaces w where w.slug = final_slug) loop
    suffix := suffix + 1;
    final_slug := base_slug || '-' || suffix::text;
  end loop;

  insert into public.workspaces (name, slug, owner_id, license)
  values (trim(workspace_name), final_slug, auth.uid(), workspace_license)
  returning id into new_workspace_id;

  insert into public.workspace_members (
    workspace_id, user_id, role_preset, status, invited_by, joined_at
  )
  values (new_workspace_id, auth.uid(), 'owner', 'active', auth.uid(), now())
  returning id into new_member_id;

  foreach permission_key in array owner_permissions loop
    insert into public.workspace_member_permissions (workspace_member_id, permission)
    values (new_member_id, permission_key);
  end loop;

  insert into public.audit_log (workspace_id, actor_user_id, entity_type, entity_id, action, metadata)
  values (
    new_workspace_id,
    auth.uid(),
    'workspace',
    new_workspace_id::text,
    'workspace.created',
    jsonb_build_object('name', trim(workspace_name), 'license', workspace_license)
  );

  return new_workspace_id;
end;
$$;

grant execute on function public.create_workspace_with_owner(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Conexão com a Evolution API (1 por workspace)
-- ---------------------------------------------------------------------------
create table public.whatsapp_connections (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  api_url text not null,
  instance_name text not null,
  status text not null default 'disconnected'
    check (status in ('disconnected', 'connecting', 'connected')),
  phone_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Segredos: SEM policy => inacessível via API pública; só Edge Functions (service role).
create table public.whatsapp_connection_secrets (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  api_key text not null,
  webhook_token text not null unique default encode(gen_random_bytes(24), 'hex')
);

-- ---------------------------------------------------------------------------
-- Conversas e mensagens
-- ---------------------------------------------------------------------------
create table public.chat_conversations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  remote_jid text not null,
  contact_name text not null default '',
  contact_phone text not null default '',
  last_message_at timestamptz not null default now(),
  last_message_preview text not null default '',
  unread_count integer not null default 0,
  created_at timestamptz not null default now(),
  unique (workspace_id, remote_jid)
);

create index chat_conversations_workspace_last_idx
  on public.chat_conversations (workspace_id, last_message_at desc);

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  conversation_id uuid not null references public.chat_conversations (id) on delete cascade,
  external_id text,
  direction text not null check (direction in ('in', 'out')),
  body text not null default '',
  media_type text,
  status text not null default 'sent'
    check (status in ('pending', 'sent', 'delivered', 'read', 'failed')),
  sent_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index chat_messages_conversation_idx
  on public.chat_messages (conversation_id, created_at);
create unique index chat_messages_external_uidx
  on public.chat_messages (workspace_id, external_id) where external_id is not null;

create trigger whatsapp_connections_set_updated_at
before update on public.whatsapp_connections
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.whatsapp_connections enable row level security;
alter table public.whatsapp_connection_secrets enable row level security;
alter table public.chat_conversations enable row level security;
alter table public.chat_messages enable row level security;

create policy whatsapp_connections_select on public.whatsapp_connections
for select to authenticated
using (public.member_has_permission(workspace_id, 'chat.view'));

-- escrita de conexões/mensagens: somente Edge Functions (service role)

create policy chat_conversations_select on public.chat_conversations
for select to authenticated
using (public.member_has_permission(workspace_id, 'chat.view'));

-- permite zerar não lidas
create policy chat_conversations_update on public.chat_conversations
for update to authenticated
using (public.member_has_permission(workspace_id, 'chat.view'))
with check (public.member_has_permission(workspace_id, 'chat.view'));

create policy chat_messages_select on public.chat_messages
for select to authenticated
using (public.member_has_permission(workspace_id, 'chat.view'));

-- Realtime
alter publication supabase_realtime add table public.chat_conversations;
alter publication supabase_realtime add table public.chat_messages;
