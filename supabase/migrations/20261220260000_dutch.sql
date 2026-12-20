-- Dutch score tracker: games, players, rounds and per-round scores.
--
-- Same structure as Flip 7 (members and guests as players, all writes via
-- RPCs), with these differences:
-- - the LOWEST total wins and the game ends after the round in which a
--   player reaches the target score (50 by default),
-- - a round total may be negative (-100 .. 100).
-- Only raw round totals are stored; totals and winners are derived.

create table public.dutch_games (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete restrict,
  target_score integer not null default 50 check (target_score between 10 and 500),
  created_at timestamptz not null default now(),
  unique (id, group_id)
);

create index dutch_games_group_idx on public.dutch_games (group_id, created_at desc);

create table public.dutch_players (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null,
  group_id uuid not null,
  user_id uuid references public.profiles (id) on delete restrict,
  guest_name text check (guest_name is null or char_length(trim(guest_name)) between 1 and 40),
  position smallint not null check (position >= 0),
  check ((user_id is null) <> (guest_name is null)),
  unique (game_id, id),
  unique (game_id, user_id),
  unique (game_id, position),
  foreign key (game_id, group_id)
    references public.dutch_games (id, group_id) on delete cascade
);

-- Guest names are unique within a game, ignoring case.
create unique index dutch_players_guest_name_idx
  on public.dutch_players (game_id, lower(trim(guest_name)))
  where guest_name is not null;

create table public.dutch_rounds (
  game_id uuid not null,
  group_id uuid not null,
  round_number integer not null check (round_number >= 1),
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (game_id, round_number),
  foreign key (game_id, group_id)
    references public.dutch_games (id, group_id) on delete cascade
);

create table public.dutch_scores (
  game_id uuid not null,
  group_id uuid not null,
  round_number integer not null,
  player_id uuid not null,
  points integer not null check (points between -100 and 100),
  primary key (game_id, round_number, player_id),
  foreign key (game_id, round_number)
    references public.dutch_rounds (game_id, round_number) on delete cascade,
  foreign key (game_id, player_id)
    references public.dutch_players (game_id, id) on delete cascade,
  foreign key (game_id, group_id)
    references public.dutch_games (id, group_id) on delete cascade
);

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------

