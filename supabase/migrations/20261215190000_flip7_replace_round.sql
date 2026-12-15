-- Flip 7: correct the most recent round in one step (delete + re-add in a
-- single transaction, so a failed correction never loses the old round).

create function public.replace_last_flip7_round(p_game_id uuid, p_scores jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Both functions check membership and lock the game row. The game can only
  -- be finished by its last round, so after deleting it, a new one is allowed.
  perform public.delete_last_flip7_round(p_game_id);
  return public.add_flip7_round(p_game_id, p_scores);
end;
$$;

revoke execute on function public.replace_last_flip7_round(uuid, jsonb) from public, anon;
grant execute on function public.replace_last_flip7_round(uuid, jsonb) to authenticated;
