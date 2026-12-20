-- Comments on expenses and an activity log. Additive: new tables and triggers
-- only, no existing table or function is changed. The log is written by
-- triggers (so no code path can skip it) and cannot be edited by clients.

create table public.expense_comments (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null,
  group_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 500),
  created_at timestamptz not null default now(),
  foreign key (expense_id, group_id) references public.expenses (id, group_id) on delete cascade
);

create table public.expense_activity (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  kind text not null check (kind in (
    'expense_created', 'expense_updated', 'expense_deleted',
    'settlement_created', 'settlement_deleted',
    'trip_created', 'trip_updated', 'trip_deleted',
    'comment_created'
  )),
  summary text not null,
  amount_cents integer,
  created_at timestamptz not null default now()
);

create index expense_comments_expense_idx on public.expense_comments (expense_id, created_at);
create index expense_activity_group_idx on public.expense_activity (group_id, created_at desc);

alter table public.expense_comments enable row level security;
alter table public.expense_activity enable row level security;

revoke all on public.expense_comments, public.expense_activity from anon;
revoke insert, update, delete on public.expense_comments, public.expense_activity from authenticated;
grant delete on public.expense_comments to authenticated;

create policy "expense_comments_select" on public.expense_comments for select to authenticated
  using (public.is_group_member(group_id));
create policy "expense_comments_delete" on public.expense_comments for delete to authenticated
  using (user_id = (select auth.uid()) or public.is_group_orga(group_id));
create policy "expense_activity_select" on public.expense_activity for select to authenticated
  using (public.is_group_member(group_id));

create function public.add_expense_comment(p_expense_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_exp public.expenses;
  v_id uuid;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select * into v_exp from public.expenses where id = p_expense_id;
  if not found or not public.is_group_member(v_exp.group_id) then
    raise exception 'expense not found' using errcode = 'P0002';
  end if;
  insert into public.expense_comments (expense_id, group_id, user_id, body)
  values (p_expense_id, v_exp.group_id, v_user, p_body)
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.add_expense_comment(uuid, text) from public, anon;
grant execute on function public.add_expense_comment(uuid, text) to authenticated;

-- Activity triggers. Skipped when the group itself is being deleted, so that
-- cascading deletes never fail on the log's foreign key.
create function public.log_expense_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group uuid;
  v_actor uuid := (select auth.uid());
  v_kind text;
  v_summary text;
  v_amount integer;
begin
  if tg_table_name = 'expenses' then
    v_group := coalesce(new.group_id, old.group_id);
    v_summary := coalesce(new.description, old.description);
    v_amount := coalesce(new.amount_cents, old.amount_cents);
    v_kind := case tg_op when 'INSERT' then 'expense_created' when 'UPDATE' then 'expense_updated' else 'expense_deleted' end;
  elsif tg_table_name = 'settlements' then
    v_group := coalesce(new.group_id, old.group_id);
    v_summary := (select display_name from public.profiles where id = coalesce(new.from_user, old.from_user))
      || ' an ' || (select display_name from public.profiles where id = coalesce(new.to_user, old.to_user));
    v_amount := coalesce(new.amount_cents, old.amount_cents);
    v_kind := case tg_op when 'INSERT' then 'settlement_created' else 'settlement_deleted' end;
  elsif tg_table_name = 'trips' then
    v_group := coalesce(new.group_id, old.group_id);
    v_summary := coalesce(new.name, old.name);
    v_kind := case tg_op when 'INSERT' then 'trip_created' when 'UPDATE' then 'trip_updated' else 'trip_deleted' end;
  else
    v_group := new.group_id;
    v_summary := (select description from public.expenses where id = new.expense_id);
    v_kind := 'comment_created';
    v_actor := new.user_id;
  end if;

  if not exists (select 1 from public.groups g where g.id = v_group) then
    return null;
  end if;
  insert into public.expense_activity (group_id, actor_id, kind, summary, amount_cents)
  values (v_group, v_actor, v_kind, coalesce(v_summary, ''), v_amount);
  return null;
end;
$$;

revoke execute on function public.log_expense_activity() from public, anon, authenticated;

create trigger expenses_activity after insert or update or delete on public.expenses
  for each row execute function public.log_expense_activity();
create trigger settlements_activity after insert or delete on public.settlements
  for each row execute function public.log_expense_activity();
create trigger trips_activity after insert or update or delete on public.trips
  for each row execute function public.log_expense_activity();
create trigger comments_activity after insert on public.expense_comments
  for each row execute function public.log_expense_activity();
