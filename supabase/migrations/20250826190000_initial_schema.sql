-- ClientHub initial schema: auth profiles, workspaces, RBAC, tenant data, audit

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index profiles_email_idx on public.profiles (lower(email));

-- ---------------------------------------------------------------------------
-- Workspaces (licenças)
-- ---------------------------------------------------------------------------
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  owner_id uuid not null references auth.users (id),
  license text not null default 'trial' check (license in ('trial', 'pro', 'enterprise')),
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index workspaces_owner_id_idx on public.workspaces (owner_id);

-- ---------------------------------------------------------------------------
-- Memberships
-- ---------------------------------------------------------------------------
create table public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role_preset text not null default 'viewer'
    check (role_preset in ('owner', 'admin', 'comercial', 'customer_success', 'implantation', 'viewer', 'custom')),
  status text not null default 'active'
    check (status in ('active', 'pending', 'disabled')),
  invited_by uuid references auth.users (id),
  invited_at timestamptz,
  joined_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, user_id)
);

create index workspace_members_user_id_idx on public.workspace_members (user_id);
create index workspace_members_workspace_id_idx on public.workspace_members (workspace_id);

-- ---------------------------------------------------------------------------
-- Granular permissions
-- ---------------------------------------------------------------------------
create table public.workspace_member_permissions (
  workspace_member_id uuid not null references public.workspace_members (id) on delete cascade,
  permission text not null,
  primary key (workspace_member_id, permission)
);

create index workspace_member_permissions_permission_idx
  on public.workspace_member_permissions (permission);

