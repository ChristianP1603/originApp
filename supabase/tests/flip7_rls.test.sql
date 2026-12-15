-- Flip 7: RPC behaviour and RLS. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'anna@example.com', '{"full_name":"Anna"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'ben@example.com',  '{"full_name":"Ben"}'),
  ('00000000-0000-0000-0000-0000000000c1', 'carla@example.com','{"full_name":"Carla"}'),
  ('00000000-0000-0000-0000-0000000000d1', 'dan@example.com',  '{"full_name":"Dan"}');

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

-- Group with Anna (owner), Ben, Carla. Dan is an outsider with his own group.
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
create temp table g as select public.create_group('Runde') as id;
grant select on g to authenticated;
reset role;
insert into public.group_members (group_id, user_id) select id, '00000000-0000-0000-0000-0000000000b1' from g;
insert into public.group_members (group_id, user_id) select id, '00000000-0000-0000-0000-0000000000c1' from g;

select pg_temp.login('00000000-0000-0000-0000-0000000000d1');
select public.create_group('Fremd');

-- Anna creates a game ------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');

select throws_ok(
  $$ select public.create_flip7_game((select id from g), array['00000000-0000-0000-0000-0000000000a1']::uuid[]) $$,
  '22023', null, 'game needs at least two players');

select throws_ok(
  $$ select public.create_flip7_game((select id from g), array['00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000d1']::uuid[]) $$,
  '22023', null, 'non-members cannot be players');

select throws_ok(
  $$ select public.create_flip7_game((select id from g), array['00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000a1']::uuid[]) $$,
  '22023', null, 'duplicate players are rejected');

create temp table game as
  select public.create_flip7_game(
    (select id from g),
    array['00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-0000000000c1']::uuid[]
  ) as id;
grant select on game to authenticated;

select is((select count(*)::int from public.flip7_players), 3, 'three players stored');

select throws_ok(
  $$ insert into public.flip7_games (group_id, created_by) select id, '00000000-0000-0000-0000-0000000000a1' from g $$,
  '42501', null, 'no direct inserts into games');

-- Rounds ---------------------------------------------------------------------
select is(
  public.add_flip7_round((select id from game),
    '{"00000000-0000-0000-0000-0000000000a1": 30, "00000000-0000-0000-0000-0000000000b1": 0, "00000000-0000-0000-0000-0000000000c1": 25}'::jsonb),
  1, 'first round gets number 1');

select throws_ok(
  $$ select public.add_flip7_round((select id from game), '{"00000000-0000-0000-0000-0000000000a1": 30}'::jsonb) $$,
  '22023', null, 'every player needs a score');

select throws_ok(
  $$ select public.add_flip7_round((select id from game),
    '{"00000000-0000-0000-0000-0000000000a1": -5, "00000000-0000-0000-0000-0000000000b1": 0, "00000000-0000-0000-0000-0000000000c1": 1}'::jsonb) $$,
  '22023', null, 'negative scores are rejected');

select throws_ok(
  $$ select public.add_flip7_round((select id from game),
    '{"00000000-0000-0000-0000-0000000000a1": 1.5, "00000000-0000-0000-0000-0000000000b1": 0, "00000000-0000-0000-0000-0000000000c1": 1}'::jsonb) $$,
  '22023', null, 'fractional scores are rejected');

select throws_ok(
  $$ select public.add_flip7_round((select id from game),
    '{"00000000-0000-0000-0000-0000000000a1": "7", "00000000-0000-0000-0000-0000000000b1": 0, "00000000-0000-0000-0000-0000000000c1": 1}'::jsonb) $$,
  '22023', null, 'string scores are rejected');

select is((select count(*)::int from public.flip7_rounds), 1, 'failed attempts leave no partial round');

-- Ben (a member, not a player) can also add rounds ------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select is(
  public.add_flip7_round((select id from game),
    '{"00000000-0000-0000-0000-0000000000a1": 170, "00000000-0000-0000-0000-0000000000b1": 20, "00000000-0000-0000-0000-0000000000c1": 0}'::jsonb),
  2, 'any group member can add a round');

-- Anna now has 200 -> finished ------------------------------------------------
select throws_ok(
  $$ select public.add_flip7_round((select id from game),
    '{"00000000-0000-0000-0000-0000000000a1": 1, "00000000-0000-0000-0000-0000000000b1": 1, "00000000-0000-0000-0000-0000000000c1": 1}'::jsonb) $$,
  'P0001', null, 'no rounds after the target was reached');

-- Undo reopens the game -------------------------------------------------------
select lives_ok($$ select public.delete_last_flip7_round((select id from game)) $$, 'last round can be undone');
select is((select count(*)::int from public.flip7_scores), 3, 'scores of the undone round are gone');
select lives_ok(
  $$ select public.add_flip7_round((select id from game),
    '{"00000000-0000-0000-0000-0000000000a1": 5, "00000000-0000-0000-0000-0000000000b1": 5, "00000000-0000-0000-0000-0000000000c1": 5}'::jsonb) $$,
  'game continues after undo');

-- Outsider ---------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000d1');
select is((select count(*)::int from public.flip7_games), 0, 'outsider sees no games');
select is((select count(*)::int from public.flip7_scores), 0, 'outsider sees no scores');
select throws_ok(
  $$ select public.add_flip7_round((select id from game), '{}'::jsonb) $$,
  'P0002', null, 'outsider cannot add rounds');
select throws_ok(
  $$ select public.delete_last_flip7_round((select id from game)) $$,
  'P0002', null, 'outsider cannot undo rounds');

-- Delete: creator or admin only ------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000c1');
delete from public.flip7_games;
select is((select count(*)::int from public.flip7_games), 1, 'plain member cannot delete the game');

select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
delete from public.flip7_games;
select is((select count(*)::int from public.flip7_games), 0, 'creator can delete the game');

select * from finish();
rollback;
