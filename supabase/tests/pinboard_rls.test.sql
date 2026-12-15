-- Pinboard RLS. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a6', 'anna@example.com', '{"full_name":"Anna"}'),
  ('00000000-0000-0000-0000-0000000000b6', 'ben@example.com',  '{"full_name":"Ben"}'),
  ('00000000-0000-0000-0000-0000000000c6', 'carla@example.com','{"full_name":"Carla"}'),
  ('00000000-0000-0000-0000-0000000000d6', 'dan@example.com',  '{"full_name":"Dan"}');

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

-- Anna owns the group, Ben is orga, Carla a plain member, Dan an outsider.
select pg_temp.login('00000000-0000-0000-0000-0000000000a6');
create temp table g as select public.create_group('Runde') as id;
grant select on g to authenticated;
reset role;
insert into public.group_members (group_id, user_id, role) select id, '00000000-0000-0000-0000-0000000000b6', 'orga' from g;
insert into public.group_members (group_id, user_id) select id, '00000000-0000-0000-0000-0000000000c6' from g;

-- Ben (orga) can post, but not in the name of somebody else
select pg_temp.login('00000000-0000-0000-0000-0000000000b6');
select lives_ok($$ insert into public.pinboard_posts (group_id, author_id, title, body)
  select id, '00000000-0000-0000-0000-0000000000b6', 'Skitrip', 'Packliste folgt' from g $$, 'orga can post');
select throws_ok($$ insert into public.pinboard_posts (group_id, author_id, title)
  select id, '00000000-0000-0000-0000-0000000000a6', 'Fremd' from g $$, '42501', null, 'cannot post as somebody else');
select throws_ok($$ insert into public.pinboard_posts (group_id, author_id, title)
  select id, '00000000-0000-0000-0000-0000000000b6', '   ' from g $$, '23514', null, 'title must not be blank');

-- Carla (member) reads but cannot write
select pg_temp.login('00000000-0000-0000-0000-0000000000c6');
select is((select count(*)::int from public.pinboard_posts), 1, 'members can read posts');
select throws_ok($$ insert into public.pinboard_posts (group_id, author_id, title)
  select id, '00000000-0000-0000-0000-0000000000c6', 'Hallo' from g $$, '42501', null, 'members cannot post');
update public.pinboard_posts set pinned = true;
select is((select count(*)::int from public.pinboard_posts where pinned), 0, 'members cannot pin');
delete from public.pinboard_posts;
select is((select count(*)::int from public.pinboard_posts), 1, 'members cannot delete');

-- Dan (outsider) sees nothing
select pg_temp.login('00000000-0000-0000-0000-0000000000d6');
select is((select count(*)::int from public.pinboard_posts), 0, 'outsiders see nothing');

-- Anna (owner) can pin and delete
select pg_temp.login('00000000-0000-0000-0000-0000000000a6');
update public.pinboard_posts set pinned = true;
select is((select count(*)::int from public.pinboard_posts where pinned), 1, 'owner can pin');
delete from public.pinboard_posts;
select is((select count(*)::int from public.pinboard_posts), 0, 'owner can delete');

select * from finish();
rollback;
