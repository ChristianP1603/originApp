-- Foundation: profiles, groups, memberships, invites and row level security.
--
-- Access model: every row of group-owned data is visible only to members of
-- that group. Membership checks go through security definer helpers so that
-- policies on group_members do not recurse into themselves.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 2048),
  created_at timestamptz not null default now()
);

comment on table public.profiles is 'Public profile of an authenticated user, created on sign-up.';

-- Create a profile for every new auth user, using the name Google provides.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Unbekannt'
  );

  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    left(v_name, 80),
    left(new.raw_user_meta_data ->> 'avatar_url', 2048)
  );

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Groups and memberships
-- ---------------------------------------------------------------------------

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 80),
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now()
);

create type public.group_role as enum ('owner', 'admin', 'member');

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.group_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index group_members_user_id_idx on public.group_members (user_id);

-- Exactly one owner per group.
create unique index group_members_one_owner_idx
  on public.group_members (group_id)
  where role = 'owner';

create table public.group_invites (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  revoked_at timestamptz,
  check (expires_at > created_at)
);

create index group_invites_group_id_idx on public.group_invites (group_id);

-- ---------------------------------------------------------------------------
-- Membership helpers (security definer: they bypass RLS on group_members,
-- which is what prevents infinite recursion in the policies below).
-- ---------------------------------------------------------------------------

create function public.is_group_member(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members m
    where m.group_id = p_group_id
      and m.user_id = (select auth.uid())
  );
$$;

create function public.is_group_admin(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members m
    where m.group_id = p_group_id
      and m.user_id = (select auth.uid())
      and m.role in ('owner', 'admin')
  );
$$;

create function public.shares_group_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members mine
    join public.group_members theirs on theirs.group_id = mine.group_id
    where mine.user_id = (select auth.uid())
      and theirs.user_id = p_user_id
  );
$$;

-- ---------------------------------------------------------------------------
-- RPCs for operations that must be atomic or need to see rows the caller
-- cannot read yet.
-- ---------------------------------------------------------------------------

-- Creates a group and makes the caller its owner in one transaction.
create function public.create_group(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_group_id uuid;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  insert into public.groups (name, created_by)
  values (trim(p_name), v_user)
  returning id into v_group_id;

  insert into public.group_members (group_id, user_id, role)
  values (v_group_id, v_user, 'owner');

  return v_group_id;
end;
$$;

-- Returns the group name for a valid invite token, without joining.
create function public.get_invite_preview(p_token text)
returns table (group_id uuid, group_name text, already_member boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.name, public.is_group_member(g.id)
  from public.group_invites i
  join public.groups g on g.id = i.group_id
  where (select auth.uid()) is not null
    and i.token = p_token
    and i.revoked_at is null
    and i.expires_at > now();
$$;

-- Joins the group behind a valid invite token. Idempotent.
create function public.accept_invite(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_group_id uuid;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select i.group_id into v_group_id
  from public.group_invites i
  where i.token = p_token
    and i.revoked_at is null
    and i.expires_at > now();

  if v_group_id is null then
    raise exception 'invalid or expired invite' using errcode = 'P0002';
  end if;

  insert into public.group_members (group_id, user_id, role)
  values (v_group_id, v_user, 'member')
  on conflict (group_id, user_id) do nothing;

  return v_group_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges: nothing for anon, functions only for signed-in users.
-- ---------------------------------------------------------------------------

revoke all on public.profiles, public.groups, public.group_members, public.group_invites from anon;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.is_group_member(uuid) from public, anon;
revoke execute on function public.is_group_admin(uuid) from public, anon;
revoke execute on function public.shares_group_with(uuid) from public, anon;
revoke execute on function public.create_group(text) from public, anon;
revoke execute on function public.get_invite_preview(text) from public, anon;
revoke execute on function public.accept_invite(text) from public, anon;

grant execute on function public.is_group_member(uuid) to authenticated;
grant execute on function public.is_group_admin(uuid) to authenticated;
grant execute on function public.shares_group_with(uuid) to authenticated;
grant execute on function public.create_group(text) to authenticated;
grant execute on function public.get_invite_preview(text) to authenticated;
grant execute on function public.accept_invite(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_invites enable row level security;

-- profiles: see yourself and people you share a group with; edit only yourself.
create policy "profiles_select_self_or_group_mates"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.shares_group_with(id));

create policy "profiles_update_self"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- groups: members read, admins rename, owner deletes. Creation via create_group().
create policy "groups_select_members"
  on public.groups for select to authenticated
  using (public.is_group_member(id));

create policy "groups_update_admins"
  on public.groups for update to authenticated
  using (public.is_group_admin(id))
  with check (public.is_group_admin(id));

create policy "groups_delete_owner"
  on public.groups for delete to authenticated
  using (
    exists (
      select 1 from public.group_members m
      where m.group_id = groups.id
        and m.user_id = (select auth.uid())
        and m.role = 'owner'
    )
  );

-- group_members: members see the member list. Joining happens via
-- create_group() / accept_invite(); there is no insert or update policy.
create policy "group_members_select_members"
  on public.group_members for select to authenticated
  using (public.is_group_member(group_id));

-- A member may leave (except the owner); admins may remove plain members.
create policy "group_members_delete_self_or_admin"
  on public.group_members for delete to authenticated
  using (
    role <> 'owner'
    and (
      user_id = (select auth.uid())
      or (role = 'member' and public.is_group_admin(group_id))
    )
  );

-- group_invites: only admins of the group see, create and revoke invites.
create policy "group_invites_select_admins"
  on public.group_invites for select to authenticated
  using (public.is_group_admin(group_id));

create policy "group_invites_insert_admins"
  on public.group_invites for insert to authenticated
  with check (
    public.is_group_admin(group_id)
    and created_by = (select auth.uid())
  );

create policy "group_invites_update_admins"
  on public.group_invites for update to authenticated
  using (public.is_group_admin(group_id))
  with check (public.is_group_admin(group_id));

-- Column-level restriction: updates may only touch revoked_at / name.
revoke update on public.group_invites from authenticated;
grant update (revoked_at) on public.group_invites to authenticated;

revoke update on public.groups from authenticated;
grant update (name) on public.groups to authenticated;

revoke update on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;

-- Invite tokens are always generated by the database, never by the client.
revoke insert on public.group_invites from authenticated;
grant insert (group_id, created_by, expires_at) on public.group_invites to authenticated;

alter table public.group_invites
  add constraint group_invites_max_lifetime
  check (expires_at <= created_at + interval '30 days');

-- Groups and memberships are only created through the RPCs above.
revoke insert on public.groups from authenticated;
revoke insert, update on public.group_members from authenticated;
revoke insert, delete on public.profiles from authenticated;
