-- Editing expenses and trips. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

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
insert into public.group_members (group_id, user_id) select id, '00000000-0000-0000-0000-0000000000c9' from g;

select pg_temp.login('00000000-0000-0000-0000-0000000000a9');
create temp table t as select public.create_trip((select id from g), 'Italien',
  array['00000000-0000-0000-0000-0000000000b9']::uuid[]) as id;
create temp table e as select public.create_expense((select id from g), (select id from t),
  '00000000-0000-0000-0000-0000000000a9', 1000, 'Essen', current_date,
  array['00000000-0000-0000-0000-0000000000a9','00000000-0000-0000-0000-0000000000b9']::uuid[], array[500,500]) as id;
grant select on t, e to authenticated;

select lives_ok($$ select public.update_expense((select id from e), '00000000-0000-0000-0000-0000000000a9', 900, 'Essen neu', current_date,
  array['00000000-0000-0000-0000-0000000000a9','00000000-0000-0000-0000-0000000000b9']::uuid[], array[300,600]) $$, 'creator can edit');
select is((select sum(share_cents)::int from public.expense_shares where expense_id = (select id from e)), 900, 'shares were replaced');
select throws_ok($$ select public.update_expense((select id from e), '00000000-0000-0000-0000-0000000000a9', 900, 'x', current_date,
  array['00000000-0000-0000-0000-0000000000a9']::uuid[], array[800]) $$, '22023', null, 'shares must still add up');
select throws_ok($$ select public.update_expense((select id from e), '00000000-0000-0000-0000-0000000000a9', 0, 'x', current_date,
  array['00000000-0000-0000-0000-0000000000a9']::uuid[], array[0]) $$, '22023', null, 'zero amount rejected');
select throws_ok($$ select public.update_expense((select id from e), '00000000-0000-0000-0000-0000000000a9', 900, 'x', current_date,
  array['00000000-0000-0000-0000-0000000000a9','00000000-0000-0000-0000-0000000000c9']::uuid[], array[400,500]) $$, '22023', null, 'non-trip member rejected');

select pg_temp.login('00000000-0000-0000-0000-0000000000b9');
select throws_ok($$ select public.update_expense((select id from e), '00000000-0000-0000-0000-0000000000a9', 900, 'x', current_date,
  array['00000000-0000-0000-0000-0000000000a9']::uuid[], array[900]) $$, '42501', null, 'other members cannot edit');

select pg_temp.login('00000000-0000-0000-0000-0000000000a9');
select throws_ok($$ select public.update_trip((select id from t), 'Italien', array['00000000-0000-0000-0000-0000000000a9']::uuid[]) $$, '22023', null, 'cannot remove a participant who is used');
select lives_ok($$ select public.update_trip((select id from t), 'Italien 2027',
  array['00000000-0000-0000-0000-0000000000a9','00000000-0000-0000-0000-0000000000b9','00000000-0000-0000-0000-0000000000c9']::uuid[]) $$, 'rename and add participant');

select pg_temp.login('00000000-0000-0000-0000-0000000000d9');
select throws_ok($$ select public.update_trip((select id from t), 'Hack', array['00000000-0000-0000-0000-0000000000d9']::uuid[]) $$, 'P0002', null, 'outsiders cannot see or edit trips');

select * from finish();
rollback;
