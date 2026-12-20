-- Flip 7 "With a Vengeance" (Brutal mode): a round total may be negative.
-- Allowed range per round is now -100 .. 500.

alter table public.flip7_scores drop constraint flip7_scores_points_check;
alter table public.flip7_scores
  add constraint flip7_scores_points_check check (points between -100 and 500);

create or replace function public.add_flip7_round(p_game_id uuid, p_scores jsonb)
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
    group by s.player_id
    having sum(s.points) >= v_game.target_score
  ) then
    raise exception 'game is already finished' using errcode = 'P0001';
  end if;

  select coalesce(max(round_number), 0) + 1 into v_round
  from public.flip7_rounds where game_id = p_game_id;

  insert into public.flip7_rounds (game_id, group_id, round_number, created_by)
  values (p_game_id, v_game.group_id, v_round, v_user);

  for v_player in
    select id from public.flip7_players where game_id = p_game_id
  loop
    if jsonb_typeof(p_scores -> v_player.id::text) <> 'number'
       or (p_scores ->> v_player.id::text) !~ '^-?[0-9]{1,3}$' then
      raise exception 'invalid score' using errcode = '22023';
    end if;
    v_points := (p_scores ->> v_player.id::text)::integer;

    insert into public.flip7_scores (game_id, group_id, round_number, player_id, points)
    values (p_game_id, v_game.group_id, v_round, v_player.id, v_points);
  end loop;

  return v_round;
end;
$$;
