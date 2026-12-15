-- Edge cases for invites, group names, Flip 7 scores and polls.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a8', 'anna@example.com', '{"full_name":"Anna"}'),
  ('00000000-0000-0000-0000-0000000000b8', 'ben@example.com',  '{"full_name":"Ben"}'),
  ('00000000-0000-0000-0000-0000000000d8', 'dan@example.com',  '{"full_name":"Dan"}');

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

select pg_temp.login('00000000-0000-0000-0000-0000000000a8');
create temp table g as select public.create_group('Runde') as id;
grant select on g to authenticated;
reset role;
insert into public.group_members (group_id, user_id) select id, '00000000-0000-0000-0000-0000000000b8' from g;

-- Group names ----------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a8');
select throws_ok($$ select public.create_group('   ') $$, '23514', null, 'blank group name is rejected');
select throws_ok($$ select public.create_group(repeat('a', 81)) $$, '23514', null, 'group name over 80 characters is rejected');
select lives_ok($$ select public.create_group(repeat('ä', 80)) $$, 'group name with exactly 80 characters is accepted');

-- Invites: expired and invalid lifetimes -----------------------------------------------
reset role;
insert into public.group_invites (group_id, created_by, created_at, expires_at)
  select id, '00000000-0000-0000-0000-0000000000a8', now() - interval '10 days', now() - interval '1 day' from g;
create temp table expired as select token from public.group_invites where expires_at < now();
grant select on expired to authenticated;

select throws_ok(
  $$ insert into public.group_invites (group_id, created_by, created_at, expires_at)
     select id, '00000000-0000-0000-0000-0000000000a8', now(), now() - interval '1 hour' from g $$,
  '23514', null, 'an invite cannot expire before it was created');

select pg_temp.login('00000000-0000-0000-0000-0000000000d8');
select throws_ok($$ select public.accept_invite((select token from expired)) $$, 'P0002', null, 'expired invite cannot be accepted');
select is((select count(*)::int from public.get_invite_preview((select token from expired))), 0, 'expired invite shows no preview');
select throws_ok($$ select public.accept_invite('') $$, 'P0002', null, 'empty token is rejected');
select is((select count(*)::int from public.group_members where user_id = '00000000-0000-0000-0000-0000000000d8'), 0, 'rejected invites do not add a member');

-- Flip 7: unusual scores ---------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000a8');
create temp table game as
  select public.create_flip7_game(
    (select id from g),
    array['00000000-0000-0000-0000-0000000000a8','00000000-0000-0000-0000-0000000000b8']::uuid[],
    '{}'::text[]
  ) as id;
grant select on game to authenticated;
create temp table pl as select id, user_id from public.flip7_players;
grant select on pl to authenticated;

create function pg_temp.sc(a jsonb, b jsonb) returns jsonb language sql as $$
  select jsonb_build_object(
    (select id::text from pl where user_id = '00000000-0000-0000-0000-0000000000a8'), a,
    (select id::text from pl where user_id = '00000000-0000-0000-0000-0000000000b8'), b);
$$;
grant execute on function pg_temp.sc(jsonb, jsonb) to authenticated;

select throws_ok($$ select public.add_flip7_round((select id from game), pg_temp.sc('1.5', '0')) $$, '22023', null, 'decimal points are rejected');
select throws_ok($$ select public.add_flip7_round((select id from game), pg_temp.sc('"5"', '0')) $$, '22023', null, 'points as text are rejected');
select throws_ok($$ select public.add_flip7_round((select id from game), pg_temp.sc('null', '0')) $$, '22023', null, 'null points are rejected');
select throws_ok($$ select public.add_flip7_round((select id from game), pg_temp.sc('501', '0')) $$, '23514', null, '501 points are rejected');
select lives_ok($$ select public.add_flip7_round((select id from game), pg_temp.sc('500', '0')) $$, '500 points are accepted and finish the game');
select is((select count(*)::int from public.flip7_rounds), 1, 'rejected rounds leave nothing behind');

-- Flip 7: game setup limits --------------------------------------------------------------
select throws_ok(
  $$ select public.create_flip7_game((select id from g), '{}'::uuid[], (select array_agg('Gast ' || i) from generate_series(1, 13) i)) $$,
  '22023', null, '13 players are rejected');
select throws_ok(
  $$ select public.create_flip7_game((select id from g), '{}'::uuid[], array['Anna', repeat('x', 41)]) $$,
  '23514', null, 'guest names over 40 characters are rejected');
select throws_ok(
  $$ select public.create_flip7_game((select id from g), '{}'::uuid[], array['Anna', 'Ben'], 49) $$,
  '23514', null, 'target score below 50 is rejected');

-- Polls ------------------------------------------------------------------------------------------
select throws_ok(
  $$ select public.create_poll((select id from g), 'Zu viele', false, (select array_agg('O' || i) from generate_series(1, 11) i)) $$,
  '22023', null, 'a poll with 11 options is rejected');

select * from finish();
rollback;
