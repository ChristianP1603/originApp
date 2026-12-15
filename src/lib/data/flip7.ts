import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import {
  evaluateGame,
  type Flip7Result,
  type Flip7Round,
} from "@/lib/domain/flip7";

export type Flip7Player = { id: string; name: string };

export type Flip7GameData = {
  id: string;
  groupId: string;
  targetScore: number;
  createdAt: string;
  players: Flip7Player[];
  rounds: Flip7Round[];
  result: Flip7Result;
};

type RawScore = { round_number: number; user_id: string; points: number };

export function buildGame(input: {
  id: string;
  groupId: string;
  targetScore: number;
  createdAt: string;
  players: Flip7Player[];
  scores: RawScore[];
}): Flip7GameData {
  const byRound = new Map<number, Record<string, number>>();
  for (const s of input.scores) {
    const round = byRound.get(s.round_number) ?? {};
    round[s.user_id] = s.points;
    byRound.set(s.round_number, round);
  }
  const rounds: Flip7Round[] = [...byRound.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, scores]) => ({ scores }));

  const playerIds = input.players.map((p) => p.id);
  return {
    id: input.id,
    groupId: input.groupId,
    targetScore: input.targetScore,
    createdAt: input.createdAt,
    players: input.players,
    rounds,
    result: evaluateGame(playerIds, rounds, input.targetScore),
  };
}

/** Loads one game with players, rounds and the derived result (RLS applies). */
export const loadFlip7Game = cache(
  async (groupId: string, gameId: string): Promise<Flip7GameData | null> => {
    const supabase = await createClient();

    const { data: game } = await supabase
      .from("flip7_games")
      .select("id, group_id, target_score, created_at")
      .eq("id", gameId)
      .eq("group_id", groupId)
      .maybeSingle();
    if (!game) return null;

    const [{ data: players }, { data: scores }] = await Promise.all([
      supabase
        .from("flip7_players")
        .select("user_id, position, profiles!inner(display_name)")
        .eq("game_id", gameId)
        .order("position", { ascending: true }),
      supabase
        .from("flip7_scores")
        .select("round_number, user_id, points")
        .eq("game_id", gameId),
    ]);

    return buildGame({
      id: game.id,
      groupId: game.group_id,
      targetScore: game.target_score,
      createdAt: game.created_at,
      players: (players ?? []).map((p) => ({
        id: p.user_id,
        name: p.profiles.display_name,
      })),
      scores: scores ?? [],
    });
  },
);

export type Flip7GameSummary = {
  id: string;
  createdAt: string;
  playerNames: string[];
  roundCount: number;
  finished: boolean;
  winnerNames: string[];
};

export async function listFlip7Games(groupId: string): Promise<Flip7GameSummary[]> {
  const supabase = await createClient();

  const { data: games } = await supabase
    .from("flip7_games")
    .select("id, target_score, created_at")
    .eq("group_id", groupId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (!games || games.length === 0) return [];

  const ids = games.map((g) => g.id);
  const [{ data: players }, { data: scores }] = await Promise.all([
    supabase
      .from("flip7_players")
      .select("game_id, user_id, position, profiles!inner(display_name)")
      .in("game_id", ids)
      .order("position", { ascending: true }),
    supabase
      .from("flip7_scores")
      .select("game_id, round_number, user_id, points")
      .in("game_id", ids),
  ]);

  return games.map((g) => {
    const data = buildGame({
      id: g.id,
      groupId,
      targetScore: g.target_score,
      createdAt: g.created_at,
      players: (players ?? [])
        .filter((p) => p.game_id === g.id)
        .map((p) => ({ id: p.user_id, name: p.profiles.display_name })),
      scores: (scores ?? []).filter((s) => s.game_id === g.id),
    });
    const names = new Map(data.players.map((p) => [p.id, p.name]));
    return {
      id: g.id,
      createdAt: g.created_at,
      playerNames: data.players.map((p) => p.name),
      roundCount: data.rounds.length,
      finished: data.result.status === "finished",
      winnerNames:
        data.result.status === "finished"
          ? data.result.winnerIds.map((id) => names.get(id) ?? "?")
          : [],
    };
  });
}
