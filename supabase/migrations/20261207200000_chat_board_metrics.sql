-- ClientHub: resultado do atendimento (concluído/pendente/cancelado), quadro Kanban e indicadores

-- ---------------------------------------------------------------------------
-- Colunas do quadro (configuráveis pelo administrador)
-- ---------------------------------------------------------------------------
create table public.chat_board_columns (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null,
  color text not null default '#64748b',
  position integer not null default 0,
  -- Quando preenchido, mover um card para esta coluna aplica o resultado ao atendimento
  outcome text check (outcome in ('completed', 'pending', 'cancelled')),
  created_at timestamptz not null default now()
);

create index chat_board_columns_ws_idx on public.chat_board_columns (workspace_id, position);

alter table public.chat_board_columns enable row level security;

create policy chat_board_columns_select on public.chat_board_columns
for select to authenticated
using (public.member_has_permission(workspace_id, 'chat.view'));

create policy chat_board_columns_insert on public.chat_board_columns
for insert to authenticated
with check (public.member_has_permission(workspace_id, 'chat.manage'));

create policy chat_board_columns_update on public.chat_board_columns
for update to authenticated
using (public.member_has_permission(workspace_id, 'chat.manage'))
with check (public.member_has_permission(workspace_id, 'chat.manage'));

create policy chat_board_columns_delete on public.chat_board_columns
for delete to authenticated
using (public.member_has_permission(workspace_id, 'chat.manage'));

-- ---------------------------------------------------------------------------
-- Chamados: status "pending", resultado, nota de encerramento, card no quadro
-- ---------------------------------------------------------------------------
alter table public.chat_tickets drop constraint if exists chat_tickets_status_check;
alter table public.chat_tickets
  add constraint chat_tickets_status_check check (status in ('open', 'pending', 'resolved'));

alter table public.chat_tickets
  add column outcome text check (outcome in ('completed', 'pending', 'cancelled')),
  add column closing_note text,
  add column closed_at timestamptz,
  add column board_column_id uuid references public.chat_board_columns (id) on delete set null;

-- Só um chamado ativo (aberto ou pendente) por conversa
drop index if exists public.chat_tickets_one_open_idx;
create unique index chat_tickets_one_active_idx
  on public.chat_tickets (conversation_id) where status in ('open', 'pending');

create index chat_tickets_board_idx
  on public.chat_tickets (workspace_id, closed_at desc) where closed_at is not null;

-- Chamados já resolvidos antes desta migration viram "concluído" com card no quadro
update public.chat_tickets
set outcome = 'completed', closed_at = resolved_at
where status = 'resolved' and outcome is null;

-- ---------------------------------------------------------------------------
-- Colunas padrão (criadas na primeira necessidade)
-- ---------------------------------------------------------------------------
create or replace function public.chat_seed_board(p_workspace_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtext('chat_board_' || p_workspace_id::text));
  if exists (select 1 from public.chat_board_columns where workspace_id = p_workspace_id) then
    return;
  end if;
  insert into public.chat_board_columns (workspace_id, name, color, position, outcome) values
    (p_workspace_id, 'Pendente', '#f59e0b', 0, 'pending'),
    (p_workspace_id, 'Em andamento', '#3b82f6', 1, null),
    (p_workspace_id, 'Concluído', '#10b981', 2, 'completed'),
    (p_workspace_id, 'Cancelado', '#64748b', 3, 'cancelled');
end;
$$;