-- p_member_ids: group members taking part. p_guest_names: guests by name.
-- Between 2 and 12 players in total.
create function public.create_dutch_game(
  p_group_id uuid,
  p_member_ids uuid[],
  p_guest_names text[],
  p_target_score integer default 50
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_game_id uuid;
  v_members uuid[] := coalesce(p_member_ids, '{}');
  v_guests text[] := coalesce(p_guest_names, '{}');
  v_total integer;
  v_id uuid;
  v_name text;
  v_pos smallint := 0;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if not public.is_group_member(p_group_id) then
    raise exception 'not a member of this group' using errcode = '42501';
  end if;

  v_total := coalesce(array_length(v_members, 1), 0) + coalesce(array_length(v_guests, 1), 0);
  if v_total < 2 or v_total > 12 then
    raise exception 'a game needs between 2 and 12 players' using errcode = '22023';
  end if;
  if (select count(distinct x) from unnest(v_members) x) <> coalesce(array_length(v_members, 1), 0) then
    raise exception 'duplicate players' using errcode = '22023';
  end if;

  insert into public.dutch_games (group_id, created_by, target_score)
  values (p_group_id, v_user, p_target_score)
  returning id into v_game_id;

  foreach v_id in array v_members loop
    if not public.is_member_of_group(p_group_id, v_id) then
      raise exception 'player is not a group member' using errcode = '22023';
    end if;
    insert into public.dutch_players (game_id, group_id, user_id, position)
    values (v_game_id, p_group_id, v_id, v_pos);
    v_pos := v_pos + 1;
  end loop;

  foreach v_name in array v_guests loop
    -- A duplicate guest name violates dutch_players_guest_name_idx (23505).
    insert into public.dutch_players (game_id, group_id, guest_name, position)
    values (v_game_id, p_group_id, trim(v_name), v_pos);
    v_pos := v_pos + 1;
  end loop;

  return v_game_id;
end;
$$;

-- p_scores: JSON object {"<player id>": points, ...}, one entry per player.
-- Refused once somebody has reached the target score.
create function public.add_dutch_round(p_game_id uuid, p_scores jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_game public.dutch_games;
  v_round integer;
  v_player record;
  v_points integer;
  v_player_count integer;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  -- Lock the game so concurrent rounds are serialised.
  select * into v_game from public.dutch_games where id = p_game_id for update;
  if not found or not public.is_group_member(v_game.group_id) then
    raise exception 'game not found' using errcode = 'P0002';
  end if;

  if jsonb_typeof(p_scores) <> 'object' then
    raise exception 'scores must be an object' using errcode = '22023';
  end if;

  select count(*) into v_player_count from public.dutch_players where game_id = p_game_id;
  if (select count(*) from jsonb_object_keys(p_scores)) <> v_player_count then
    raise exception 'one score per player required' using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.dutch_scores s
    where s.game_id = p_game_id
    group by s.player_id
    having sum(s.points) >= v_game.target_score
  ) then
    raise exception 'game is already finished' using errcode = 'P0001';
  end if;

  select coalesce(max(round_number), 0) + 1 into v_round
  from public.dutch_rounds where game_id = p_game_id;

  insert into public.dutch_rounds (game_id, group_id, round_number, created_by)
  values (p_game_id, v_game.group_id, v_round, v_user);

  for v_player in
    select id from public.dutch_players where game_id = p_game_id
  loop
    if jsonb_typeof(p_scores -> v_player.id::text) <> 'number'
       or (p_scores ->> v_player.id::text) !~ '^-?[0-9]{1,3}$' then
      raise exception 'invalid score' using errcode = '22023';
    end if;
    v_points := (p_scores ->> v_player.id::text)::integer;

    insert into public.dutch_scores (game_id, group_id, round_number, player_id, points)
    values (p_game_id, v_game.group_id, v_round, v_player.id, v_points);
  end loop;

  return v_round;
end;
$$;

-- Undo: removes the most recent round.
create function public.delete_last_dutch_round(p_game_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group uuid;
begin
  select group_id into v_group from public.dutch_games where id = p_game_id for update;
  if not found or not public.is_group_member(v_group) then
    raise exception 'game not found' using errcode = 'P0002';
  end if;

  delete from public.dutch_rounds
  where game_id = p_game_id
    and round_number = (
      select max(round_number) from public.dutch_rounds where game_id = p_game_id
    );
end;
$$;

-- Correct the most recent round in one step (delete + re-add in a single
-- transaction, so a failed correction never loses the old round).
create function public.replace_last_dutch_round(p_game_id uuid, p_scores jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.delete_last_dutch_round(p_game_id);
  return public.add_dutch_round(p_game_id, p_scores);
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges and RLS
-- ---------------------------------------------------------------------------

revoke all on public.dutch_games, public.dutch_players, public.dutch_rounds, public.dutch_scores from anon;
revoke insert, update on public.dutch_games, public.dutch_players, public.dutch_rounds, public.dutch_scores from authenticated;
revoke delete on public.dutch_players, public.dutch_rounds, public.dutch_scores from authenticated;

revoke execute on function public.create_dutch_game(uuid, uuid[], text[], integer) from public, anon;
revoke execute on function public.add_dutch_round(uuid, jsonb) from public, anon;
revoke execute on function public.delete_last_dutch_round(uuid) from public, anon;
revoke execute on function public.replace_last_dutch_round(uuid, jsonb) from public, anon;
grant execute on function public.create_dutch_game(uuid, uuid[], text[], integer) to authenticated;
grant execute on function public.add_dutch_round(uuid, jsonb) to authenticated;
grant execute on function public.delete_last_dutch_round(uuid) to authenticated;
grant execute on function public.replace_last_dutch_round(uuid, jsonb) to authenticated;

alter table public.dutch_games enable row level security;
alter table public.dutch_players enable row level security;
alter table public.dutch_rounds enable row level security;
alter table public.dutch_scores enable row level security;

create policy "dutch_games_select_members" on public.dutch_games
  for select to authenticated using (public.is_group_member(group_id));
create policy "dutch_players_select_members" on public.dutch_players
  for select to authenticated using (public.is_group_member(group_id));
create policy "dutch_rounds_select_members" on public.dutch_rounds
  for select to authenticated using (public.is_group_member(group_id));
create policy "dutch_scores_select_members" on public.dutch_scores
  for select to authenticated using (public.is_group_member(group_id));

-- Deleting a whole game: its creator or a group admin.
create policy "dutch_games_delete_creator_or_admin" on public.dutch_games
  for delete to authenticated
  using (
    public.is_group_member(group_id)
    and (created_by = (select auth.uid()) or public.is_group_admin(group_id))
  );
