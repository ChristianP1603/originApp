-- Expenses with a custom split that a new member or trip participant could not
-- be added to automatically are flagged, so the app can point at them. The flag
-- is cleared when the expense is edited.
alter table public.expenses add column if not exists needs_review boolean not null default false;

create or replace function public.clear_expense_review_on_edit()
returns trigger
language plpgsql
as $$
begin
  new.needs_review := false;
  return new;
end;
$$;

drop trigger if exists expenses_clear_review on public.expenses;
create trigger expenses_clear_review
  before update of paid_by, amount_cents, description, expense_date, category, note on public.expenses
  for each row execute function public.clear_expense_review_on_edit();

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
  v_cur uuid[];
  v_n integer;
  v_base integer;
  v_rem integer;
  v_min integer;
  v_max integer;
begin
  select array_agg(user_id order by user_id::text collate "C") into v_prev
    from public.group_members where group_id = new.group_id and user_id <> new.user_id;
  if v_prev is null then
    return null;
  end if;
  v_all := array(select m.user_id from public.group_members m
                 where m.group_id = new.group_id order by m.user_id::text collate "C");
  v_n := array_length(v_all, 1);

  for e in select x.id, x.amount_cents, x.description from public.expenses x
           where x.group_id = new.group_id and x.trip_id is null loop
    select array_agg(user_id order by user_id::text collate "C"), min(share_cents), max(share_cents)
      into v_cur, v_min, v_max from public.expense_shares where expense_id = e.id;
    continue when v_cur is distinct from v_prev;

    if v_max - v_min <= 1 then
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
      update public.expenses set needs_review = true where id = e.id;
    end if;
  end loop;
  return null;
end;
$$;

-- Adding a person to a trip includes them in that trip's expenses that were
-- split equally among all previous trip members. Custom splits stay unchanged
-- and are flagged in the activity log.
create or replace function public.include_new_trip_member_in_expenses()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  t record;
  e record;
  v_prev uuid[];
  v_all uuid[];
  v_cur uuid[];
  v_n integer;
  v_base integer;
  v_rem integer;
  v_min integer;
  v_max integer;
begin
  -- Statement trigger: several people may be added at once.
  for t in select distinct trip_id, group_id from newt loop
    select array_agg(m.user_id order by m.user_id::text collate "C") into v_prev
      from public.trip_members m
      where m.trip_id = t.trip_id
        and not exists (select 1 from newt n where n.trip_id = m.trip_id and n.user_id = m.user_id);
    continue when v_prev is null;
    v_all := array(select m.user_id from public.trip_members m
                   where m.trip_id = t.trip_id order by m.user_id::text collate "C");
    v_n := array_length(v_all, 1);

    for e in select x.id, x.amount_cents, x.description from public.expenses x where x.trip_id = t.trip_id loop
      select array_agg(user_id order by user_id::text collate "C"), min(share_cents), max(share_cents)
        into v_cur, v_min, v_max from public.expense_shares where expense_id = e.id;
      continue when v_cur is distinct from v_prev;

      if v_max - v_min <= 1 then
        v_base := e.amount_cents / v_n;
        v_rem := e.amount_cents % v_n;
        delete from public.expense_shares where expense_id = e.id;
        insert into public.expense_shares (expense_id, group_id, user_id, share_cents)
        select e.id, t.group_id, u.id, v_base + case when u.ord <= v_rem then 1 else 0 end
        from unnest(v_all) with ordinality as u(id, ord);
        insert into public.expense_activity (group_id, actor_id, kind, summary, amount_cents)
        values (t.group_id, (select auth.uid()), 'expense_updated',
                e.description || ' (neuer Urlaubsteilnehmer einbezogen)', e.amount_cents);
      else
        update public.expenses set needs_review = true where id = e.id;
      end if;
    end loop;
  end loop;
  return null;
end;
$$;

revoke execute on function public.include_new_trip_member_in_expenses() from public, anon, authenticated;

drop trigger if exists trip_members_include_in_expenses on public.trip_members;
create trigger trip_members_include_in_expenses
  after insert on public.trip_members
  referencing new table as newt
  for each statement execute function public.include_new_trip_member_in_expenses();

-- Safe to run on top of any earlier version of the new-member migrations:
-- (re)create the group-join trigger and the member-removal policy.
revoke execute on function public.include_new_member_in_expenses() from public, anon, authenticated;
drop trigger if exists group_members_include_in_expenses on public.group_members;
create trigger group_members_include_in_expenses
  after insert on public.group_members
  for each row execute function public.include_new_member_in_expenses();

drop policy if exists "group_members_delete_self_or_admin" on public.group_members;
drop policy if exists "group_members_delete_by_admin" on public.group_members;
create policy "group_members_delete_by_admin" on public.group_members
  for delete to authenticated
  using (
    role in ('member', 'orga')
    and public.is_group_admin(group_id)
  );
