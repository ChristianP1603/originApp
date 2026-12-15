-- Optional times of day. Safe to run more than once. Without a start time an event is all-day.
-- Times are local (Europe/Vienna). On multi-day events the start time belongs
-- to the first day and the end time to the last day.
alter table public.events
  add column if not exists start_time time,
  add column if not exists end_time time;

alter table public.events
  drop constraint if exists events_time_needs_start,
  drop constraint if exists events_time_needs_date,
  drop constraint if exists events_end_time_after_start;

alter table public.events
  add constraint events_time_needs_start check (end_time is null or start_time is not null),
  add constraint events_time_needs_date check (start_time is null or start_date is not null),
  add constraint events_end_time_after_start check (
    end_time is null or start_date <> end_date or end_time > start_time
  );

grant update (start_time, end_time) on public.events to authenticated;

-- The calendar feed now carries the times (return type changes, so recreate).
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
  start_time time,
  end_time time,
  updated_at timestamptz,
  group_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.title, e.description, e.location_text, e.location_url,
         e.start_date, e.end_date, e.start_time, e.end_time, e.updated_at, g.name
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
  order by e.start_date, e.start_time nulls first, e.id;
$$;

revoke execute on function public.calendar_feed_events(text) from public;
grant execute on function public.calendar_feed_events(text) to anon, authenticated;

-- Confirming a poll option sets dates only; times stay as entered.
