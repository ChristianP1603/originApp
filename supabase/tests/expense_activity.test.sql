-- Comments and activity log. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000aa', 'anna@example.com', '{"full_name":"Anna"}'),
  ('00000000-0000-0000-0000-0000000000ba', 'ben@example.com',  '{"full_name":"Ben"}'),
  ('00000000-0000-0000-0000-0000000000ca', 'carla@example.com','{"full_name":"Carla"}');

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

select pg_temp.login('00000000-0000-0000-0000-0000000000aa');
create temp table g as select public.create_group('Runde') as id;
grant select on g to authenticated;
reset role;
insert into public.group_members (group_id, user_id) select id, '00000000-0000-0000-0000-0000000000ba' from g;

select pg_temp.login('00000000-0000-0000-0000-0000000000aa');
create temp table e as select public.create_expense((select id from g), null,
  '00000000-0000-0000-0000-0000000000aa', 1000, 'Essen', current_date,
  array['00000000-0000-0000-0000-0000000000aa','00000000-0000-0000-0000-0000000000ba']::uuid[], array[500,500]) as id;
grant select on e to authenticated;

select is((select count(*)::int from public.expense_activity where kind = 'expense_created'), 1, 'creating an expense is logged');

select pg_temp.login('00000000-0000-0000-0000-0000000000ba');
select lives_ok($$ select public.add_expense_comment((select id from e), 'Danke') $$, 'members can comment');
select is((select count(*)::int from public.expense_activity where kind = 'comment_created'), 1, 'comments are logged');
select throws_ok($$ insert into public.expense_comments (expense_id, group_id, user_id, body)
  select (select id from e), id, '00000000-0000-0000-0000-0000000000ba', 'direkt' from g $$, '42501', null, 'no direct comment inserts');
select throws_ok($$ insert into public.expense_activity (group_id, kind, summary) select id, 'expense_created', 'fake' from g $$, '42501', null, 'log cannot be written by clients');
select throws_ok($$ update public.expense_activity set summary = 'x' $$, '42501', null, 'log cannot be edited');

select pg_temp.login('00000000-0000-0000-0000-0000000000ca');
select is((select count(*)::int from public.expense_activity), 0, 'outsiders see no activity');
select throws_ok($$ select public.add_expense_comment((select id from e), 'Hallo') $$, 'P0002', null, 'outsiders cannot comment');

reset role;
-- Deleting the whole group must not fail on the log
select lives_ok($$ delete from public.groups where id = (select id from g) $$, 'group delete cascades without errors');

select * from finish();
rollback;
