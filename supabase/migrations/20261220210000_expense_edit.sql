-- Editing expenses and trips. Additive: only new functions, no table changes.
-- Only the creator or an organiser may edit. The same checks as for creating
-- apply: positive amount, shares add up exactly, everyone is a group member
-- (and a trip participant inside a trip).

create or replace function public.update_expense(
  p_expense_id uuid,
  p_paid_by uuid,
  p_amount_cents integer,
  p_description text,
  p_expense_date date,
  p_user_ids uuid[],
  p_amounts integer[],
  p_category text default 'allgemein',
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_exp public.expenses;
  v_count integer := coalesce(array_length(p_user_ids, 1), 0);
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select * into v_exp from public.expenses where id = p_expense_id for update;
  if not found or not public.is_group_member(v_exp.group_id) then
    raise exception 'expense not found' using errcode = 'P0002';
  end if;
  if v_exp.created_by <> v_user and not public.is_group_orga(v_exp.group_id) then
    raise exception 'only the creator or an organiser can edit' using errcode = '42501';
  end if;

  if p_amount_cents is null or p_amount_cents <= 0 or p_amount_cents > 100000000 then
    raise exception 'invalid amount' using errcode = '22023';
  end if;
  if v_count = 0 or v_count <> coalesce(array_length(p_amounts, 1), 0) then
    raise exception 'invalid shares' using errcode = '22023';
  end if;
  if (select count(distinct x) from unnest(p_user_ids) as x) <> v_count then
    raise exception 'duplicate participants' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(p_amounts) as a where a is null or a < 0) then
    raise exception 'invalid shares' using errcode = '22023';
  end if;
  if (select sum(a::bigint) from unnest(p_amounts) as a) <> p_amount_cents then
    raise exception 'shares must add up to the amount' using errcode = '22023';
  end if;
  if exists (
    select 1 from unnest(p_user_ids || p_paid_by) as x
    where not exists (
      select 1 from public.group_members m where m.group_id = v_exp.group_id and m.user_id = x
    )
  ) then
    raise exception 'all participants must be group members' using errcode = '22023';
  end if;
  if v_exp.trip_id is not null and exists (
    select 1 from unnest(p_user_ids || p_paid_by) as x
    where not exists (
      select 1 from public.trip_members tm where tm.trip_id = v_exp.trip_id and tm.user_id = x
    )
  ) then
    raise exception 'all participants must be trip participants' using errcode = '22023';
  end if;

  update public.expenses
  set paid_by = p_paid_by,
      amount_cents = p_amount_cents,
      description = p_description,
      expense_date = coalesce(p_expense_date, expense_date),
      category = coalesce(p_category, 'allgemein'),
      note = nullif(trim(p_note), '')
  where id = p_expense_id;

  delete from public.expense_shares where expense_id = p_expense_id;
  insert into public.expense_shares (expense_id, group_id, user_id, share_cents)
  select p_expense_id, v_exp.group_id, u, a
  from unnest(p_user_ids, p_amounts) as t(u, a);
end;
$$;

-- Renames a trip and changes its participants. A participant can only be
-- removed while they do not appear in any expense or payment of the trip.
create or replace function public.update_trip(p_trip_id uuid, p_name text, p_member_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_trip public.trips;
  v_ids uuid[];
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  select * into v_trip from public.trips where id = p_trip_id for update;
  if not found or not public.is_group_member(v_trip.group_id) then
    raise exception 'trip not found' using errcode = 'P0002';
  end if;
  if v_trip.created_by <> v_user and not public.is_group_orga(v_trip.group_id) then
    raise exception 'only the creator or an organiser can edit' using errcode = '42501';
  end if;

  select coalesce(array_agg(distinct x), '{}') into v_ids from unnest(coalesce(p_member_ids, '{}')) as x;
  if coalesce(array_length(v_ids, 1), 0) = 0 then
    raise exception 'a trip needs participants' using errcode = '22023';
  end if;
  if exists (
    select 1 from unnest(v_ids) as x
    where not exists (
      select 1 from public.group_members m where m.group_id = v_trip.group_id and m.user_id = x
    )
  ) then
    raise exception 'all participants must be group members' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.trip_members tm
    where tm.trip_id = p_trip_id
      and tm.user_id <> all (v_ids)
      and (
        exists (select 1 from public.expenses e where e.trip_id = p_trip_id and e.paid_by = tm.user_id)
        or exists (
          select 1 from public.expense_shares s join public.expenses e on e.id = s.expense_id
          where e.trip_id = p_trip_id and s.user_id = tm.user_id
        )
        or exists (
          select 1 from public.settlements st
          where st.trip_id = p_trip_id and tm.user_id in (st.from_user, st.to_user)
        )
      )
  ) then
    raise exception 'participant is still used in this trip' using errcode = '22023';
  end if;

  update public.trips set name = p_name where id = p_trip_id;
  delete from public.trip_members where trip_id = p_trip_id and user_id <> all (v_ids);
  insert into public.trip_members (trip_id, group_id, user_id)
  select p_trip_id, v_trip.group_id, x from unnest(v_ids) as x
  on conflict do nothing;
end;
$$;

revoke execute on function public.update_expense(uuid, uuid, integer, text, date, uuid[], integer[], text, text) from public, anon;
revoke execute on function public.update_trip(uuid, text, uuid[]) from public, anon;
grant execute on function public.update_expense(uuid, uuid, integer, text, date, uuid[], integer[], text, text) to authenticated;
grant execute on function public.update_trip(uuid, text, uuid[]) to authenticated;