create or replace function public.chat_ensure_board(p_workspace_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.member_has_permission(p_workspace_id, 'chat.view') then
    raise exception 'forbidden';
  end if;
  perform public.chat_seed_board(p_workspace_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Encerrar atendimento: gera/atualiza o card no quadro
-- ---------------------------------------------------------------------------
create or replace function public.chat_close_ticket(
  p_ticket_id uuid,
  p_outcome text,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.chat_tickets;
  col uuid;
  note text := nullif(trim(coalesce(p_note, '')), '');
begin
  select * into t from public.chat_tickets where id = p_ticket_id for update;
  if not found then
    raise exception 'ticket not found';
  end if;
  if not public.member_has_permission(t.workspace_id, 'chat.send') then
    raise exception 'forbidden';
  end if;
  if p_outcome not in ('completed', 'pending', 'cancelled') then
    raise exception 'invalid outcome';
  end if;
  if t.status = 'resolved' then
    raise exception 'ticket already closed';
  end if;
  if p_outcome in ('pending', 'cancelled') and note is null then
    raise exception 'note required';
  end if;

  perform public.chat_seed_board(t.workspace_id);

  select c.id into col
  from public.chat_board_columns c
  where c.workspace_id = t.workspace_id and c.outcome = p_outcome
  order by c.position
  limit 1;

  update public.chat_tickets
  set status = case when p_outcome = 'pending' then 'pending' else 'resolved' end,
      outcome = p_outcome,
      closing_note = note,
      closed_at = now(),
      resolved_at = case when p_outcome = 'pending' then null else now() end,
      resolved_by = case when p_outcome = 'pending' then null else auth.uid() end,
      assigned_to = coalesce(assigned_to, auth.uid()),
      board_column_id = col
  where id = p_ticket_id;
end;
$$;

-- Retomar (pendente) ou reabrir (encerrado): volta para a caixa de conversas, sai do quadro
create or replace function public.chat_reopen_ticket(p_ticket_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.chat_tickets;
begin
  select * into t from public.chat_tickets where id = p_ticket_id for update;
  if not found then
    raise exception 'ticket not found';
  end if;
  if not public.member_has_permission(t.workspace_id, 'chat.send') then
    raise exception 'forbidden';
  end if;
  if t.status = 'open' then
    return;
  end if;
  if exists (
    select 1 from public.chat_tickets o
    where o.conversation_id = t.conversation_id
      and o.id <> t.id
      and o.status in ('open', 'pending')
  ) then
    raise exception 'conversation already has an active ticket';
  end if;

  update public.chat_tickets
  set status = 'open',
      outcome = null,
      closed_at = null,
      resolved_at = null,
      resolved_by = null,
      board_column_id = null
  where id = p_ticket_id;

  update public.chat_conversations
  set current_ticket_id = p_ticket_id
  where id = t.conversation_id;
end;
$$;

-- Mover card entre colunas; colunas com resultado aplicam o resultado ao atendimento
create or replace function public.chat_move_card(p_ticket_id uuid, p_column_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.chat_tickets;
  c public.chat_board_columns;
begin
  select * into t from public.chat_tickets where id = p_ticket_id for update;
  if not found then
    raise exception 'ticket not found';
  end if;
  if not public.member_has_permission(t.workspace_id, 'chat.send') then
    raise exception 'forbidden';
  end if;
  select * into c from public.chat_board_columns
  where id = p_column_id and workspace_id = t.workspace_id;
  if not found then
    raise exception 'column not found';
  end if;
  if t.closed_at is null then
    raise exception 'card is not on the board';
  end if;

  if c.outcome is null then
    update public.chat_tickets set board_column_id = c.id where id = t.id;
  elsif c.outcome = 'pending' then
    if t.status = 'resolved' and exists (
      select 1 from public.chat_tickets o
      where o.conversation_id = t.conversation_id
        and o.id <> t.id
        and o.status in ('open', 'pending')
    ) then
      raise exception 'conversation already has an active ticket';
    end if;
    update public.chat_tickets
    set status = 'pending', outcome = 'pending', resolved_at = null, resolved_by = null,
        board_column_id = c.id
    where id = t.id;
    update public.chat_conversations set current_ticket_id = t.id where id = t.conversation_id;
  else
    update public.chat_tickets
    set status = 'resolved',
        outcome = c.outcome,
        resolved_at = coalesce(resolved_at, now()),
        resolved_by = coalesce(resolved_by, auth.uid()),
        board_column_id = c.id
    where id = t.id;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Indicadores
-- ---------------------------------------------------------------------------
create or replace function public.chat_ticket_metrics(
  p_workspace_id uuid,
  p_from timestamptz,
  p_to timestamptz,
  p_tz text default 'America/Sao_Paulo'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  if not public.member_has_permission(p_workspace_id, 'chat.view') then
    raise exception 'forbidden';
  end if;
  if p_to <= p_from or p_to - p_from > interval '400 days' then
    raise exception 'invalid range';
  end if;

  select jsonb_build_object(
    'opened', (
      select count(*) from public.chat_tickets t
      where t.workspace_id = p_workspace_id and t.opened_at >= p_from and t.opened_at < p_to
    ),
    'completed', (
      select count(*) from public.chat_tickets t
      where t.workspace_id = p_workspace_id and t.outcome = 'completed'
        and t.resolved_at >= p_from and t.resolved_at < p_to
    ),
    'cancelled', (
      select count(*) from public.chat_tickets t
      where t.workspace_id = p_workspace_id and t.outcome = 'cancelled'
        and t.resolved_at >= p_from and t.resolved_at < p_to
    ),
    'open_now', (
      select count(*) from public.chat_tickets t
      where t.workspace_id = p_workspace_id and t.status = 'open'
    ),
    'pending_now', (
      select count(*) from public.chat_tickets t
      where t.workspace_id = p_workspace_id and t.status = 'pending'
    ),
    'carried_in', (
      select count(*) from public.chat_tickets t
      where t.workspace_id = p_workspace_id
        and t.opened_at < p_from
        and (t.resolved_at is null or t.resolved_at >= p_from)
    ),
    'avg_first_response_seconds', (
      select avg(extract(epoch from (t.first_response_at - t.opened_at)))
      from public.chat_tickets t
      where t.workspace_id = p_workspace_id and t.opened_at >= p_from and t.opened_at < p_to
        and t.first_response_at is not null
    ),
    'avg_resolution_seconds', (
      select avg(extract(epoch from (t.resolved_at - t.opened_at)))
      from public.chat_tickets t
      where t.workspace_id = p_workspace_id and t.outcome = 'completed'
        and t.resolved_at >= p_from and t.resolved_at < p_to
    ),
    'median_resolution_seconds', (
      select percentile_cont(0.5) within group (order by extract(epoch from (t.resolved_at - t.opened_at))::double precision)
      from public.chat_tickets t
      where t.workspace_id = p_workspace_id and t.outcome = 'completed'
        and t.resolved_at >= p_from and t.resolved_at < p_to
    ),
    'by_day', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'day', d.day,
        'opened', coalesce(o.c, 0),
        'completed', coalesce(c.c, 0)
      ) order by d.day), '[]'::jsonb)
      from (
        select generate_series(
          (p_from at time zone p_tz)::date::timestamp,
          ((p_to - interval '1 second') at time zone p_tz)::date::timestamp,
          interval '1 day'
        )::date as day
      ) d
      left join (
        select (t.opened_at at time zone p_tz)::date as day, count(*) as c
        from public.chat_tickets t
        where t.workspace_id = p_workspace_id and t.opened_at >= p_from and t.opened_at < p_to
        group by 1
      ) o on o.day = d.day
      left join (
        select (t.resolved_at at time zone p_tz)::date as day, count(*) as c
        from public.chat_tickets t
        where t.workspace_id = p_workspace_id and t.outcome = 'completed'
          and t.resolved_at >= p_from and t.resolved_at < p_to
        group by 1
      ) c on c.day = d.day
    ),
    'by_assignee', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'user_id', a.assigned_to,
        'name', coalesce(nullif(p.full_name, ''), p.email, 'Sem responsável'),
        'opened', a.opened,
        'completed', a.completed,
        'pending', a.pending,
        'cancelled', a.cancelled,
        'avg_first_response_seconds', a.frt,
        'avg_resolution_seconds', a.art
      ) order by a.opened desc), '[]'::jsonb)
      from (
        select t.assigned_to,
               count(*) as opened,
               count(*) filter (where t.outcome = 'completed') as completed,
               count(*) filter (where t.status = 'pending') as pending,
               count(*) filter (where t.outcome = 'cancelled') as cancelled,
               avg(extract(epoch from (t.first_response_at - t.opened_at))) as frt,
               avg(extract(epoch from (t.resolved_at - t.opened_at)))
                 filter (where t.outcome = 'completed') as art
        from public.chat_tickets t
        where t.workspace_id = p_workspace_id and t.opened_at >= p_from and t.opened_at < p_to
        group by t.assigned_to
      ) a
      left join public.profiles p on p.id = a.assigned_to
    ),
    'by_tag', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'tag_id', g.id, 'name', g.name, 'color', g.color, 'count', x.c
      ) order by x.c desc), '[]'::jsonb)
      from (
        select tt.tag_id, count(*) as c
        from public.chat_ticket_tags tt
        join public.chat_tickets t on t.id = tt.ticket_id
        where t.workspace_id = p_workspace_id and t.opened_at >= p_from and t.opened_at < p_to
        group by tt.tag_id
      ) x
      join public.chat_tags g on g.id = x.tag_id
    )
  ) into result;

  return result;
end;
$$;

grant execute on function public.chat_ensure_board(uuid) to authenticated;
grant execute on function public.chat_close_ticket(uuid, text, text) to authenticated;
grant execute on function public.chat_reopen_ticket(uuid) to authenticated;
grant execute on function public.chat_move_card(uuid, uuid) to authenticated;
grant execute on function public.chat_ticket_metrics(uuid, timestamptz, timestamptz, text) to authenticated;
revoke execute on function public.chat_seed_board(uuid) from public, anon, authenticated;

alter publication supabase_realtime add table public.chat_board_columns;
