-- New members are included in existing group expenses that were split equally
-- among all previous members (no trip, no custom split). Everything else
-- stays untouched and can be adjusted by hand.
create function public.include_new_member_in_expenses()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  e record;
  v_ids uuid[];
  v_n integer;
  v_base integer;
  v_rem integer;
  v_prev integer;
begin
  select count(*) into v_prev from public.group_members
    where group_id = new.group_id and user_id <> new.user_id;
  if v_prev = 0 then
    return null;
  end if;

  select array_agg(user_id order by user_id::text collate "C") into v_ids
    from public.group_members where group_id = new.group_id;
  v_n := array_length(v_ids, 1);

  for e in
    select x.id, x.amount_cents, x.description
    from public.expenses x
    where x.group_id = new.group_id
      and x.trip_id is null
      and (select count(*) from public.expense_shares s where s.expense_id = x.id) = v_prev
      and not exists (
        select 1 from public.expense_shares s
        where s.expense_id = x.id
          and not exists (
            select 1 from public.group_members m
            where m.group_id = new.group_id and m.user_id = s.user_id and m.user_id <> new.user_id
          )
      )
      and (select max(share_cents) - min(share_cents) from public.expense_shares s where s.expense_id = x.id) <= 1
  loop
    v_base := e.amount_cents / v_n;
    v_rem := e.amount_cents % v_n;
    delete from public.expense_shares where expense_id = e.id;
    insert into public.expense_shares (expense_id, group_id, user_id, share_cents)
    select e.id, new.group_id, u.id,
           v_base + case when u.ord <= v_rem then 1 else 0 end
    from unnest(v_ids) with ordinality as u(id, ord);
    insert into public.expense_activity (group_id, actor_id, kind, summary, amount_cents)
    values (new.group_id, new.user_id, 'expense_updated',
            e.description || ' (neues Mitglied einbezogen)', e.amount_cents);
  end loop;
  return null;
end;
$$;

revoke execute on function public.include_new_member_in_expenses() from public, anon, authenticated;

create trigger group_members_include_in_expenses
  after insert on public.group_members
  for each row execute function public.include_new_member_in_expenses();

-- Members are removed by the owner or an admin only; nobody leaves on their own.
drop policy "group_members_delete_self_or_admin" on public.group_members;
create policy "group_members_delete_by_admin" on public.group_members
  for delete to authenticated
  using (
    role in ('member', 'orga')
    and public.is_group_admin(group_id)
  );
