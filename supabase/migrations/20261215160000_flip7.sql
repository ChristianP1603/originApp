-- Flip 7 score tracker: games, players, rounds and per-round scores.
--
-- Only raw round totals are stored. Totals, winners and statistics are
-- always derived from them. All writes go through the RPCs below, which
-- check membership and keep a game consistent in one transaction.

create table public.flip7_games (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete restrict,
  target_score integer not null default 200 check (target_score between 50 and 1000),
  created_at timestamptz not null default now(),
  unique (id, group_id)
);

create index flip7_games_group_idx on public.flip7_games (group_id, created_at desc);

create table public.flip7_players (
  game_id uuid not null,
  group_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete restrict,
  position smallint not null check (position >= 0),
  primary key (game_id, user_id),
  unique (game_id, position),
  foreign key (game_id, group_id)
    references public.flip7_games (id, group_id) on delete cascade
);

create table public.flip7_rounds (
  game_id uuid not null,
  group_id uuid not null,
  round_number integer not null check (round_number >= 1),
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (game_id, round_number),
  foreign key (game_id, group_id)
    references public.flip7_games (id, group_id) on delete cascade
);

create table public.flip7_scores (
  game_id uuid not null,
  group_id uuid not null,
  round_number integer not null,
  user_id uuid not null,
  points integer not null check (points between 0 and 500),
  primary key (game_id, round_number, user_id),
  foreign key (game_id, round_number)
    references public.flip7_rounds (game_id, round_number) on delete cascade,
  foreign key (game_id, user_id)
    references public.flip7_players (game_id, user_id) on delete cascade,
  foreign key (game_id, group_id)
    references public.flip7_games (id, group_id) on delete cascade
);

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------

-- Is the given user a member of the group? (Used to validate players.)
create function public.is_member_of_group(p_group_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members m
    where m.group_id = p_group_id and m.user_id = p_user_id
  );
$$;

create function public.create_flip7_game(
  p_group_id uuid,
  p_player_ids uuid[],
  p_target_score integer default 200
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_game_id uuid;
  v_count integer;
  v_pid uuid;
  v_pos smallint := 0;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if not public.is_group_member(p_group_id) then
    raise exception 'not a member of this group' using errcode = '42501';
  end if;

  v_count := coalesce(array_length(p_player_ids, 1), 0);
  if v_count < 2 or v_count > 12 then
    raise exception 'a game needs between 2 and 12 players' using errcode = '22023';
  end if;
  if (select count(distinct x) from unnest(p_player_ids) x) <> v_count then
    raise exception 'duplicate players' using errcode = '22023';
  end if;

  insert into public.flip7_games (group_id, created_by, target_score)
  values (p_group_id, v_user, p_target_score)
  returning id into v_game_id;

  foreach v_pid in array p_player_ids loop
    if not public.is_member_of_group(p_group_id, v_pid) then
      raise exception 'player is not a group member' using errcode = '22023';
    end if;
    insert into public.flip7_players (game_id, group_id, user_id, position)
    values (v_game_id, p_group_id, v_pid, v_pos);
    v_pos := v_pos + 1;
  end loop;

  return v_game_id;
end;
$$;

-- p_scores: JSON object {"<user id>": points, ...} with exactly one entry
-- per player. Refused once somebody has reached the target score.
create function public.add_flip7_round(p_game_id uuid, p_scores jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_game public.flip7_games;
  v_round integer;
  v_player record;
  v_points integer;
  v_player_count integer;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  -- Lock the game so concurrent rounds are serialised.
  select * into v_game from public.flip7_games where id = p_game_id for update;
  if not found or not public.is_group_member(v_game.group_id) then
    raise exception 'game not found' using errcode = 'P0002';
  end if;

  if jsonb_typeof(p_scores) <> 'object' then
    raise exception 'scores must be an object' using errcode = '22023';
  end if;

  select count(*) into v_player_count from public.flip7_players where game_id = p_game_id;
  if (select count(*) from jsonb_object_keys(p_scores)) <> v_player_count then
    raise exception 'one score per player required' using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.flip7_scores s
    where s.game_id = p_game_id
    group by s.user_id
    having sum(s.points) >= v_game.target_score
  ) then
    raise exception 'game is already finished' using errcode = 'P0001';
  end if;

  select coalesce(max(round_number), 0) + 1 into v_round
  from public.flip7_rounds where game_id = p_game_id;

  insert into public.flip7_rounds (game_id, group_id, round_number, created_by)
  values (p_game_id, v_game.group_id, v_round, v_user);

  for v_player in
    select user_id from public.flip7_players where game_id = p_game_id
  loop
    if jsonb_typeof(p_scores -> v_player.user_id::text) <> 'number' then
      raise exception 'invalid score' using errcode = '22023';
    end if;
    if (p_scores ->> v_player.user_id::text) !~ '^[0-9]{1,3}$' then
      raise exception 'invalid score' using errcode = '22023';
    end if;
    v_points := (p_scores ->> v_player.user_id::text)::integer;

    insert into public.flip7_scores (game_id, group_id, round_number, user_id, points)
    values (p_game_id, v_game.group_id, v_round, v_player.user_id, v_points);
  end loop;

  return v_round;
end;
$$;

-- Undo: removes the most recent round.
create function public.delete_last_flip7_round(p_game_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group uuid;
begin
  select group_id into v_group from public.flip7_games where id = p_game_id for update;
  if not found or not public.is_group_member(v_group) then
    raise exception 'game not found' using errcode = 'P0002';
  end if;

  delete from public.flip7_rounds
  where game_id = p_game_id
    and round_number = (
      select max(round_number) from public.flip7_rounds where game_id = p_game_id
    );
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges and RLS
-- ---------------------------------------------------------------------------

revoke all on public.flip7_games, public.flip7_players, public.flip7_rounds, public.flip7_scores from anon;
revoke insert, update on public.flip7_games, public.flip7_players, public.flip7_rounds, public.flip7_scores from authenticated;
revoke delete on public.flip7_players, public.flip7_rounds, public.flip7_scores from authenticated;

revoke execute on function public.is_member_of_group(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.create_flip7_game(uuid, uuid[], integer) from public, anon;
revoke execute on function public.add_flip7_round(uuid, jsonb) from public, anon;
revoke execute on function public.delete_last_flip7_round(uuid) from public, anon;
grant execute on function public.create_flip7_game(uuid, uuid[], integer) to authenticated;
grant execute on function public.add_flip7_round(uuid, jsonb) to authenticated;
grant execute on function public.delete_last_flip7_round(uuid) to authenticated;

alter table public.flip7_games enable row level security;
alter table public.flip7_players enable row level security;
alter table public.flip7_rounds enable row level security;
alter table public.flip7_scores enable row level security;

create policy "flip7_games_select_members" on public.flip7_games
  for select to authenticated using (public.is_group_member(group_id));
create policy "flip7_players_select_members" on public.flip7_players
  for select to authenticated using (public.is_group_member(group_id));
create policy "flip7_rounds_select_members" on public.flip7_rounds
  for select to authenticated using (public.is_group_member(group_id));
create policy "flip7_scores_select_members" on public.flip7_scores
  for select to authenticated using (public.is_group_member(group_id));

-- Deleting a whole game: its creator or a group admin.
create policy "flip7_games_delete_creator_or_admin" on public.flip7_games
  for delete to authenticated
  using (
    public.is_group_member(group_id)
    and (created_by = (select auth.uid()) or public.is_group_admin(group_id))
  );
