-- Extends the new-member trigger: the new member also joins every trip, and
-- trip expenses that were split equally among all trip members include them.
-- Expenses with a custom split among everyone are left alone but logged so
-- they can be adjusted by hand.
create or replace function public.include_new_member_in_expenses()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  e record;
  v_prev uuid[];
  v_all uuid[];
  v_n integer;
  v_base integer;
  v_rem integer;
  v_min integer;
  v_max integer;
  v_same boolean;
begin
  if not exists (select 1 from public.group_members where group_id = new.group_id and user_id <> new.user_id) then
    return null;
  end if;

  for e in
    select x.id, x.trip_id, x.amount_cents, x.description
    from public.expenses x where x.group_id = new.group_id
  loop
    if e.trip_id is null then
      select array_agg(user_id order by user_id::text collate "C") into v_prev
        from public.group_members where group_id = new.group_id and user_id <> new.user_id;
    else
      select array_agg(user_id order by user_id::text collate "C") into v_prev
        from public.trip_members where trip_id = e.trip_id;
    end if;
    continue when v_prev is null;

    select array_agg(user_id order by user_id::text collate "C"), min(share_cents), max(share_cents)
      into v_all, v_min, v_max
      from public.expense_shares where expense_id = e.id;
    v_same := v_all is not distinct from v_prev;
    continue when not v_same;

    if v_max - v_min <= 1 then
      v_all := array(select q.u from unnest(v_prev || new.user_id) as q(u) order by q.u::text collate "C");
      v_n := array_length(v_all, 1);
      v_base := e.amount_cents / v_n;
      v_rem := e.amount_cents % v_n;
      delete from public.expense_shares where expense_id = e.id;
      insert into public.expense_shares (expense_id, group_id, user_id, share_cents)
      select e.id, new.group_id, u.id, v_base + case when u.ord <= v_rem then 1 else 0 end
      from unnest(v_all) with ordinality as u(id, ord);
      insert into public.expense_activity (group_id, actor_id, kind, summary, amount_cents)
      values (new.group_id, new.user_id, 'expense_updated',
              e.description || ' (neues Mitglied einbezogen)', e.amount_cents);
    else
      insert into public.expense_activity (group_id, actor_id, kind, summary, amount_cents)
      values (new.group_id, new.user_id, 'expense_updated',
              e.description || ' (eigene Aufteilung: neues Mitglied bitte manuell eintragen)', e.amount_cents);
    end if;
  end loop;

  insert into public.trip_members (trip_id, group_id, user_id)
  select t.id, t.group_id, new.user_id from public.trips t where t.group_id = new.group_id
  on conflict do nothing;
  return null;
end;
$$;
