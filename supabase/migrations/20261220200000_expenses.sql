-- Expense splitting: trips, expenses, per-person shares and settlements.
-- Amounts are integer cents and always positive. Balances are never stored;
-- the app computes them from expenses and settlements. All writes go through
-- security definer functions that validate membership and that the shares add
-- up to the amount exactly.

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (id, group_id)
);

create table public.trip_members (
  trip_id uuid not null,
  group_id uuid not null,
  user_id uuid not null,
  primary key (trip_id, user_id),
  foreign key (trip_id, group_id) references public.trips (id, group_id) on delete cascade,
  foreign key (group_id, user_id) references public.group_members (group_id, user_id) on delete cascade
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  trip_id uuid,
  paid_by uuid not null references public.profiles (id) on delete restrict,
  amount_cents integer not null check (amount_cents > 0 and amount_cents <= 100000000),
  description text not null check (char_length(trim(description)) between 1 and 120),
  expense_date date not null default current_date,
  category text not null default 'allgemein'
    check (category in ('allgemein','essen','unterkunft','transport','freizeit','einkauf','sonstiges')),
  note text check (note is null or char_length(note) <= 500),
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (id, group_id),
  foreign key (trip_id, group_id) references public.trips (id, group_id) on delete cascade
);

create table public.expense_shares (
  expense_id uuid not null,
  group_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete restrict,
  share_cents integer not null check (share_cents >= 0 and share_cents <= 100000000),
  primary key (expense_id, user_id),
  foreign key (expense_id, group_id) references public.expenses (id, group_id) on delete cascade
);

create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  trip_id uuid,
  from_user uuid not null references public.profiles (id) on delete restrict,
  to_user uuid not null references public.profiles (id) on delete restrict,
  amount_cents integer not null check (amount_cents > 0 and amount_cents <= 100000000),
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  check (from_user <> to_user),
  foreign key (trip_id, group_id) references public.trips (id, group_id) on delete cascade
);

create index trips_group_idx on public.trips (group_id, created_at desc);
create index expenses_group_idx on public.expenses (group_id, expense_date desc, created_at desc);
create index expenses_trip_idx on public.expenses (trip_id);
create index settlements_group_idx on public.settlements (group_id, created_at desc);

alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_shares enable row level security;
alter table public.settlements enable row level security;

revoke all on public.trips, public.trip_members, public.expenses, public.expense_shares, public.settlements from anon;
revoke insert, update, delete on public.trips, public.trip_members, public.expenses, public.expense_shares, public.settlements from authenticated;
grant delete on public.trips, public.expenses, public.settlements to authenticated;

create policy "trips_select" on public.trips for select to authenticated
  using (public.is_group_member(group_id));
create policy "trip_members_select" on public.trip_members for select to authenticated
  using (public.is_group_member(group_id));
create policy "expenses_select" on public.expenses for select to authenticated
  using (public.is_group_member(group_id));
create policy "expense_shares_select" on public.expense_shares for select to authenticated
  using (public.is_group_member(group_id));
create policy "settlements_select" on public.settlements for select to authenticated
  using (public.is_group_member(group_id));

-- Deleting is allowed for the creator and for organisers.
create policy "trips_delete" on public.trips for delete to authenticated
  using (created_by = (select auth.uid()) or public.is_group_orga(group_id));
create policy "expenses_delete" on public.expenses for delete to authenticated
  using (created_by = (select auth.uid()) or public.is_group_orga(group_id));
create policy "settlements_delete" on public.settlements for delete to authenticated
  using (created_by = (select auth.uid()) or public.is_group_orga(group_id));

-- Creates a trip with its participants. The caller must be a group member and
-- is always part of the trip.
create function public.create_trip(p_group_id uuid, p_name text, p_member_ids uuid[])
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_trip uuid;
  v_ids uuid[];
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if not public.is_group_member(p_group_id) then
    raise exception 'not a member of this group' using errcode = '42501';
  end if;

  select coalesce(array_agg(distinct x), '{}') into v_ids
  from unnest(coalesce(p_member_ids, '{}') || v_user) as x;

  if exists (
    select 1 from unnest(v_ids) as x
    where not exists (
      select 1 from public.group_members m where m.group_id = p_group_id and m.user_id = x
    )
  ) then
    raise exception 'all participants must be group members' using errcode = '22023';
  end if;

  insert into public.trips (group_id, name, created_by)
  values (p_group_id, p_name, v_user)
  returning id into v_trip;

  insert into public.trip_members (trip_id, group_id, user_id)
  select v_trip, p_group_id, x from unnest(v_ids) as x;

  return v_trip;
