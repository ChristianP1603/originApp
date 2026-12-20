-- Dutch: RPC behaviour and RLS. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(28);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'anna@example.com', '{"full_name":"Anna"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'ben@example.com',  '{"full_name":"Ben"}'),
  ('00000000-0000-0000-0000-0000000000d1', 'dan@example.com',  '{"full_name":"Dan"}');

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
create temp table g as select public.create_group('Runde') as id;
grant select on g to authenticated;
reset role;
insert into public.group_members (group_id, user_id) select id, '00000000-0000-0000-0000-0000000000b1' from g;

select pg_temp.login('00000000-0000-0000-0000-0000000000d1');
select public.create_group('Fremd');

select pg_temp.login('00000000-0000-0000-0000-0000000000a1');

-- Game setup ---------------------------------------------------------------------
select throws_ok($$ select public.create_dutch_game((select id from g), array['00000000-0000-0000-0000-0000000000a1']::uuid[], '{}'::text[]) $$,
  '22023', null, 'one player is not enough');
select throws_ok($$ select public.create_dutch_game((select id from g), array['00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000d1']::uuid[], '{}'::text[]) $$,
  '22023', null, 'non-members cannot be players');
select throws_ok($$ select public.create_dutch_game((select id from g), array['00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000a1']::uuid[], '{}'::text[]) $$,
  '22023', null, 'duplicate members are rejected');
select throws_ok($$ select public.create_dutch_game((select id from g), array['00000000-0000-0000-0000-0000000000a1']::uuid[], array['Oma','oma ']) $$,
  '23505', null, 'duplicate guest names are rejected (ignoring case and spaces)');
select throws_ok($$ select public.create_dutch_game((select id from g), array['00000000-0000-0000-0000-0000000000a1']::uuid[], array['   ']) $$,
  '23514', null, 'blank guest name is rejected');
select is((select count(*)::int from public.dutch_games), 0, 'failed attempts leave no game behind');

create temp table game as
  select public.create_dutch_game(
    (select id from g),
    array['00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000b1']::uuid[],
    array['Oma Gerda']
  ) as id;
grant select on game to authenticated;

select is((select count(*)::int from public.dutch_players), 3, 'two members and one guest');
select is((select guest_name from public.dutch_players where user_id is null), 'Oma Gerda', 'guest stored by name');

create temp table pl as
  select id, user_id, guest_name from public.dutch_players;
grant select on pl to authenticated;

select throws_ok(
  $$ insert into public.dutch_games (group_id, created_by) select id, '00000000-0000-0000-0000-0000000000a1' from g $$,
  '42501', null, 'no direct inserts into games');
select throws_ok(
  $$ insert into public.dutch_players (game_id, group_id, guest_name, position) select (select id from game), (select id from g), 'Hacker', 9 $$,
  '42501', null, 'no direct inserts into players');

-- Rounds ---------------------------------------------------------------------------
create function pg_temp.scores(a int, b int, c int) returns jsonb language sql as $$
  select jsonb_build_object(
    (select id::text from pl where user_id = '00000000-0000-0000-0000-0000000000a1'), a,
    (select id::text from pl where user_id = '00000000-0000-0000-0000-0000000000b1'), b,
    (select id::text from pl where guest_name = 'Oma Gerda'), c);
$$;
grant execute on function pg_temp.scores(int, int, int) to authenticated;

select is(public.add_dutch_round((select id from game), pg_temp.scores(30, 0, 25)), 1, 'first round gets number 1');

select throws_ok($$ select public.add_dutch_round((select id from game), '{}'::jsonb) $$,
  '22023', null, 'every player needs a score');
select throws_ok($$ select public.add_dutch_round((select id from game), pg_temp.scores(1000, 0, 1)) $$,
  '22023', null, 'scores with more than three digits are rejected');
select throws_ok($$ select public.add_dutch_round((select id from game), pg_temp.scores(1, -1000, 1)) $$,
  '22023', null, 'negative scores with more than three digits are rejected');
select throws_ok($$ select public.add_dutch_round((select id from game),
  (pg_temp.scores(1, 0, 1) || jsonb_build_object((select id::text from pl where guest_name = 'Oma Gerda'), '7'))) $$,
  '22023', null, 'string scores are rejected');
select is((select count(*)::int from public.dutch_rounds), 1, 'failed attempts leave no partial round');

select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select is(public.add_dutch_round((select id from game), pg_temp.scores(10, 20, -8)), 2, 'any group member can add a round');

-- Player a reaches 30 + 10 + 10 = 50 in the next round ----------------------------------
select lives_ok($$ select public.add_dutch_round((select id from game), pg_temp.scores(10, 0, 5)) $$, 'round that reaches the target is accepted');
select throws_ok($$ select public.add_dutch_round((select id from game), pg_temp.scores(1, 1, 1)) $$,
  'P0001', null, 'no rounds after the target was reached');

select lives_ok($$ select public.delete_last_dutch_round((select id from game)) $$, 'last round can be undone');
select lives_ok($$ select public.add_dutch_round((select id from game), pg_temp.scores(5, 5, 5)) $$, 'game continues after undo');

-- Correcting the last round -----------------------------------------------------------
select is(public.replace_last_dutch_round((select id from game), pg_temp.scores(7, 8, 9)), 3, 'last round is replaced by a corrected one');
select is((select sum(points)::int from public.dutch_scores where round_number = 3), 24, 'corrected scores are stored');
select throws_ok($$ select public.replace_last_dutch_round((select id from game), pg_temp.scores(1000, 0, 0)) $$,
  '22023', null, 'invalid correction is rejected');

-- Outsider -------------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000d1');
select is((select count(*)::int from public.dutch_games) + (select count(*)::int from public.dutch_scores) + (select count(*)::int from public.dutch_players), 0, 'outsider sees nothing');
select throws_ok($$ select public.add_dutch_round((select id from game), '{}'::jsonb) $$,
  'P0002', null, 'outsider cannot add rounds');

-- Delete: creator or admin only ------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
delete from public.dutch_games;
select is((select count(*)::int from public.dutch_games), 1, 'plain member cannot delete the game');

select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
delete from public.dutch_games;
select is((select count(*)::int from public.dutch_games), 0, 'creator can delete the game');

select * from finish();
rollback;
