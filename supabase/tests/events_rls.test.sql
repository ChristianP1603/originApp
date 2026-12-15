-- Events: RLS and constraints. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a3', 'anna@example.com', '{"full_name":"Anna"}'),
  ('00000000-0000-0000-0000-0000000000b3', 'ben@example.com',  '{"full_name":"Ben"}'),
  ('00000000-0000-0000-0000-0000000000c3', 'carla@example.com','{"full_name":"Carla"}'),
  ('00000000-0000-0000-0000-0000000000d3', 'dan@example.com',  '{"full_name":"Dan"}');

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

-- Anna owns the group; Ben and Carla are plain members; Dan is an outsider.
select pg_temp.login('00000000-0000-0000-0000-0000000000a3');
create temp table g as select public.create_group('Runde') as id;
grant select on g to authenticated;
reset role;
insert into public.group_members (group_id, user_id, role)
  select id, '00000000-0000-0000-0000-0000000000b3', 'orga' from g;
insert into public.group_members (group_id, user_id)
  select id, '00000000-0000-0000-0000-0000000000c3' from g;

-- Ben (orga) creates an event -----------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000b3');

select throws_ok($$ insert into public.events (group_id, title, status, created_by)
  select id, 'Ohne Datum', 'confirmed', '00000000-0000-0000-0000-0000000000b3' from g $$,
  '23514', null, 'confirmed events need dates');

select throws_ok($$ insert into public.events (group_id, title, start_date, end_date, created_by)
  select id, 'Rückwärts', '2026-12-20', '2026-12-17', '00000000-0000-0000-0000-0000000000b3' from g $$,
  '23514', null, 'end date cannot precede start date');

select throws_ok($$ insert into public.events (group_id, title, start_date, end_date, end_time, created_by)
  select id, 'Nur Ende', '2026-12-17', '2026-12-17', '20:00', '00000000-0000-0000-0000-0000000000b3' from g $$,
  '23514', null, 'an end time needs a start time');

select throws_ok($$ insert into public.events (group_id, title, start_date, end_date, start_time, end_time, created_by)
  select id, 'Ende vor Start', '2026-12-17', '2026-12-17', '20:00', '19:00', '00000000-0000-0000-0000-0000000000b3' from g $$,
  '23514', null, 'on one day the end time must be after the start time');

select lives_ok($$ insert into public.events (group_id, title, start_date, end_date, start_time, end_time, created_by)
  select id, 'Mehrtägig', '2026-12-17', '2026-12-18', '20:00', '10:00', '00000000-0000-0000-0000-0000000000b3' from g;
  delete from public.events where title = 'Mehrtägig' $$,
  'on several days the end time may be earlier than the start time');

select throws_ok($$ insert into public.events (group_id, title, status, start_time, created_by)
  select id, 'Zeit ohne Datum', 'planning', '20:00', '00000000-0000-0000-0000-0000000000b3' from g $$,
  '23514', null, 'a time needs a date');

select throws_ok($$ insert into public.events (group_id, title, start_date, end_date, location_url, created_by)
  select id, 'Link', '2026-12-17', '2026-12-17', 'javascript:alert(1)', '00000000-0000-0000-0000-0000000000b3' from g $$,
  '23514', null, 'only http(s) links are allowed');

select throws_ok($$ insert into public.events (group_id, title, start_date, end_date, created_by)
  select id, 'Fremd', '2026-12-17', '2026-12-17', '00000000-0000-0000-0000-0000000000a3' from g $$,
  '42501', null, 'cannot create events in somebody else''s name');

create temp table ev (id uuid, group_id uuid);
with ins as (
  insert into public.events (group_id, title, status, created_by)
  select id, 'Skitrip', 'planning', '00000000-0000-0000-0000-0000000000b3' from g
  returning id, group_id
)
insert into ev select id, group_id from ins;
grant select on ev to authenticated;

select is((select count(*)::int from public.events), 1, 'orga can create an event');

