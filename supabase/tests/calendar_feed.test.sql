-- Calendar feed. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a5', 'anna@example.com', '{"full_name":"Anna"}'),
  ('00000000-0000-0000-0000-0000000000b5', 'ben@example.com',  '{"full_name":"Ben"}'),
  ('00000000-0000-0000-0000-0000000000d5', 'dan@example.com',  '{"full_name":"Dan"}');

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

select pg_temp.login('00000000-0000-0000-0000-0000000000a5');
create temp table g as select public.create_group('Runde') as id;
grant select on g to authenticated;
reset role;
insert into public.group_members (group_id, user_id) select id, '00000000-0000-0000-0000-0000000000b5' from g;

insert into public.events (group_id, title, status, start_date, end_date, created_by)
  select id, 'Skitrip', 'confirmed', '2026-12-17', '2026-12-20', '00000000-0000-0000-0000-0000000000a5' from g;
insert into public.events (group_id, title, status, created_by)
  select id, 'Noch offen', 'planning', '00000000-0000-0000-0000-0000000000a5' from g;

-- Tokens are created on demand and are private to their owner
select pg_temp.login('00000000-0000-0000-0000-0000000000b5');
create temp table ben_token as select public.get_calendar_token() as t;
grant select on ben_token to anon, authenticated;
select is((select public.get_calendar_token()), (select t from ben_token), 'token is stable');
select is((select count(*)::int from public.calendar_tokens), 1, 'a person only sees their own token');
select throws_ok($$ insert into public.calendar_tokens (user_id, token) values ('00000000-0000-0000-0000-0000000000b5', 'x') $$, '42501', null, 'tokens cannot be written directly');

-- Anonymous calendar app: only confirmed events with dates
reset role;
set local role anon;
select is((select count(*)::int from public.calendar_feed_events((select t from ben_token))), 1, 'feed has the confirmed event only');
select is((select count(*)::int from public.calendar_feed_events('wrong-token')), 0, 'unknown token returns nothing');
select throws_ok($$ select * from public.calendar_tokens $$, '42501', null, 'anon cannot read tokens');

-- Declined events disappear from the feed
reset role;
insert into public.event_rsvps (event_id, group_id, user_id, response)
  select e.id, e.group_id, '00000000-0000-0000-0000-0000000000b5', 'no' from public.events e where e.title = 'Skitrip';
set local role anon;
select is((select count(*)::int from public.calendar_feed_events((select t from ben_token))), 0, 'declined event is not in the feed');

-- Rotating invalidates the old link (the event is visible again first)
reset role;
delete from public.event_rsvps;
select pg_temp.login('00000000-0000-0000-0000-0000000000b5');
create temp table new_token as select public.rotate_calendar_token() as t;
grant select on new_token to anon;
select isnt((select t from new_token), (select t from ben_token), 'rotation creates a new token');
reset role;
set local role anon;
select is((select count(*)::int from public.calendar_feed_events((select t from new_token))), 1, 'new token works');
select is((select count(*)::int from public.calendar_feed_events((select t from ben_token))), 0, 'old token no longer works');

select * from finish();
rollback;