-- ---------------------------------------------------------------------------
-- Tenant-scoped business data (JSON payload for gradual migration)
-- ---------------------------------------------------------------------------
create table public.workspace_clients (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index workspace_clients_workspace_id_idx on public.workspace_clients (workspace_id);

create table public.workspace_tickets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index workspace_tickets_workspace_id_idx on public.workspace_tickets (workspace_id);

create table public.workspace_nps (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index workspace_nps_workspace_id_idx on public.workspace_nps (workspace_id);

create table public.workspace_implantation_cards (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index workspace_implantation_cards_workspace_id_idx
  on public.workspace_implantation_cards (workspace_id);

-- ---------------------------------------------------------------------------
-- Import jobs (future-ready)
-- ---------------------------------------------------------------------------
create table public.import_jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  created_by uuid not null references auth.users (id),
  file_name text not null,
  source_type text not null check (source_type in ('csv', 'xlsx')),
  status text not null default 'queued'
    check (status in ('queued', 'parsing', 'validating', 'geocoding', 'committing', 'completed', 'failed', 'cancelled')),
  total_rows integer not null default 0,
  processed_rows integer not null default 0,
  success_rows integer not null default 0,
  failed_rows integer not null default 0,
  options jsonb not null default '{}'::jsonb,
  error_summary text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);

create index import_jobs_workspace_id_idx on public.import_jobs (workspace_id);

-- ---------------------------------------------------------------------------
-- Audit log
-- ---------------------------------------------------------------------------
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces (id) on delete set null,
  actor_user_id uuid references auth.users (id) on delete set null,
  entity_type text not null,
  entity_id text not null,
  action text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index audit_log_workspace_id_idx on public.audit_log (workspace_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger workspaces_set_updated_at
before update on public.workspaces
for each row execute function public.set_updated_at();

create trigger workspace_members_set_updated_at
before update on public.workspace_members
for each row execute function public.set_updated_at();

create trigger workspace_clients_set_updated_at
before update on public.workspace_clients
for each row execute function public.set_updated_at();

create trigger workspace_tickets_set_updated_at
before update on public.workspace_tickets
for each row execute function public.set_updated_at();

create trigger workspace_nps_set_updated_at
before update on public.workspace_nps
for each row execute function public.set_updated_at();

create trigger workspace_implantation_cards_set_updated_at
before update on public.workspace_implantation_cards
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    coalesce(new.email, '')
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = case
          when public.profiles.full_name = '' then excluded.full_name
          else public.profiles.full_name
        end,
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.slugify_workspace_name(input text)
returns text
language sql
immutable
as $$
  select trim(both '-' from regexp_replace(lower(coalesce(input, 'workspace')), '[^a-z0-9]+', '-', 'g'));
$$;

create or replace function public.is_workspace_member(target_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = target_workspace_id
      and wm.user_id = auth.uid()
      and wm.status in ('active', 'pending')
  );
$$;

create or replace function public.member_has_permission(target_workspace_id uuid, target_permission text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members wm
    join public.workspace_member_permissions wmp on wmp.workspace_member_id = wm.id
    where wm.workspace_id = target_workspace_id
      and wm.user_id = auth.uid()
      and wm.status = 'active'
      and wmp.permission = target_permission
  );
$$;

create or replace function public.is_workspace_owner(target_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspaces w
    where w.id = target_workspace_id
      and w.owner_id = auth.uid()
  );
$$;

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
    workspace_id,
    user_id,
    role_preset,
    status,
    invited_by,
    joined_at
  )
  values (
    new_workspace_id,
    auth.uid(),
    'owner',
    'active',
    auth.uid(),
    now()
  )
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
grant execute on function public.is_workspace_member(uuid) to authenticated;
grant execute on function public.member_has_permission(uuid, text) to authenticated;
grant execute on function public.is_workspace_owner(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_member_permissions enable row level security;
alter table public.workspace_clients enable row level security;
alter table public.workspace_tickets enable row level security;
alter table public.workspace_nps enable row level security;
alter table public.workspace_implantation_cards enable row level security;
alter table public.import_jobs enable row level security;
alter table public.audit_log enable row level security;

-- Profiles
create policy profiles_select_self_or_coworkers on public.profiles
for select to authenticated
using (
  id = auth.uid()
  or exists (
    select 1
    from public.workspace_members me
    join public.workspace_members them on them.workspace_id = me.workspace_id
    where me.user_id = auth.uid()
      and them.user_id = profiles.id
      and me.status = 'active'
      and them.status in ('active', 'pending')
  )
);

create policy profiles_update_self on public.profiles
for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

-- Workspaces
create policy workspaces_select_member on public.workspaces
for select to authenticated
using (public.is_workspace_member(id));

create policy workspaces_update_manage on public.workspaces
for update to authenticated
using (public.member_has_permission(id, 'workspace.manage'))
with check (public.member_has_permission(id, 'workspace.manage'));

create policy workspaces_insert_authenticated on public.workspaces
for insert to authenticated
with check (owner_id = auth.uid());

-- Members
create policy workspace_members_select_coworkers on public.workspace_members
for select to authenticated
using (public.is_workspace_member(workspace_id));

create policy workspace_members_insert_manage on public.workspace_members
for insert to authenticated
with check (public.member_has_permission(workspace_id, 'users.create'));

create policy workspace_members_update_manage on public.workspace_members
for update to authenticated
using (public.member_has_permission(workspace_id, 'users.edit'))
with check (public.member_has_permission(workspace_id, 'users.edit'));

create policy workspace_members_delete_manage on public.workspace_members
for delete to authenticated
using (
  public.member_has_permission(workspace_id, 'users.remove')
  and user_id <> (select owner_id from public.workspaces w where w.id = workspace_id)
);

create policy workspace_members_activate_self on public.workspace_members
for update to authenticated
using (user_id = auth.uid() and status = 'pending')
with check (user_id = auth.uid() and status in ('active', 'pending'));

-- Permissions
create policy workspace_member_permissions_select on public.workspace_member_permissions
for select to authenticated
using (
  exists (
    select 1
    from public.workspace_members wm
    where wm.id = workspace_member_permissions.workspace_member_id
      and public.is_workspace_member(wm.workspace_id)
  )
);

create policy workspace_member_permissions_write on public.workspace_member_permissions
for all to authenticated
using (
  exists (
    select 1
    from public.workspace_members wm
    where wm.id = workspace_member_permissions.workspace_member_id
      and public.member_has_permission(wm.workspace_id, 'users.edit')
  )
)
with check (
  exists (
    select 1
    from public.workspace_members wm
    where wm.id = workspace_member_permissions.workspace_member_id
      and public.member_has_permission(wm.workspace_id, 'users.edit')
  )
);

-- Clients
create policy workspace_clients_select on public.workspace_clients
for select to authenticated
using (public.member_has_permission(workspace_id, 'clients.view'));

create policy workspace_clients_insert on public.workspace_clients
for insert to authenticated
with check (public.member_has_permission(workspace_id, 'clients.create'));

create policy workspace_clients_update on public.workspace_clients
for update to authenticated
using (public.member_has_permission(workspace_id, 'clients.edit'))
with check (public.member_has_permission(workspace_id, 'clients.edit'));

create policy workspace_clients_delete on public.workspace_clients
for delete to authenticated
using (public.member_has_permission(workspace_id, 'clients.delete'));

-- Tickets
create policy workspace_tickets_select on public.workspace_tickets
for select to authenticated
using (public.member_has_permission(workspace_id, 'tickets.view'));

create policy workspace_tickets_write on public.workspace_tickets
for all to authenticated
using (public.member_has_permission(workspace_id, 'tickets.edit'))
with check (public.member_has_permission(workspace_id, 'tickets.edit'));

-- NPS
create policy workspace_nps_select on public.workspace_nps
for select to authenticated
using (public.member_has_permission(workspace_id, 'nps.view'));

create policy workspace_nps_write on public.workspace_nps
for all to authenticated
using (public.member_has_permission(workspace_id, 'nps.edit'))
with check (public.member_has_permission(workspace_id, 'nps.edit'));

-- Implantation
create policy workspace_implantation_select on public.workspace_implantation_cards
for select to authenticated
using (public.member_has_permission(workspace_id, 'implantation.view'));

create policy workspace_implantation_write on public.workspace_implantation_cards
for all to authenticated
using (public.member_has_permission(workspace_id, 'implantation.edit'))
with check (public.member_has_permission(workspace_id, 'implantation.edit'));

-- Import jobs
create policy import_jobs_select on public.import_jobs
for select to authenticated
using (public.member_has_permission(workspace_id, 'clients.import'));

create policy import_jobs_insert on public.import_jobs
for insert to authenticated
with check (public.member_has_permission(workspace_id, 'clients.import'));

create policy import_jobs_update on public.import_jobs
for update to authenticated
using (public.member_has_permission(workspace_id, 'clients.import'))
with check (public.member_has_permission(workspace_id, 'clients.import'));

-- Audit
create policy audit_log_select on public.audit_log
for select to authenticated
using (
  workspace_id is null
  or public.member_has_permission(workspace_id, 'users.view')
);

create policy audit_log_insert on public.audit_log
for insert to authenticated
with check (actor_user_id = auth.uid());
