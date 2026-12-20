-- Expenses, trips, settlements. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a8', 'anna@example.com', '{"full_name":"Anna"}'),
  ('00000000-0000-0000-0000-0000000000b8', 'ben@example.com',  '{"full_name":"Ben"}'),
  ('00000000-0000-0000-0000-0000000000c8', 'carla@example.com','{"full_name":"Carla"}'),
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
insert into public.group_members (group_id, user_id) select id, '00000000-0000-0000-0000-0000000000c8' from g;

select pg_temp.login('00000000-0000-0000-0000-0000000000a8');
create temp table t as select public.create_trip((select id from g), 'Italien',
  array['00000000-0000-0000-0000-0000000000b8']::uuid[]) as id;
grant select on t to authenticated;
select is((select count(*)::int from public.trip_members), 2, 'creator is added to the trip');
select throws_ok($$ select public.create_trip((select id from g), 'X', array['00000000-0000-0000-0000-0000000000d8']::uuid[]) $$, '22023', null, 'trip rejects non-members');

-- Expense in the trip
select lives_ok($$ select public.create_expense((select id from g), (select id from t),
  '00000000-0000-0000-0000-0000000000a8', 1000, 'Essen', current_date,
  array['00000000-0000-0000-0000-0000000000a8','00000000-0000-0000-0000-0000000000b8']::uuid[], array[500,500]) $$, 'valid expense');
select throws_ok($$ select public.create_expense((select id from g), (select id from t),
  '00000000-0000-0000-0000-0000000000a8', 1000, 'Essen', current_date,
  array['00000000-0000-0000-0000-0000000000a8','00000000-0000-0000-0000-0000000000b8']::uuid[], array[500,400]) $$, '22023', null, 'shares must add up');
select throws_ok($$ select public.create_expense((select id from g), null,
  '00000000-0000-0000-0000-0000000000a8', 0, 'Null', current_date,
  array['00000000-0000-0000-0000-0000000000a8']::uuid[], array[0]) $$, '22023', null, 'zero amount rejected');
select throws_ok($$ select public.create_expense((select id from g), null,
  '00000000-0000-0000-0000-0000000000a8', -100, 'Neg', current_date,
  array['00000000-0000-0000-0000-0000000000a8']::uuid[], array[-100]) $$, '22023', null, 'negative amount rejected');
select throws_ok($$ select public.create_expense((select id from g), (select id from t),
  '00000000-0000-0000-0000-0000000000a8', 1000, 'Carla nicht im Urlaub', current_date,
  array['00000000-0000-0000-0000-0000000000a8','00000000-0000-0000-0000-0000000000c8']::uuid[], array[500,500]) $$, '22023', null, 'non-trip member rejected inside trip');
select throws_ok($$ insert into public.expenses (group_id, paid_by, amount_cents, description, created_by)
  select id, '00000000-0000-0000-0000-0000000000a8', 100, 'direkt', '00000000-0000-0000-0000-0000000000a8' from g $$, '42501', null, 'no direct inserts');

-- Settlements
select pg_temp.login('00000000-0000-0000-0000-0000000000b8');
select throws_ok($$ select public.create_settlement((select id from g), null,
  '00000000-0000-0000-0000-0000000000a8','00000000-0000-0000-0000-0000000000c8', 100) $$, '42501', null, 'third party cannot record a payment');
select pg_temp.login('00000000-0000-0000-0000-0000000000a8');
select lives_ok($$ select public.create_settlement((select id from g), null,
  '00000000-0000-0000-0000-0000000000b8','00000000-0000-0000-0000-0000000000c8', 100) $$, 'owner may record a payment between others');
select lives_ok($$ select public.create_settlement((select id from g), null,
  '00000000-0000-0000-0000-0000000000b8','00000000-0000-0000-0000-0000000000a8', 100) $$, 'involved person can record a payment');
select throws_ok($$ select public.create_settlement((select id from g), null,
  '00000000-0000-0000-0000-0000000000a8','00000000-0000-0000-0000-0000000000a8', 100) $$, '22023', null, 'self payment rejected');

-- Outsiders see nothing and cannot write
select pg_temp.login('00000000-0000-0000-0000-0000000000d8');
select is((select count(*)::int from public.expenses), 0, 'outsider sees no expenses');
select throws_ok($$ select public.create_expense((select id from g), null,
  '00000000-0000-0000-0000-0000000000d8', 100, 'x', current_date,
  array['00000000-0000-0000-0000-0000000000d8']::uuid[], array[100]) $$, '42501', null, 'outsider cannot create expenses');

-- Only creator or organiser can delete
select pg_temp.login('00000000-0000-0000-0000-0000000000b8');
delete from public.expenses;
select is((select count(*)::int from public.expenses), 1, 'other members cannot delete');

select * from finish();
rollback;