select lives_ok($$ insert into public.event_date_options (event_id, group_id, start_date, end_date)
  select id, group_id, '2026-12-17', '2026-12-20' from ev $$, 'creator adds a date option');
select lives_ok($$ insert into public.event_program_items (event_id, group_id, day, title)
  select id, group_id, '2026-12-17', 'Anreise' from ev $$, 'creator adds a program item');

-- Carla (plain member) cannot create events
select pg_temp.login('00000000-0000-0000-0000-0000000000c3');
select throws_ok($$ insert into public.events (group_id, title, status, created_by)
  select id, 'Von Carla', 'planning', '00000000-0000-0000-0000-0000000000c3' from g $$,
  '42501', null, 'plain member cannot create events');
select pg_temp.login('00000000-0000-0000-0000-0000000000b3');

-- Carla (plain member, not creator) ---------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000c3');
select is((select count(*)::int from public.events), 1, 'members see the event');
select throws_ok($$ insert into public.event_program_items (event_id, group_id, day, title)
  select id, group_id, '2026-12-18', 'Hack' from ev $$, '42501', null, 'plain member cannot add program items');
select throws_ok($$ insert into public.event_date_options (event_id, group_id, start_date, end_date)
  select id, group_id, '2026-12-23', '2026-12-23' from ev $$, '42501', null, 'plain member cannot add date options');

update public.events set title = 'Gehackt';
reset role;
select is((select title from public.events), 'Skitrip', 'plain member cannot edit the event');
select pg_temp.login('00000000-0000-0000-0000-0000000000c3');

select lives_ok($$ insert into public.event_rsvps (event_id, group_id, user_id, response)
  select id, group_id, '00000000-0000-0000-0000-0000000000c3', 'yes' from ev $$, 'member answers for themselves');
select throws_ok($$ insert into public.event_rsvps (event_id, group_id, user_id, response)
  select id, group_id, '00000000-0000-0000-0000-0000000000b3', 'no' from ev $$, '42501', null, 'cannot answer for somebody else');
select lives_ok($$ insert into public.event_date_votes (option_id, event_id, group_id, user_id, response)
  select o.id, o.event_id, o.group_id, '00000000-0000-0000-0000-0000000000c3', 'yes' from public.event_date_options o $$, 'member votes on a date');
select lives_ok($$ insert into public.event_comments (event_id, group_id, user_id, body)
  select id, group_id, '00000000-0000-0000-0000-0000000000c3', 'Ich bringe Punsch mit' from ev $$, 'member comments');

-- Confirming a date: creator or admin only ----------------------------------------------
select throws_ok($$ select public.confirm_event_date((select id from public.event_date_options)) $$,
  '42501', null, 'plain member cannot confirm a date');

select pg_temp.login('00000000-0000-0000-0000-0000000000a3');
select lives_ok($$ select public.confirm_event_date((select id from public.event_date_options)) $$, 'admin confirms the date');
select is((select status::text || ' ' || start_date::text from public.events), 'confirmed 2026-12-17', 'event is confirmed with the date');

-- Orga can delete comments of others
delete from public.event_comments;
select is((select count(*)::int from public.event_comments), 0, 'orga can delete comments');

-- Outsider -------------------------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000d3');
select is((select count(*)::int from public.events) + (select count(*)::int from public.event_rsvps)
  + (select count(*)::int from public.event_program_items) + (select count(*)::int from public.event_date_options), 0, 'outsider sees nothing');
select throws_ok($$ insert into public.event_comments (event_id, group_id, user_id, body)
  select id, group_id, '00000000-0000-0000-0000-0000000000d3', 'hi' from ev $$, '42501', null, 'outsider cannot comment');

-- Deleting an event cascades --------------------------------------------------------------------
select pg_temp.login('00000000-0000-0000-0000-0000000000b3');
delete from public.events;
select is((select count(*)::int from public.event_program_items) + (select count(*)::int from public.event_rsvps), 0, 'deleting the event removes its children');

select * from finish();
rollback;
