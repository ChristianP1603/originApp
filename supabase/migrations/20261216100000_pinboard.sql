-- Pinboard: announcements for a group. Everyone in the group reads, organisers
-- (orga, owner, admin) write.

create table public.pinboard_posts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete restrict,
  title text not null check (char_length(trim(title)) between 1 and 120),
  body text not null default '' check (char_length(body) <= 5000),
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index pinboard_posts_group_idx on public.pinboard_posts (group_id, pinned desc, created_at desc);

create trigger pinboard_posts_touch_updated_at
  before update on public.pinboard_posts
  for each row execute function public.touch_event_updated_at();

alter table public.pinboard_posts enable row level security;

revoke all on public.pinboard_posts from anon;
revoke update on public.pinboard_posts from authenticated;
grant update (title, body, pinned) on public.pinboard_posts to authenticated;

create policy "pinboard_select" on public.pinboard_posts for select to authenticated
  using (public.is_group_member(group_id));
create policy "pinboard_insert" on public.pinboard_posts for insert to authenticated
  with check (public.is_group_orga(group_id) and author_id = (select auth.uid()));
create policy "pinboard_update" on public.pinboard_posts for update to authenticated
  using (public.is_group_orga(group_id)) with check (public.is_group_orga(group_id));
create policy "pinboard_delete" on public.pinboard_posts for delete to authenticated
  using (public.is_group_orga(group_id));
