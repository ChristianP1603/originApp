-- New group members / trip participants and member removal.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a9', 'anna@example.com', '{"full_name":"Anna"}'),
  ('00000000-0000-0000-0000-0000000000b9', 'ben@example.com',  '{"full_name":"Ben"}'),
  ('00000000-0000-0000-0000-0000000000c9', 'carla@example.com','{"full_name":"Carla"}'),
  ('00000000-0000-0000-0000-0000000000d9', 'dan@example.com',  '{"full_name":"Dan"}');

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

select pg_temp.login('00000000-0000-0000-0000-0000000000a9');
create temp table g as select public.create_group('Runde') as id;
grant select on g to authenticated;
reset role;
insert into public.group_members (group_id, user_id) select id, '00000000-0000-0000-0000-0000000000b9' from g;

-- Anna and Ben: equal group expense, custom group expense, trip expense.
select pg_temp.login('00000000-0000-0000-0000-0000000000a9');
create temp table t as select public.create_trip((select id from g), 'Italien',
  array['00000000-0000-0000-0000-0000000000b9']::uuid[]) as id;
grant select on t to authenticated;
select public.create_expense((select id from g), null, '00000000-0000-0000-0000-0000000000a9', 1001, 'equal', current_date,
  array['00000000-0000-0000-0000-0000000000a9','00000000-0000-0000-0000-0000000000b9']::uuid[], array[501,500]);
select public.create_expense((select id from g), null, '00000000-0000-0000-0000-0000000000a9', 1000, 'custom', current_date,
  array['00000000-0000-0000-0000-0000000000a9','00000000-0000-0000-0000-0000000000b9']::uuid[], array[800,200]);
select public.create_expense((select id from g), (select id from t), '00000000-0000-0000-0000-0000000000a9', 1001, 'tripeq', current_date,
  array['00000000-0000-0000-0000-0000000000a9','00000000-0000-0000-0000-0000000000b9']::uuid[], array[501,500]);
reset role;

-- Carla joins the group.
insert into public.group_members (group_id, user_id) select id, '00000000-0000-0000-0000-0000000000c9' from g;
select is((select array_agg(share_cents order by user_id::text) from public.expense_shares s join public.expenses e on e.id = s.expense_id where e.description = 'equal'),
  array[334,334,333], 'equal group expense now includes the new member');
select is((select count(*)::int from public.expense_shares s join public.expenses e on e.id = s.expense_id where e.description = 'tripeq'),
  2, 'trip expenses are untouched when someone joins the group');
select is((select needs_review from public.expenses where description = 'custom'), true, 'custom split is flagged for review');
select is((select count(*)::int from public.trip_members where trip_id = (select id from t)), 2, 'group join does not add to trips');

-- Carla is added to the trip (as the update_trip function does).
insert into public.trip_members (trip_id, group_id, user_id)
  select t.id, g.id, '00000000-0000-0000-0000-0000000000c9' from t, g;
select is((select array_agg(share_cents order by user_id::text) from public.expense_shares s join public.expenses e on e.id = s.expense_id where e.description = 'tripeq'),
  array[334,334,333], 'equal trip expense includes the new participant');

-- Editing the flagged expense clears the flag.
select pg_temp.login('00000000-0000-0000-0000-0000000000a9');
select public.update_expense((select id from public.expenses where description = 'custom'),
  '00000000-0000-0000-0000-0000000000a9', 1000, 'custom', current_date,
  array['00000000-0000-0000-0000-0000000000a9','00000000-0000-0000-0000-0000000000b9','00000000-0000-0000-0000-0000000000c9']::uuid[],
  array[600,200,200]);
select is((select needs_review from public.expenses where description = 'custom'), false, 'editing clears the review flag');
reset role;

-- Removal: only owner/admin, nobody leaves by themselves.
select pg_temp.login('00000000-0000-0000-0000-0000000000b9');
delete from public.group_members where user_id = '00000000-0000-0000-0000-0000000000b9';
reset role;
select is((select count(*)::int from public.group_members where user_id = '00000000-0000-0000-0000-0000000000b9'), 1, 'a member cannot leave on their own');
select pg_temp.login('00000000-0000-0000-0000-0000000000b9');
delete from public.group_members where user_id = '00000000-0000-0000-0000-0000000000c9';
reset role;
select is((select count(*)::int from public.group_members where user_id = '00000000-0000-0000-0000-0000000000c9'), 1, 'a member cannot remove others');
select pg_temp.login('00000000-0000-0000-0000-0000000000a9');
delete from public.group_members where user_id = '00000000-0000-0000-0000-0000000000c9';
delete from public.group_members where user_id = '00000000-0000-0000-0000-0000000000a9';
reset role;
select is((select count(*)::int from public.group_members where user_id = '00000000-0000-0000-0000-0000000000c9'), 0, 'the owner can remove a member');
select is((select count(*)::int from public.group_members where user_id = '00000000-0000-0000-0000-0000000000a9'), 1, 'the owner cannot be removed');

select * from finish();
rollback;
