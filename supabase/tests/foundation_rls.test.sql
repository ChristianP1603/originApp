-- RLS tests for profiles, groups, memberships and invites.
-- Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;

select plan(27);

-- Test users ---------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'anna@example.com',  '{"full_name":"Anna"}'),
  ('00000000-0000-0000-0000-00000000000b', 'ben@example.com',   '{"full_name":"Ben"}'),
  ('00000000-0000-0000-0000-00000000000c', 'carla@example.com', '{}');

select is(
  (select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000c'),
  'carla',
  'profile falls back to the e-mail local part'
);

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

-- Anna creates a group -----------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-00000000000a');
select lives_ok($$ select public.create_group('Originals') $$, 'member can create a group');

create temp table ids as select id as group_id from public.groups where name = 'Originals';
grant select on ids to authenticated;

select is((select count(*)::int from public.groups), 1, 'creator sees the group');
select is(
  (select role::text from public.group_members where user_id = '00000000-0000-0000-0000-00000000000a'),
  'owner', 'creator is owner');

select throws_ok(
  $$ insert into public.groups (name, created_by) values ('Direct', '00000000-0000-0000-0000-00000000000a') $$,
  '42501', null, 'groups cannot be inserted directly');

select throws_ok(
  $$ insert into public.group_members (group_id, user_id, role) select group_id, '00000000-0000-0000-0000-00000000000b', 'member' from ids $$,
  '42501', null, 'members cannot be added directly');

select throws_ok(
  $$ insert into public.group_invites (group_id, created_by, token) select group_id, '00000000-0000-0000-0000-00000000000a', 'chosen' from ids $$,
  '42501', null, 'clients cannot choose invite tokens');

select lives_ok(
  $$ insert into public.group_invites (group_id, created_by) select group_id, '00000000-0000-0000-0000-00000000000a' from ids $$,
  'admin can create an invite');

select throws_ok(
  $$ insert into public.group_invites (group_id, created_by, expires_at) select group_id, '00000000-0000-0000-0000-00000000000a', now() + interval '90 days' from ids $$,
  '23514', null, 'invites live at most 30 days');

reset role;
create temp table tok as select token from public.group_invites limit 1;
grant select on tok to authenticated;

-- Ben is not a member yet -------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-00000000000b');
select is((select count(*)::int from public.groups), 0, 'outsider sees no groups');
select is((select count(*)::int from public.group_members), 0, 'outsider sees no memberships');
select is((select count(*)::int from public.group_invites), 0, 'outsider sees no invites');
select is((select count(*)::int from public.profiles), 1, 'outsider sees only own profile');
select is(public.is_group_member((select group_id from ids)), false, 'outsider is not a member');

select throws_ok($$ select public.accept_invite('wrong-token') $$, 'P0002', null, 'invalid token is rejected');
select is((select count(*)::int from public.get_invite_preview('wrong-token')), 0, 'invalid token gives no preview');
select is((select group_name from public.get_invite_preview((select token from tok))), 'Originals', 'valid token shows group name');

select lives_ok($$ select public.accept_invite((select token from tok)) $$, 'valid token joins the group');
select lives_ok($$ select public.accept_invite((select token from tok)) $$, 'accepting twice is harmless');
select is((select count(*)::int from public.groups), 1, 'new member sees the group');
select is((select count(*)::int from public.profiles), 2, 'new member sees group mates');
select is((select count(*)::int from public.group_invites), 0, 'plain member cannot see invites');

select throws_ok(
  $$ update public.group_members set role = 'admin' where user_id = '00000000-0000-0000-0000-00000000000b' $$,
  '42501', null, 'members cannot promote themselves');

update public.groups set name = 'Hijacked';
select is((select name from public.groups), 'Originals', 'plain member cannot rename the group');

update public.profiles set display_name = 'Hacked' where id = '00000000-0000-0000-0000-00000000000a';
reset role;
select is((select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000a'), 'Anna', 'cannot edit another profile');

-- Expired and revoked invites ------------------------------------------------
update public.group_invites set revoked_at = now();
select pg_temp.login('00000000-0000-0000-0000-00000000000c');
select throws_ok($$ select public.accept_invite((select token from tok)) $$, 'P0002', null, 'revoked token is rejected');

-- Anonymous ---------------------------------------------------------------
reset role;
set local role anon;
select throws_ok($$ select count(*) from public.groups $$, '42501', null, 'anon has no table access');

select * from finish();
rollback;
