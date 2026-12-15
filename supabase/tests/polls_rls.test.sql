-- Polls. Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a7', 'anna@example.com', '{"full_name":"Anna"}'),
  ('00000000-0000-0000-0000-0000000000b7', 'ben@example.com',  '{"full_name":"Ben"}'),
  ('00000000-0000-0000-0000-0000000000c7', 'carla@example.com','{"full_name":"Carla"}'),
  ('00000000-0000-0000-0000-0000000000d7', 'dan@example.com',  '{"full_name":"Dan"}');

create function pg_temp.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

select pg_temp.login('00000000-0000-0000-0000-0000000000a7');
create temp table g as select public.create_group('Runde') as id;
grant select on g to authenticated;
reset role;
insert into public.group_members (group_id, user_id, role) select id, '00000000-0000-0000-0000-0000000000b7', 'orga' from g;
insert into public.group_members (group_id, user_id) select id, '00000000-0000-0000-0000-0000000000c7' from g;

-- Orga creates polls; members and outsiders cannot
select pg_temp.login('00000000-0000-0000-0000-0000000000b7');
create temp table polls_made as
  select public.create_poll((select id from g), 'Wohin im Sommer?', false, array['Kroatien','Italien','Griechenland']) as single_id,
         public.create_poll((select id from g), 'Wer kocht?', true, array['Anna','Ben']) as multi_id;
grant select on polls_made to authenticated;
select is((select count(*)::int from public.poll_options), 5, 'orga creates polls with options');
select throws_ok($$ select public.create_poll((select id from g), 'Nur eine', false, array['A']) $$, '22023', null, 'a poll needs at least two options');

select pg_temp.login('00000000-0000-0000-0000-0000000000c7');
select throws_ok($$ select public.create_poll((select id from g), 'Hallo', false, array['A','B']) $$, '42501', null, 'members cannot create polls');
select throws_ok($$ insert into public.polls (group_id, created_by, question) select id, '00000000-0000-0000-0000-0000000000c7', 'x' from g $$, '42501', null, 'no direct inserts');

-- Single choice: a new choice replaces the old one
select public.cast_poll_vote((select id from public.poll_options where label = 'Kroatien'), true);
select public.cast_poll_vote((select id from public.poll_options where label = 'Italien'), true);
select is((select count(*)::int from public.poll_votes where user_id = '00000000-0000-0000-0000-0000000000c7'
  and poll_id = (select single_id from polls_made)), 1, 'single choice keeps one vote');
select is((select o.label from public.poll_votes v join public.poll_options o on o.id = v.option_id
  where v.user_id = '00000000-0000-0000-0000-0000000000c7' and v.poll_id = (select single_id from polls_made)), 'Italien', 'the latest choice wins');

-- Multiple choice: several votes allowed, unselecting works
select public.cast_poll_vote((select id from public.poll_options where label = 'Anna'), true);
select public.cast_poll_vote((select id from public.poll_options where label = 'Ben'), true);
select is((select count(*)::int from public.poll_votes where poll_id = (select multi_id from polls_made)), 2, 'multiple choice allows several votes');
select public.cast_poll_vote((select id from public.poll_options where label = 'Ben'), false);
select is((select count(*)::int from public.poll_votes where poll_id = (select multi_id from polls_made)), 1, 'unselecting removes the vote');
select throws_ok($$ delete from public.poll_votes $$, '42501', null, 'votes cannot be deleted directly');

-- Outsiders see and vote on nothing
select pg_temp.login('00000000-0000-0000-0000-0000000000d7');
select is((select count(*)::int from public.polls), 0, 'outsiders see no polls');
select throws_ok($$ select public.cast_poll_vote((select id from public.poll_options where label = 'Italien'), true) $$, 'P0002', null, 'outsiders cannot vote');

-- Closing: only organisers, and closed polls reject votes
select pg_temp.login('00000000-0000-0000-0000-0000000000c7');
update public.polls set closed = true;
select is((select count(*)::int from public.polls where closed), 0, 'members cannot close polls');
select pg_temp.login('00000000-0000-0000-0000-0000000000b7');
update public.polls set closed = true where id = (select single_id from polls_made);
select pg_temp.login('00000000-0000-0000-0000-0000000000c7');
select throws_ok($$ select public.cast_poll_vote((select id from public.poll_options where label = 'Kroatien'), true) $$, 'P0001', null, 'closed polls reject votes');

select * from finish();
rollback;
