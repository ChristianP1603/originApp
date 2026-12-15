-- Event photos. Files live in a private Storage bucket under
-- <group id>/<event id>/<name>; the database holds the metadata and likes.
-- Access is limited to members of the group, enforced by RLS on both the
-- tables and storage.objects. Files are shown through signed URLs.

-- Group id from a storage path, or null if the first folder is not a uuid.
create function public.storage_path_group(p_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then split_part(p_name, '/', 1)::uuid
    else null
  end;
$$;

-- Bucket: private, images only, 5 MB per file (the app shrinks photos first).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-photos', 'event-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "event_photos_objects_select" on storage.objects for select to authenticated
  using (bucket_id = 'event-photos' and public.is_group_member(public.storage_path_group(name)));
create policy "event_photos_objects_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'event-photos' and public.is_group_member(public.storage_path_group(name)));
create policy "event_photos_objects_delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'event-photos'
    and public.is_group_member(public.storage_path_group(name))
    and (owner_id = (select auth.uid())::text or public.is_group_orga(public.storage_path_group(name)))
  );

create table public.event_photos (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  group_id uuid not null,
  uploaded_by uuid not null references public.profiles (id) on delete restrict,
  -- Full-size file; the thumbnail is the same name with "_t" before ".jpg".
  storage_path text not null unique,
  created_at timestamptz not null default now(),
  unique (id, event_id),
  foreign key (event_id, group_id) references public.events (id, group_id) on delete cascade,
  check (storage_path ~ ('^' || group_id::text || '/' || event_id::text || '/[0-9a-f-]{36}\.jpg$'))
);

create index event_photos_event_idx on public.event_photos (event_id, created_at);
create index event_photos_group_idx on public.event_photos (group_id, created_at desc);

create table public.photo_likes (
  photo_id uuid not null references public.event_photos (id) on delete cascade,
  group_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (photo_id, user_id)
);

-- Cover photo of an event; it must belong to the same event.
alter table public.events add column cover_photo_id uuid;
alter table public.events
  add constraint events_cover_photo_fk
  foreign key (cover_photo_id, id) references public.event_photos (id, event_id)
  on delete set null (cover_photo_id);
grant update (cover_photo_id) on public.events to authenticated;

alter table public.event_photos enable row level security;
alter table public.photo_likes enable row level security;

revoke all on public.event_photos, public.photo_likes from anon;
revoke update on public.event_photos, public.photo_likes from authenticated;

create policy "photos_select" on public.event_photos for select to authenticated
  using (public.is_group_member(group_id));
create policy "photos_insert" on public.event_photos for insert to authenticated
  with check (public.is_group_member(group_id) and uploaded_by = (select auth.uid()));
create policy "photos_delete" on public.event_photos for delete to authenticated
  using (
    public.is_group_member(group_id)
    and (uploaded_by = (select auth.uid()) or public.is_group_orga(group_id))
  );

create policy "likes_select" on public.photo_likes for select to authenticated
  using (public.is_group_member(group_id));
create policy "likes_insert" on public.photo_likes for insert to authenticated
  with check (
    public.is_group_member(group_id)
    and user_id = (select auth.uid())
    and exists (select 1 from public.event_photos p where p.id = photo_id and p.group_id = photo_likes.group_id)
  );
create policy "likes_delete" on public.photo_likes for delete to authenticated
  using (user_id = (select auth.uid()));
