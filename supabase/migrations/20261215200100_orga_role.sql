-- Role "orga": manages events (create, edit, delete, program, date polls,
-- comments). Plain members can still answer, vote and comment and use all
-- other modules. The owner can do everything and assigns the role.

create function public.is_group_orga(p_group_id uuid)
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
      and m.role in ('owner', 'orga', 'admin')
  );
$$;

revoke execute on function public.is_group_orga(uuid) from public, anon;
grant execute on function public.is_group_orga(uuid) to authenticated;

-- Event management is now a matter of role, not of who created the event.
create or replace function public.can_manage_event(p_event_id uuid)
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
      and public.is_group_orga(e.group_id)
  );
$$;

drop policy "events_insert" on public.events;
create policy "events_insert" on public.events for insert to authenticated
  with check (public.is_group_orga(group_id) and created_by = (select auth.uid()));

drop policy "comments_delete" on public.event_comments;
create policy "comments_delete" on public.event_comments for delete to authenticated
  using (
    public.is_group_member(group_id)
    and (user_id = (select auth.uid()) or public.is_group_orga(group_id))
  );

-- Admins may also remove organisers; the owner can never be removed.
drop policy "group_members_delete_self_or_admin" on public.group_members;
create policy "group_members_delete_self_or_admin" on public.group_members
  for delete to authenticated
  using (
    role <> 'owner'
    and (
      user_id = (select auth.uid())
      or (role in ('member', 'orga') and public.is_group_admin(group_id))
    )
  );

-- Only the owner assigns roles, and only between member and orga.
create function public.set_member_role(
  p_group_id uuid,
  p_user_id uuid,
  p_role public.group_role
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current public.group_role;
begin
  if not exists (
    select 1 from public.group_members m
    where m.group_id = p_group_id
      and m.user_id = (select auth.uid())
      and m.role = 'owner'
  ) then
    raise exception 'only the owner can change roles' using errcode = '42501';
  end if;

  if p_role not in ('member', 'orga') then
    raise exception 'role must be member or orga' using errcode = '22023';
  end if;

  select role into v_current
  from public.group_members
  where group_id = p_group_id and user_id = p_user_id
  for update;

  if not found then
    raise exception 'user is not a member' using errcode = 'P0002';
  end if;
  if v_current = 'owner' then
    raise exception 'the role of the owner cannot be changed' using errcode = '22023';
  end if;

  update public.group_members
  set role = p_role
  where group_id = p_group_id and user_id = p_user_id;
end;
$$;

revoke execute on function public.set_member_role(uuid, uuid, public.group_role) from public, anon;
grant execute on function public.set_member_role(uuid, uuid, public.group_role) to authenticated;
