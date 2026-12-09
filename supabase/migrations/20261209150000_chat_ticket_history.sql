-- Registro (lastro) de tudo que acontece com cada chamado: quem abriu, assumiu, encerrou, reabriu etc.
-- Somente acrescenta: ninguém altera ou apaga eventos pela API.
create table public.chat_ticket_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  ticket_id uuid not null references public.chat_tickets (id) on delete cascade,
  event_type text not null check (
    event_type in ('opened', 'assigned', 'unassigned', 'closed', 'pending', 'reopened', 'resumed', 'moved', 'tag_added', 'tag_removed')
  ),
  actor_id uuid references auth.users (id) on delete set null,
  target_user_id uuid references auth.users (id) on delete set null,
  outcome text,
  note text,
  from_value text,
  to_value text,
  created_at timestamptz not null default now()
);

create index chat_ticket_events_ticket_idx on public.chat_ticket_events (ticket_id, created_at);
create index chat_ticket_events_ws_idx on public.chat_ticket_events (workspace_id, created_at desc);

alter table public.chat_ticket_events enable row level security;

create policy chat_ticket_events_select on public.chat_ticket_events
for select to authenticated
using (public.member_has_permission(workspace_id, 'chat.view'));

grant select on table public.chat_ticket_events to authenticated;
grant all on table public.chat_ticket_events to service_role;

-- Chamados, conversas e mensagens nunca são apagados pelo navegador (guardados como lastro).
revoke delete on table public.chat_tickets, public.chat_conversations, public.chat_messages from authenticated;

-- ---------------------------------------------------------------------------
-- Eventos gerados automaticamente a partir de mudanças no chamado
-- ---------------------------------------------------------------------------
create or replace function public.chat_ticket_log_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := auth.uid();
  old_col text;
  new_col text;
begin
  if tg_op = 'INSERT' then
    insert into public.chat_ticket_events (workspace_id, ticket_id, event_type, actor_id, created_at)
    values (new.workspace_id, new.id, 'opened', actor, new.opened_at);
    if new.assigned_to is not null then
      insert into public.chat_ticket_events (workspace_id, ticket_id, event_type, actor_id, target_user_id)
      values (new.workspace_id, new.id, 'assigned', coalesce(actor, new.assigned_to), new.assigned_to);
    end if;
    return new;
  end if;

  if new.assigned_to is distinct from old.assigned_to then
    insert into public.chat_ticket_events (workspace_id, ticket_id, event_type, actor_id, target_user_id)
    values (
      new.workspace_id,
      new.id,
      case when new.assigned_to is null then 'unassigned' else 'assigned' end,
      coalesce(actor, new.assigned_to, old.assigned_to),
      coalesce(new.assigned_to, old.assigned_to)
    );
  end if;

  if new.status is distinct from old.status then
    if new.status = 'resolved' then
      insert into public.chat_ticket_events (workspace_id, ticket_id, event_type, actor_id, outcome, note)
      values (new.workspace_id, new.id, 'closed', coalesce(actor, new.resolved_by), coalesce(new.outcome, 'completed'), new.closing_note);
    elsif new.status = 'pending' then
      insert into public.chat_ticket_events (workspace_id, ticket_id, event_type, actor_id, outcome, note)
      values (new.workspace_id, new.id, 'pending', actor, 'pending', new.closing_note);
    elsif new.status = 'open' then
      insert into public.chat_ticket_events (workspace_id, ticket_id, event_type, actor_id)
      values (
        new.workspace_id,
        new.id,
        case when old.status = 'resolved' then 'reopened' else 'resumed' end,
        actor
      );
    end if;
  elsif new.board_column_id is distinct from old.board_column_id then
    select name into old_col from public.chat_board_columns where id = old.board_column_id;
    select name into new_col from public.chat_board_columns where id = new.board_column_id;
    insert into public.chat_ticket_events (workspace_id, ticket_id, event_type, actor_id, from_value, to_value)
    values (new.workspace_id, new.id, 'moved', actor, old_col, new_col);
  end if;

  return new;
end;
$$;

create trigger chat_tickets_log_change_trg
after insert or update on public.chat_tickets
for each row execute function public.chat_ticket_log_change();

create or replace function public.chat_ticket_tag_log_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  tag_name text;
begin
  if tg_op = 'INSERT' then
    select name into tag_name from public.chat_tags where id = new.tag_id;
    insert into public.chat_ticket_events (workspace_id, ticket_id, event_type, actor_id, to_value)
    values (new.workspace_id, new.ticket_id, 'tag_added', auth.uid(), tag_name);
    return new;
  end if;
  select name into tag_name from public.chat_tags where id = old.tag_id;
  if exists (select 1 from public.chat_tickets where id = old.ticket_id) then
    insert into public.chat_ticket_events (workspace_id, ticket_id, event_type, actor_id, from_value)
    values (old.workspace_id, old.ticket_id, 'tag_removed', auth.uid(), tag_name);
  end if;
  return old;
end;
$$;

create trigger chat_ticket_tags_log_change_trg
after insert or delete on public.chat_ticket_tags
for each row execute function public.chat_ticket_tag_log_change();

-- ---------------------------------------------------------------------------
-- Registro retroativo dos chamados que já existiam
-- ---------------------------------------------------------------------------
insert into public.chat_ticket_events (workspace_id, ticket_id, event_type, created_at)
select t.workspace_id, t.id, 'opened', t.opened_at from public.chat_tickets t;

insert into public.chat_ticket_events (workspace_id, ticket_id, event_type, actor_id, outcome, note, created_at)
select t.workspace_id, t.id,
       case when t.status = 'pending' then 'pending' else 'closed' end,
       t.resolved_by,
       coalesce(t.outcome, case when t.status = 'pending' then 'pending' else 'completed' end),
       t.closing_note,
       coalesce(t.closed_at, t.resolved_at, t.opened_at)
from public.chat_tickets t
where t.status in ('resolved', 'pending');
