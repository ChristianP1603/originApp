"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser, requireGroup } from "@/lib/auth/dal";
import { loadFlip7Game } from "@/lib/data/flip7";
import { validateRound } from "@/lib/domain/flip7";
import {
  createFlip7GameSchema,
  flip7GameRefSchema,
  flip7PointsSchema,
} from "@/lib/validation/flip7";
import type { ActionState } from "./result";

export async function createFlip7GameAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = createFlip7GameSchema.safeParse({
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
  const { data, error } = await supabase.rpc("create_flip7_game", {
    p_group_id: parsed.data.groupId,
    p_member_ids: parsed.data.memberIds,
    p_guest_names: parsed.data.guestNames,
    p_target_score: 200,
  });
  if (error?.code === "23505") {
    return { error: "Gastnamen müssen eindeutig sein." };
  }
  if (error) console.error("create_flip7_game failed", error.code, error.message);
  if (error || !data) return { error: "Das Spiel konnte nicht gestartet werden." };

  redirect(`/g/${parsed.data.groupId}/flip7/${data}`);
}

export async function addFlip7RoundAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const ref = flip7GameRefSchema.safeParse({
    groupId: formData.get("groupId"),
    gameId: formData.get("gameId"),
  });
  if (!ref.success) return { error: "Ungültiges Spiel." };

  await requireGroup(ref.data.groupId);
  const game = await loadFlip7Game(ref.data.groupId, ref.data.gameId);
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
    // An empty field counts as 0 (bust), like on a paper score sheet.
    const parsed = flip7PointsSchema.safeParse(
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
    ? await supabase.rpc("replace_last_flip7_round", {
        p_game_id: game.id,
        p_scores: validation.scores,
      })
    : await supabase.rpc("add_flip7_round", {
        p_game_id: game.id,
        p_scores: validation.scores,
      });
  if (error) {
    if (error.code !== "P0001") console.error("add_flip7_round failed", error.code, error.message);
    return {
      error:
        error.code === "P0001"
          ? "Das Spiel ist bereits beendet."
          : `Die Runde konnte nicht gespeichert werden (Fehler ${error.code ?? "unbekannt"}).`,
    };
  }

  revalidatePath(`/g/${game.groupId}/flip7/${game.id}`);
  if (replace) redirect(`/g/${game.groupId}/flip7/${game.id}`);
  return undefined;
}

export async function undoFlip7RoundAction(formData: FormData): Promise<void> {
  const ref = flip7GameRefSchema.safeParse({
    groupId: formData.get("groupId"),
    gameId: formData.get("gameId"),
  });
  if (!ref.success) return;
  await requireGroup(ref.data.groupId);

  const supabase = await createClient();
  await supabase.rpc("delete_last_flip7_round", { p_game_id: ref.data.gameId });
  revalidatePath(`/g/${ref.data.groupId}/flip7/${ref.data.gameId}`);
}

export async function deleteFlip7GameAction(formData: FormData): Promise<void> {
  await getCurrentUser();
  const ref = flip7GameRefSchema.safeParse({
    groupId: formData.get("groupId"),
    gameId: formData.get("gameId"),
  });
  if (!ref.success) return;
  await requireGroup(ref.data.groupId);

  // RLS: only the creator or a group admin may delete.
  const supabase = await createClient();
  await supabase
    .from("flip7_games")
    .delete()
    .eq("id", ref.data.gameId)
    .eq("group_id", ref.data.groupId);

  redirect(`/g/${ref.data.groupId}/flip7`);
}
