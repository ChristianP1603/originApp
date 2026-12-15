-- Events: planning, date polls, RSVPs, daily program and comments.
--
-- Organisers are the event creator and group admins/owners; every member
-- can answer, vote and comment. All rows carry group_id (kept consistent via
-- composite foreign keys) so that RLS never needs a join.

create type public.event_status as enum ('planning', 'confirmed');
create type public.rsvp_response as enum ('yes', 'maybe', 'no');

create table public.events (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 5000),
  location_text text check (location_text is null or char_length(location_text) <= 200),
  location_url text check (location_url is null or (char_length(location_url) <= 2048 and location_url ~* '^https?://')),
  status public.event_status not null default 'confirmed',
  start_date date,
  end_date date,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (id, group_id),
  -- A confirmed event has dates; an end date never precedes the start date.
  check (status = 'planning' or start_date is not null),
  check ((start_date is null and end_date is null) or (start_date is not null and end_date is not null and end_date >= start_date))
);

create index events_group_idx on public.events (group_id, start_date);

create table public.event_date_options (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  group_id uuid not null,
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now(),
  check (end_date >= start_date),
  unique (id, event_id),
  unique (event_id, start_date, end_date),
  foreign key (event_id, group_id) references public.events (id, group_id) on delete cascade
);

create table public.event_date_votes (
  option_id uuid not null,
  event_id uuid not null,
  group_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  response public.rsvp_response not null,
  primary key (option_id, user_id),
  foreign key (option_id, event_id) references public.event_date_options (id, event_id) on delete cascade,
  foreign key (event_id, group_id) references public.events (id, group_id) on delete cascade
);

create table public.event_rsvps (
  event_id uuid not null,
  group_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  response public.rsvp_response not null,
  updated_at timestamptz not null default now(),
  primary key (event_id, user_id),
  foreign key (event_id, group_id) references public.events (id, group_id) on delete cascade
);

create table public.event_program_items (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  group_id uuid not null,
  day date not null,
  position integer not null default 0 check (position >= 0),
  title text not null check (char_length(trim(title)) between 1 and 200),
  description text not null default '' check (char_length(description) <= 2000),
  is_alternative boolean not null default false,
  foreign key (event_id, group_id) references public.events (id, group_id) on delete cascade
);

create index event_program_items_event_idx on public.event_program_items (event_id, day, position);

create table public.event_comments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  group_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  foreign key (event_id, group_id) references public.events (id, group_id) on delete cascade
);

create index event_comments_event_idx on public.event_comments (event_id, created_at);

-- Helpers ---------------------------------------------------------------------

-- Creator of the event or admin/owner of its group.
create function public.can_manage_event(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.events e
    where e.id = p_event_id
      and public.is_group_member(e.group_id)
      and (e.created_by = (select auth.uid()) or public.is_group_admin(e.group_id))
  );
$$;

revoke execute on function public.can_manage_event(uuid) from public, anon;
grant execute on function public.can_manage_event(uuid) to authenticated;

-- Confirm one of the polled dates: copies it to the event and ends the poll.
create function public.confirm_event_date(p_option_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_opt public.event_date_options;
begin
  select * into v_opt from public.event_date_options where id = p_option_id;
  if not found or not public.can_manage_event(v_opt.event_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  update public.events
  set start_date = v_opt.start_date, end_date = v_opt.end_date, status = 'confirmed'
  where id = v_opt.event_id;
end;
$$;

revoke execute on function public.confirm_event_date(uuid) from public, anon;
grant execute on function public.confirm_event_date(uuid) to authenticated;

-- Privileges -------------------------------------------------------------------

revoke all on public.events, public.event_date_options, public.event_date_votes,
  public.event_rsvps, public.event_program_items, public.event_comments from anon;

-- Column level grants keep group_id and ownership columns immutable.
revoke update on public.events, public.event_date_options, public.event_date_votes,
  public.event_rsvps, public.event_program_items, public.event_comments from authenticated;
grant update (title, description, location_text, location_url, status, start_date, end_date)
  on public.events to authenticated;
grant update (day, position, title, description, is_alternative)
  on public.event_program_items to authenticated;
grant update (response) on public.event_date_votes to authenticated;
grant update (response, updated_at) on public.event_rsvps to authenticated;

-- RLS --------------------------------------------------------------------------

alter table public.events enable row level security;
alter table public.event_date_options enable row level security;
alter table public.event_date_votes enable row level security;
alter table public.event_rsvps enable row level security;
alter table public.event_program_items enable row level security;
alter table public.event_comments enable row level security;

create policy "events_select" on public.events for select to authenticated
  using (public.is_group_member(group_id));
create policy "events_insert" on public.events for insert to authenticated
  with check (public.is_group_member(group_id) and created_by = (select auth.uid()));
create policy "events_update" on public.events for update to authenticated
  using (public.can_manage_event(id)) with check (public.can_manage_event(id));
create policy "events_delete" on public.events for delete to authenticated
  using (public.can_manage_event(id));

create policy "date_options_select" on public.event_date_options for select to authenticated
  using (public.is_group_member(group_id));
create policy "date_options_insert" on public.event_date_options for insert to authenticated
  with check (public.can_manage_event(event_id));
create policy "date_options_delete" on public.event_date_options for delete to authenticated
  using (public.can_manage_event(event_id));

create policy "date_votes_select" on public.event_date_votes for select to authenticated
  using (public.is_group_member(group_id));
create policy "date_votes_insert" on public.event_date_votes for insert to authenticated
  with check (public.is_group_member(group_id) and user_id = (select auth.uid()));
create policy "date_votes_update" on public.event_date_votes for update to authenticated
  using (user_id = (select auth.uid()) and public.is_group_member(group_id))
  with check (user_id = (select auth.uid()) and public.is_group_member(group_id));
create policy "date_votes_delete" on public.event_date_votes for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "rsvps_select" on public.event_rsvps for select to authenticated
  using (public.is_group_member(group_id));
create policy "rsvps_insert" on public.event_rsvps for insert to authenticated
  with check (public.is_group_member(group_id) and user_id = (select auth.uid()));
create policy "rsvps_update" on public.event_rsvps for update to authenticated
  using (user_id = (select auth.uid()) and public.is_group_member(group_id))
  with check (user_id = (select auth.uid()) and public.is_group_member(group_id));
create policy "rsvps_delete" on public.event_rsvps for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "program_select" on public.event_program_items for select to authenticated
  using (public.is_group_member(group_id));
create policy "program_insert" on public.event_program_items for insert to authenticated
  with check (public.can_manage_event(event_id));
create policy "program_update" on public.event_program_items for update to authenticated
  using (public.can_manage_event(event_id)) with check (public.can_manage_event(event_id));
create policy "program_delete" on public.event_program_items for delete to authenticated
  using (public.can_manage_event(event_id));

create policy "comments_select" on public.event_comments for select to authenticated
  using (public.is_group_member(group_id));
create policy "comments_insert" on public.event_comments for insert to authenticated
  with check (public.is_group_member(group_id) and user_id = (select auth.uid()));
create policy "comments_delete" on public.event_comments for delete to authenticated
  using (
    public.is_group_member(group_id)
    and (user_id = (select auth.uid()) or public.is_group_admin(group_id))
  );
