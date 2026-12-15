import "server-only";
import { createClient } from "@/lib/supabase/server";
import { buildGame } from "@/lib/data/flip7";
import {
  attendanceCounts,
  computeFlip7Stats,
  leaderboard,
  type Flip7PlayerStats,
  type LeaderboardEntry,
} from "@/lib/domain/stats";

export type GroupStats = {
  flip7: {
    finishedGames: number;
    players: Flip7PlayerStats[];
  };
  events: {
    total: number;
    mostAttended: LeaderboardEntry[];
    mostOrganised: LeaderboardEntry[];
  };
};

export async function loadGroupStats(groupId: string): Promise<GroupStats> {
  const supabase = await createClient();

  const [games, players, scores, members, events, rsvps] = await Promise.all([
    supabase.from("flip7_games").select("id, target_score, created_at").eq("group_id", groupId),
    supabase
      .from("flip7_players")
      .select("id, game_id, user_id, guest_name, position, profiles(display_name)")
      .eq("group_id", groupId)
      .order("position", { ascending: true }),
    supabase
      .from("flip7_scores")
      .select("game_id, round_number, player_id, points")
      .eq("group_id", groupId),
    supabase
      .from("group_members")
      .select("user_id, profiles!inner(display_name)")
      .eq("group_id", groupId),
    supabase.from("events").select("id, created_by").eq("group_id", groupId),
    supabase.from("event_rsvps").select("user_id, response").eq("group_id", groupId),
  ]);

  const names = new Map((members.data ?? []).map((m) => [m.user_id, m.profiles.display_name]));

  // Flip 7: reuse buildGame so that winners come from the same domain code.
  const statsGames = (games.data ?? []).map((g) => {
    const gamePlayers = (players.data ?? []).filter((p) => p.game_id === g.id);
    const built = buildGame({
      id: g.id,
      groupId,
      targetScore: g.target_score,
      createdAt: g.created_at,
      players: gamePlayers.map((p) => ({
        id: p.id,
        name: p.profiles?.display_name ?? p.guest_name ?? "Unbekannt",
        isGuest: p.profiles === null,
      })),
      scores: (scores.data ?? []).filter((s) => s.game_id === g.id),
    });
    return {
      players: gamePlayers.map((p) => ({
        id: p.id,
        key: p.user_id ? p.user_id : `guest:${(p.guest_name ?? "").trim().toLowerCase()}`,
        name: p.profiles?.display_name ?? p.guest_name ?? "Unbekannt",
        isGuest: p.user_id === null,
      })),
      rounds: built.rounds,
      winnerIds: built.result.status === "finished" ? built.result.winnerIds : [],
      finished: built.result.status === "finished",
    };
  });

  const attended = attendanceCounts(
    (rsvps.data ?? []).map((r) => ({ userId: r.user_id, response: r.response })),
  );
  const organised: Record<string, number> = {};
  for (const e of events.data ?? []) organised[e.created_by] = (organised[e.created_by] ?? 0) + 1;

  const toEntries = (counts: Record<string, number>): LeaderboardEntry[] =>
    Object.entries(counts).map(([userId, value]) => ({
      key: userId,
      name: names.get(userId) ?? "Ehemaliges Mitglied",
      value,
    }));

  return {
    flip7: {
      finishedGames: statsGames.filter((g) => g.finished).length,
      players: computeFlip7Stats(statsGames),
    },
    events: {
      total: (events.data ?? []).length,
      mostAttended: leaderboard(toEntries(attended)),
      mostOrganised: leaderboard(toEntries(organised)),
    },
  };
}