end;
$$;

-- Creates an expense with explicit shares. p_user_ids and p_amounts are
-- parallel arrays; the shares must add up to the amount exactly. Inside a
-- trip, the payer and everyone with a share must be trip participants.
create function public.create_expense(
  p_group_id uuid,
  p_trip_id uuid,
  p_paid_by uuid,
  p_amount_cents integer,
  p_description text,
  p_expense_date date,
  p_user_ids uuid[],
  p_amounts integer[],
  p_category text default 'allgemein',
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_expense uuid;
  v_count integer := coalesce(array_length(p_user_ids, 1), 0);
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if not public.is_group_member(p_group_id) then
    raise exception 'not a member of this group' using errcode = '42501';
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

  -- Payer and participants must belong to the group (and to the trip, if any).
  if exists (
    select 1 from unnest(p_user_ids || p_paid_by) as x
    where not exists (
      select 1 from public.group_members m where m.group_id = p_group_id and m.user_id = x
    )
  ) then
    raise exception 'all participants must be group members' using errcode = '22023';
  end if;
  if p_trip_id is not null then
    if not exists (select 1 from public.trips t where t.id = p_trip_id and t.group_id = p_group_id) then
      raise exception 'trip not found' using errcode = 'P0002';
    end if;
    if exists (
      select 1 from unnest(p_user_ids || p_paid_by) as x
      where not exists (
        select 1 from public.trip_members tm where tm.trip_id = p_trip_id and tm.user_id = x
      )
    ) then
      raise exception 'all participants must be trip participants' using errcode = '22023';
    end if;
  end if;

  insert into public.expenses (group_id, trip_id, paid_by, amount_cents, description, expense_date, category, note, created_by)
  values (p_group_id, p_trip_id, p_paid_by, p_amount_cents, p_description, coalesce(p_expense_date, current_date),
    coalesce(p_category, 'allgemein'), nullif(trim(p_note), ''), v_user)
  returning id into v_expense;

  insert into public.expense_shares (expense_id, group_id, user_id, share_cents)
  select v_expense, p_group_id, u, a
  from unnest(p_user_ids, p_amounts) as t(u, a);

  return v_expense;
end;
$$;

-- Records a payment between two members ("debt settled"). Only the two
-- people involved or an organiser may record it.
create function public.create_settlement(
  p_group_id uuid,
  p_trip_id uuid,
  p_from_user uuid,
  p_to_user uuid,
  p_amount_cents integer
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_id uuid;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if not public.is_group_member(p_group_id) then
    raise exception 'not a member of this group' using errcode = '42501';
  end if;
  if v_user not in (p_from_user, p_to_user) and not public.is_group_orga(p_group_id) then
    raise exception 'only the people involved can record this payment' using errcode = '42501';
  end if;
  if p_from_user = p_to_user then
    raise exception 'payer and receiver must differ' using errcode = '22023';
  end if;
  if p_amount_cents is null or p_amount_cents <= 0 or p_amount_cents > 100000000 then
    raise exception 'invalid amount' using errcode = '22023';
  end if;
  if exists (
    select 1 from unnest(array[p_from_user, p_to_user]) as x
    where not exists (
      select 1 from public.group_members m where m.group_id = p_group_id and m.user_id = x
    )
  ) then
    raise exception 'all participants must be group members' using errcode = '22023';
  end if;
  if p_trip_id is not null and not exists (
    select 1 from public.trips t where t.id = p_trip_id and t.group_id = p_group_id
  ) then
    raise exception 'trip not found' using errcode = 'P0002';
  end if;

  insert into public.settlements (group_id, trip_id, from_user, to_user, amount_cents, created_by)
  values (p_group_id, p_trip_id, p_from_user, p_to_user, p_amount_cents, v_user)
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.create_trip(uuid, text, uuid[]) from public, anon;
revoke execute on function public.create_expense(uuid, uuid, uuid, integer, text, date, uuid[], integer[], text, text) from public, anon;
revoke execute on function public.create_settlement(uuid, uuid, uuid, uuid, integer) from public, anon;
grant execute on function public.create_trip(uuid, text, uuid[]) to authenticated;
grant execute on function public.create_expense(uuid, uuid, uuid, integer, text, date, uuid[], integer[], text, text) to authenticated;
grant execute on function public.create_settlement(uuid, uuid, uuid, uuid, integer) to authenticated;
