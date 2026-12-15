-- Optional cover image shown large in the event overview. For now this is a
-- path to a bundled image under /events/; uploads (Storage) can replace it later.
alter table public.events
  add column cover_image text
  check (cover_image is null or cover_image ~ '^/events/[a-z0-9-]{1,60}\.(svg|jpg|png|webp)$');

grant update (cover_image) on public.events to authenticated;
