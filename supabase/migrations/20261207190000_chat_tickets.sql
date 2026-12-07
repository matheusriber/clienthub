-- ClientHub: chamados (tickets), responsável, tempos e tags nas conversas de WhatsApp

-- ---------------------------------------------------------------------------
-- Chamados
-- ---------------------------------------------------------------------------
create table public.chat_tickets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  conversation_id uuid not null references public.chat_conversations (id) on delete cascade,
  number integer not null,
  status text not null default 'open' check (status in ('open', 'resolved')),
  assigned_to uuid references auth.users (id) on delete set null,
  opened_at timestamptz not null default now(),
  first_response_at timestamptz,
  resolved_at timestamptz,
  resolved_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (workspace_id, number)
);

-- Só um chamado aberto por conversa
create unique index chat_tickets_one_open_idx
  on public.chat_tickets (conversation_id) where status = 'open';
create index chat_tickets_ws_status_idx
  on public.chat_tickets (workspace_id, status, opened_at desc);
create index chat_tickets_conversation_idx
  on public.chat_tickets (conversation_id, opened_at);

-- Numeração sequencial por workspace (protocolo)
create or replace function public.chat_tickets_set_number()
returns trigger
language plpgsql
as $$
begin
  perform pg_advisory_xact_lock(hashtext('chat_ticket_' || new.workspace_id::text));
  select coalesce(max(t.number), 0) + 1
    into new.number
    from public.chat_tickets t
    where t.workspace_id = new.workspace_id;
  return new;
end;
$$;

create trigger chat_tickets_set_number_trg
before insert on public.chat_tickets
for each row execute function public.chat_tickets_set_number();

alter table public.chat_conversations
  add column current_ticket_id uuid references public.chat_tickets (id) on delete set null;

alter table public.chat_messages
  add column ticket_id uuid references public.chat_tickets (id) on delete set null;

create index chat_messages_ticket_idx on public.chat_messages (ticket_id);

-- ---------------------------------------------------------------------------
-- Tags
-- ---------------------------------------------------------------------------
create table public.chat_tags (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null,
  color text not null default '#64748b',
  created_at timestamptz not null default now()
);

create unique index chat_tags_name_uidx on public.chat_tags (workspace_id, lower(name));

create table public.chat_ticket_tags (
  ticket_id uuid not null references public.chat_tickets (id) on delete cascade,
  tag_id uuid not null references public.chat_tags (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  primary key (ticket_id, tag_id)
);

create index chat_ticket_tags_workspace_idx on public.chat_ticket_tags (workspace_id);

-- ---------------------------------------------------------------------------
-- Backfill: conversas existentes ganham um chamado aberto
-- ---------------------------------------------------------------------------
insert into public.chat_tickets (workspace_id, conversation_id, opened_at)
select workspace_id, id, created_at from public.chat_conversations;

update public.chat_conversations c
set current_ticket_id = t.id
from public.chat_tickets t
where t.conversation_id = c.id;

update public.chat_messages m
set ticket_id = c.current_ticket_id
from public.chat_conversations c
where m.conversation_id = c.id;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.chat_tickets enable row level security;
alter table public.chat_tags enable row level security;
alter table public.chat_ticket_tags enable row level security;

create policy chat_tickets_select on public.chat_tickets
for select to authenticated
using (public.member_has_permission(workspace_id, 'chat.view'));
-- escrita de chamados: Edge Functions (service role) e funções chat_* abaixo

create policy chat_tags_select on public.chat_tags
for select to authenticated
using (public.member_has_permission(workspace_id, 'chat.view'));

create policy chat_tags_insert on public.chat_tags
for insert to authenticated
with check (public.member_has_permission(workspace_id, 'chat.send'));

create policy chat_tags_update on public.chat_tags
for update to authenticated
using (public.member_has_permission(workspace_id, 'chat.manage'))
with check (public.member_has_permission(workspace_id, 'chat.manage'));

create policy chat_tags_delete on public.chat_tags
for delete to authenticated
using (public.member_has_permission(workspace_id, 'chat.manage'));

create policy chat_ticket_tags_select on public.chat_ticket_tags
for select to authenticated
using (public.member_has_permission(workspace_id, 'chat.view'));

create policy chat_ticket_tags_insert on public.chat_ticket_tags
for insert to authenticated
with check (
  public.member_has_permission(workspace_id, 'chat.send')
  and exists (
    select 1 from public.chat_tickets t
    where t.id = ticket_id and t.workspace_id = chat_ticket_tags.workspace_id
  )
  and exists (
    select 1 from public.chat_tags g
    where g.id = tag_id and g.workspace_id = chat_ticket_tags.workspace_id
  )
);

create policy chat_ticket_tags_delete on public.chat_ticket_tags
for delete to authenticated
using (public.member_has_permission(workspace_id, 'chat.send'));

-- ---------------------------------------------------------------------------
-- Ações sobre chamados (validam permissão dentro da função)
-- ---------------------------------------------------------------------------
create or replace function public.chat_assign_ticket(p_ticket_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.chat_tickets;
begin
  select * into t from public.chat_tickets where id = p_ticket_id;
  if not found then
    raise exception 'ticket not found';
  end if;
  if not public.member_has_permission(t.workspace_id, 'chat.send') then
    raise exception 'forbidden';
  end if;
  if t.status <> 'open' then
    raise exception 'ticket is not open';
  end if;
  if p_user_id is not null and not exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = t.workspace_id
      and wm.user_id = p_user_id
      and wm.status = 'active'
  ) then
    raise exception 'invalid assignee';
  end if;

  update public.chat_tickets set assigned_to = p_user_id where id = p_ticket_id;
end;
$$;

create or replace function public.chat_resolve_ticket(p_ticket_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.chat_tickets;
begin
  select * into t from public.chat_tickets where id = p_ticket_id;
  if not found then
    raise exception 'ticket not found';
  end if;
  if not public.member_has_permission(t.workspace_id, 'chat.send') then
    raise exception 'forbidden';
  end if;
  if t.status <> 'open' then
    return;
  end if;

  update public.chat_tickets
  set status = 'resolved',
      resolved_at = now(),
      resolved_by = auth.uid(),
      assigned_to = coalesce(assigned_to, auth.uid())
  where id = p_ticket_id;
end;
$$;

create or replace function public.chat_reopen_ticket(p_ticket_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.chat_tickets;
begin
  select * into t from public.chat_tickets where id = p_ticket_id;
  if not found then
    raise exception 'ticket not found';
  end if;
  if not public.member_has_permission(t.workspace_id, 'chat.send') then
    raise exception 'forbidden';
  end if;
  if t.status <> 'resolved' then
    return;
  end if;
  if exists (
    select 1 from public.chat_tickets o
    where o.conversation_id = t.conversation_id and o.status = 'open'
  ) then
    raise exception 'conversation already has an open ticket';
  end if;

  update public.chat_tickets
  set status = 'open', resolved_at = null, resolved_by = null
  where id = p_ticket_id;

  update public.chat_conversations
  set current_ticket_id = p_ticket_id
  where id = t.conversation_id;
end;
$$;

grant execute on function public.chat_assign_ticket(uuid, uuid) to authenticated;
grant execute on function public.chat_resolve_ticket(uuid) to authenticated;
grant execute on function public.chat_reopen_ticket(uuid) to authenticated;

-- Realtime
alter publication supabase_realtime add table public.chat_tickets;
alter publication supabase_realtime add table public.chat_tags;
alter publication supabase_realtime add table public.chat_ticket_tags;
