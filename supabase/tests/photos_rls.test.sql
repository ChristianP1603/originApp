-- Event photos. Run with: npx supabase test db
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

-- Anna owns the group, Ben is orga, Carla a member, Dan an outsider.
select pg_temp.login('00000000-0000-0000-0000-0000000000a8');
create temp table g as select public.create_group('Runde') as id;
grant select on g to authenticated;
reset role;
insert into public.group_members (group_id, user_id, role) select id, '00000000-0000-0000-0000-0000000000b8', 'orga' from g;
insert into public.group_members (group_id, user_id) select id, '00000000-0000-0000-0000-0000000000c8' from g;
create temp table ev as
  with a as (insert into public.events (group_id, title, status, start_date, end_date, created_by)
    select id, 'Skitrip', 'confirmed', '2026-12-17', '2026-12-20', '00000000-0000-0000-0000-0000000000a8' from g returning id),
  b as (insert into public.events (group_id, title, status, start_date, end_date, created_by)
    select id, 'Feier', 'confirmed', '2026-12-23', '2026-12-23', '00000000-0000-0000-0000-0000000000a8' from g returning id)
  select (select id from a) as ski, (select id from b) as feier;
grant select on ev to authenticated;

-- The bucket is private and limited to images
select is((select public from storage.buckets where id = 'event-photos'), false, 'bucket is private');
select is((select file_size_limit from storage.buckets where id = 'event-photos'), 5242880::bigint, 'files are limited to 5 MB');

-- Members upload files to their group folder only
select pg_temp.login('00000000-0000-0000-0000-0000000000c8');
select lives_ok($$ insert into storage.objects (bucket_id, name) select 'event-photos', g.id || '/' || ev.ski || '/11111111-1111-4111-8111-111111111111.jpg' from g, ev $$, 'members can upload into the group folder');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('event-photos', '00000000-0000-0000-0000-000000000001/x/y.jpg') $$, '42501', null, 'no uploads into another group folder');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('event-photos', 'nonsense/x.jpg') $$, '42501', null, 'no uploads outside a group folder');

-- Photo rows: members add their own, not as somebody else
select lives_ok($$ insert into public.event_photos (event_id, group_id, uploaded_by, storage_path)
  select ev.ski, g.id, '00000000-0000-0000-0000-0000000000c8', g.id || '/' || ev.ski || '/11111111-1111-4111-8111-111111111111.jpg' from g, ev $$, 'members add photo records');
select throws_ok($$ insert into public.event_photos (event_id, group_id, uploaded_by, storage_path)
  select ev.ski, g.id, '00000000-0000-0000-0000-0000000000b8', g.id || '/' || ev.ski || '/22222222-2222-4222-8222-222222222222.jpg' from g, ev $$, '42501', null, 'not in the name of somebody else');
select throws_ok($$ insert into public.event_photos (event_id, group_id, uploaded_by, storage_path)
  select ev.ski, g.id, '00000000-0000-0000-0000-0000000000c8', g.id || '/' || ev.feier || '/33333333-3333-4333-8333-333333333333.jpg' from g, ev $$, '23514', null, 'the path must match the event');

-- Likes
select lives_ok($$ insert into public.photo_likes (photo_id, group_id, user_id)
  select p.id, p.group_id, '00000000-0000-0000-0000-0000000000c8' from public.event_photos p $$, 'members can like');
select throws_ok($$ insert into public.photo_likes (photo_id, group_id, user_id)
  select p.id, p.group_id, '00000000-0000-0000-0000-0000000000b8' from public.event_photos p $$, '42501', null, 'no likes in the name of somebody else');

-- Outsiders see nothing
select pg_temp.login('00000000-0000-0000-0000-0000000000d8');
select is((select count(*)::int from public.event_photos), 0, 'outsiders see no photos');
select is((select count(*)::int from storage.objects where bucket_id = 'event-photos'), 0, 'outsiders see no files');

-- Cover photo: only organisers, and only a photo of the same event
select pg_temp.login('00000000-0000-0000-0000-0000000000b8');
select lives_ok($$ update public.events set cover_photo_id = (select id from public.event_photos) where id = (select ski from ev) $$, 'orga sets a cover photo');
select throws_ok($$ update public.events set cover_photo_id = (select id from public.event_photos) where id = (select feier from ev) $$, '23503', null, 'cover photo must belong to the event');

-- Deleting: the uploader or an organiser
select pg_temp.login('00000000-0000-0000-0000-0000000000b8');
delete from public.event_photos;
select is((select count(*)::int from public.event_photos), 0, 'orga can delete photos');

select * from finish();
rollback;
