-- Polls on the pinboard. Organisers create and close them, every member votes.
-- Votes are written only through cast_poll_vote so that single-choice polls
-- stay consistent and closed polls reject votes.

create table public.polls (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete restrict,
  question text not null check (char_length(trim(question)) between 1 and 200),
  multiple boolean not null default false,
  closed boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, group_id)
);

create table public.poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null,
  group_id uuid not null,
  label text not null check (char_length(trim(label)) between 1 and 100),
  position smallint not null check (position >= 0),
  unique (id, poll_id),
  unique (poll_id, position),
  foreign key (poll_id, group_id) references public.polls (id, group_id) on delete cascade
);

create table public.poll_votes (
  option_id uuid not null,
  poll_id uuid not null,
  group_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (option_id, user_id),
  foreign key (option_id, poll_id) references public.poll_options (id, poll_id) on delete cascade
);

create index polls_group_idx on public.polls (group_id, created_at desc);
create index poll_votes_poll_idx on public.poll_votes (poll_id);

alter table public.polls enable row level security;
alter table public.poll_options enable row level security;
alter table public.poll_votes enable row level security;

revoke all on public.polls, public.poll_options, public.poll_votes from anon;
revoke insert, update, delete on public.polls, public.poll_options, public.poll_votes from authenticated;
grant update (closed) on public.polls to authenticated;
grant delete on public.polls to authenticated;

create policy "polls_select" on public.polls for select to authenticated
  using (public.is_group_member(group_id));
create policy "polls_update" on public.polls for update to authenticated
  using (public.is_group_orga(group_id)) with check (public.is_group_orga(group_id));
create policy "polls_delete" on public.polls for delete to authenticated
  using (public.is_group_orga(group_id));

create policy "poll_options_select" on public.poll_options for select to authenticated
  using (public.is_group_member(group_id));
create policy "poll_votes_select" on public.poll_votes for select to authenticated
  using (public.is_group_member(group_id));

-- Creates a poll with 2 to 10 options in one step. Organisers only.
create function public.create_poll(
  p_group_id uuid,
  p_question text,
  p_multiple boolean,
  p_options text[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_poll uuid;
  v_count integer := coalesce(array_length(p_options, 1), 0);
  i integer;
begin
  if (select auth.uid()) is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if not public.is_group_orga(p_group_id) then
    raise exception 'only organisers can create polls' using errcode = '42501';
  end if;
  if v_count < 2 or v_count > 10 then
    raise exception 'a poll needs 2 to 10 options' using errcode = '22023';
  end if;

  insert into public.polls (group_id, created_by, question, multiple)
  values (p_group_id, (select auth.uid()), p_question, p_multiple)
  returning id into v_poll;

  for i in 1 .. v_count loop
    insert into public.poll_options (poll_id, group_id, label, position)
    values (v_poll, p_group_id, p_options[i], i - 1);
  end loop;

  return v_poll;
end;
$$;

-- Selects or unselects an option for the caller. In a single-choice poll,
-- selecting an option replaces the previous choice.
create function public.cast_poll_vote(p_option_id uuid, p_selected boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_poll public.polls;
  v_option public.poll_options;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select * into v_option from public.poll_options where id = p_option_id;
  if not found or not public.is_group_member(v_option.group_id) then
    raise exception 'option not found' using errcode = 'P0002';
  end if;

  select * into v_poll from public.polls where id = v_option.poll_id for update;
  if v_poll.closed then
    raise exception 'poll is closed' using errcode = 'P0001';
  end if;

  if p_selected then
    if not v_poll.multiple then
      delete from public.poll_votes where poll_id = v_poll.id and user_id = v_user;
    end if;
    insert into public.poll_votes (option_id, poll_id, group_id, user_id)
    values (p_option_id, v_poll.id, v_poll.group_id, v_user)
    on conflict do nothing;
  else
    delete from public.poll_votes where option_id = p_option_id and user_id = v_user;
  end if;
end;
$$;

revoke execute on function public.create_poll(uuid, text, boolean, text[]) from public, anon;
revoke execute on function public.cast_poll_vote(uuid, boolean) from public, anon;
grant execute on function public.create_poll(uuid, text, boolean, text[]) to authenticated;
grant execute on function public.cast_poll_vote(uuid, boolean) to authenticated;
