"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser, requireGroup } from "@/lib/auth/dal";
import { loadDutchGame } from "@/lib/data/dutch";
import { DUTCH_TARGET_SCORE, validateRound } from "@/lib/domain/dutch";
import {
  createDutchGameSchema,
  dutchGameRefSchema,
  dutchPointsSchema,
} from "@/lib/validation/dutch";
import type { ActionState } from "./result";

export async function createDutchGameAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = createDutchGameSchema.safeParse({
    groupId: formData.get("groupId"),
    memberIds: formData.getAll("memberIds"),
    guestNames: formData
      .getAll("guestNames")
      .map((n) => (typeof n === "string" ? n : ""))
      .filter((n) => n.trim() !== ""),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  await requireGroup(parsed.data.groupId);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_dutch_game", {
    p_group_id: parsed.data.groupId,
    p_member_ids: parsed.data.memberIds,
    p_guest_names: parsed.data.guestNames,
    p_target_score: DUTCH_TARGET_SCORE,
  });
  if (error?.code === "23505") {
    return { error: "Gastnamen müssen eindeutig sein." };
  }
  if (error) console.error("create_dutch_game failed", error.code, error.message);
  if (error || !data) return { error: "Das Spiel konnte nicht gestartet werden." };

  redirect(`/g/${parsed.data.groupId}/dutch/${data}`);
}

export async function addDutchRoundAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const ref = dutchGameRefSchema.safeParse({
    groupId: formData.get("groupId"),
    gameId: formData.get("gameId"),
  });
  if (!ref.success) return { error: "Ungültiges Spiel." };

  await requireGroup(ref.data.groupId);
  const game = await loadDutchGame(ref.data.groupId, ref.data.gameId);
  if (!game) return { error: "Spiel nicht gefunden." };
  const replaceRequested = formData.get("replaceLast") === "1";
  // A finished game may only be corrected, never extended.
  if (game.result.status === "finished" && !replaceRequested) {
    return { error: "Das Spiel ist bereits beendet." };
  }

  // One field per player: "score:<player id>".
  const scores: Record<string, number> = {};
  for (const player of game.players) {
    const raw = formData.get(`score:${player.id}`);
    // An empty field counts as 0, like on a paper score sheet.
    const parsed = dutchPointsSchema.safeParse(
      typeof raw === "string" && raw.trim() === "" ? "0" : raw,
    );
    if (!parsed.success) {
      return { error: `${player.name}: ${parsed.error.issues[0].message}` };
    }
    scores[player.id] = parsed.data;
  }

  const validation = validateRound(
    game.players.map((p) => p.id),
    scores,
  );
  if (!validation.ok) return { error: "Die Eingabe ist unvollständig." };

  const supabase = await createClient();
  // "Correct last round": replaced atomically in the database.
  const replace = formData.get("replaceLast") === "1" && game.rounds.length > 0;
  const { error } = replace
    ? await supabase.rpc("replace_last_dutch_round", {
        p_game_id: game.id,
        p_scores: validation.scores,
      })
    : await supabase.rpc("add_dutch_round", {
        p_game_id: game.id,
        p_scores: validation.scores,
      });
  if (error) {
    if (error.code !== "P0001") console.error("add_dutch_round failed", error.code, error.message);
    return {
      error:
        error.code === "P0001"
          ? "Das Spiel ist bereits beendet."
          : `Die Runde konnte nicht gespeichert werden (Fehler ${error.code ?? "unbekannt"}).`,
    };
  }

  revalidatePath(`/g/${game.groupId}/dutch/${game.id}`);
  if (replace) redirect(`/g/${game.groupId}/dutch/${game.id}`);
  return undefined;
}

export async function undoDutchRoundAction(formData: FormData): Promise<void> {
  const ref = dutchGameRefSchema.safeParse({
    groupId: formData.get("groupId"),
    gameId: formData.get("gameId"),
  });
  if (!ref.success) return;
  await requireGroup(ref.data.groupId);

  const supabase = await createClient();
  await supabase.rpc("delete_last_dutch_round", { p_game_id: ref.data.gameId });
  revalidatePath(`/g/${ref.data.groupId}/dutch/${ref.data.gameId}`);
}

export async function deleteDutchGameAction(formData: FormData): Promise<void> {
  await getCurrentUser();
  const ref = dutchGameRefSchema.safeParse({
    groupId: formData.get("groupId"),
    gameId: formData.get("gameId"),
  });
  if (!ref.success) return;
  await requireGroup(ref.data.groupId);

  // RLS: only the creator or a group admin may delete.
  const supabase = await createClient();
  await supabase
    .from("dutch_games")
    .delete()
    .eq("id", ref.data.gameId)
    .eq("group_id", ref.data.groupId);

  redirect(`/g/${ref.data.groupId}/dutch`);
}
