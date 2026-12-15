-- Role management. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a4', 'anna@example.com', '{"full_name":"Anna"}'),
  ('00000000-0000-0000-0000-0000000000b4', 'ben@example.com',  '{"full_name":"Ben"}'),
  ('00000000-0000-0000-0000-0000000000c4', 'carla@example.com','{"full_name":"Carla"}');

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

select pg_temp.login('00000000-0000-0000-0000-0000000000a4');
create temp table g as select public.create_group('Runde') as id;
grant select on g to authenticated;
reset role;
insert into public.group_members (group_id, user_id) select id, '00000000-0000-0000-0000-0000000000b4' from g;
insert into public.group_members (group_id, user_id) select id, '00000000-0000-0000-0000-0000000000c4' from g;

-- The owner assigns the role
select pg_temp.login('00000000-0000-0000-0000-0000000000a4');
select lives_ok($$ select public.set_member_role((select id from g), '00000000-0000-0000-0000-0000000000b4', 'orga') $$, 'owner makes a member orga');
select is((select role::text from public.group_members where user_id = '00000000-0000-0000-0000-0000000000b4'), 'orga', 'role is stored');
select throws_ok($$ select public.set_member_role((select id from g), '00000000-0000-0000-0000-0000000000b4', 'owner') $$, '22023', null, 'owner role cannot be assigned');
select throws_ok($$ select public.set_member_role((select id from g), '00000000-0000-0000-0000-0000000000a4', 'member') $$, '22023', null, 'the owner cannot be demoted');

-- An orga cannot assign roles
select pg_temp.login('00000000-0000-0000-0000-0000000000b4');
select throws_ok($$ select public.set_member_role((select id from g), '00000000-0000-0000-0000-0000000000c4', 'orga') $$, '42501', null, 'orga cannot assign roles');

-- A plain member cannot assign roles or promote themselves
select pg_temp.login('00000000-0000-0000-0000-0000000000c4');
select throws_ok($$ select public.set_member_role((select id from g), '00000000-0000-0000-0000-0000000000c4', 'orga') $$, '42501', null, 'member cannot promote themselves');
select throws_ok($$ update public.group_members set role = 'owner' where user_id = '00000000-0000-0000-0000-0000000000c4' $$, '42501', null, 'direct role updates are not allowed');

-- Orga is a role that can be removed by the owner
select pg_temp.login('00000000-0000-0000-0000-0000000000a4');
delete from public.group_members where user_id = '00000000-0000-0000-0000-0000000000b4';
select is((select count(*)::int from public.group_members where user_id = '00000000-0000-0000-0000-0000000000b4'), 0, 'owner can remove an orga');

select * from finish();
rollback;
