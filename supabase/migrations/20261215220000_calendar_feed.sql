-- Calendar subscription (ICS feed). Safe to run more than once. Calendar apps cannot sign in, so every
-- person gets a long random token. The feed is read through a security
-- definer function that only returns that person's confirmed events.

-- Last change of an event, for LAST-MODIFIED in the feed.
alter table public.events add column if not exists updated_at timestamptz not null default now();

create or replace function public.touch_event_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists events_touch_updated_at on public.events;
create trigger events_touch_updated_at
  before update on public.events
  for each row execute function public.touch_event_updated_at();

create table if not exists public.calendar_tokens (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  created_at timestamptz not null default now()
);

alter table public.calendar_tokens enable row level security;
revoke all on public.calendar_tokens from anon, authenticated;

-- A person sees only their own token; it is created and rotated via functions.
grant select on public.calendar_tokens to authenticated;
drop policy if exists "calendar_tokens_select_own" on public.calendar_tokens;
create policy "calendar_tokens_select_own" on public.calendar_tokens
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.get_calendar_token()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text;
begin
  if (select auth.uid()) is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  insert into public.calendar_tokens (user_id)
  values ((select auth.uid()))
  on conflict (user_id) do nothing;

  select token into v_token from public.calendar_tokens where user_id = (select auth.uid());
  return v_token;
end;
$$;

-- Invalidates the old link, for example when it was shared by accident.
create or replace function public.rotate_calendar_token()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  if (select auth.uid()) is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  insert into public.calendar_tokens (user_id, token)
  values ((select auth.uid()), v_token)
  on conflict (user_id) do update set token = excluded.token, created_at = now();

  return v_token;
end;
$$;

-- Confirmed events with dates from all groups of the token's owner, except
-- events the person declined. Unknown token: empty result.
drop function if exists public.calendar_feed_events(text);
create function public.calendar_feed_events(p_token text)
returns table (
  id uuid,
  title text,
  description text,
  location_text text,
  location_url text,
  start_date date,
  end_date date,
  updated_at timestamptz,
  group_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.title, e.description, e.location_text, e.location_url,
         e.start_date, e.end_date, e.updated_at, g.name
  from public.calendar_tokens t
  join public.group_members m on m.user_id = t.user_id
  join public.events e on e.group_id = m.group_id
  join public.groups g on g.id = e.group_id
  where t.token = p_token
    and e.status = 'confirmed'
    and e.start_date is not null
    and not exists (
      select 1 from public.event_rsvps r
      where r.event_id = e.id and r.user_id = t.user_id and r.response = 'no'
    )
  order by e.start_date, e.id;
$$;

revoke execute on function public.get_calendar_token() from public, anon;
revoke execute on function public.rotate_calendar_token() from public, anon;
grant execute on function public.get_calendar_token() to authenticated;
grant execute on function public.rotate_calendar_token() to authenticated;
revoke execute on function public.calendar_feed_events(text) from public;
grant execute on function public.calendar_feed_events(text) to anon, authenticated;
