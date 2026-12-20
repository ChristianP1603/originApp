/**
 * Dutch scoring. Pure functions only: no React, Next.js or Supabase.
 *
 * Rules as confirmed by the group:
 * - Cards are worth 1-10, but only the sum of each round per player is entered.
 * - A round total may be negative (a player can go into the next round
 *   with e.g. -8), so totals can be negative as well.
 * - The game ends after the round in which at least one player reaches
 *   the target score (50 by default). The whole round is always played out.
 * - The LOWEST total wins. If several players share the lowest total,
 *   all of them win.
 */

export const DUTCH_TARGET_SCORE = 50;

/** Bounds for a single round total; protect against typos. */
export const DUTCH_MIN_ROUND_POINTS = -100;
export const DUTCH_MAX_ROUND_POINTS = 100;

export type DutchRound = {
  /** Player id -> points of this round. */
  scores: Readonly<Record<string, number>>;
};

export type DutchStanding = {
  playerId: string;
  total: number;
  /** 1 = best (lowest). Players with equal totals share a rank. */
  rank: number;
};

export type DutchResult =
  | { status: "running"; standings: DutchStanding[] }
  | { status: "finished"; standings: DutchStanding[]; winnerIds: string[] };

export function isValidRoundPoints(points: number): boolean {
  return (
    Number.isInteger(points) &&
    points >= DUTCH_MIN_ROUND_POINTS &&
    points <= DUTCH_MAX_ROUND_POINTS
  );
}

/** Sum of all rounds per player. Every player appears, even with 0. */
export function computeTotals(
  playerIds: readonly string[],
  rounds: readonly DutchRound[],
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const id of playerIds) totals[id] = 0;

  for (const round of rounds) {
    for (const id of playerIds) {
      totals[id] += round.scores[id] ?? 0;
    }
  }
  return totals;
}

/**
 * Sorted standings (lowest total first). Ties keep the order of
 * `playerIds`, so the result is deterministic.
 */
export function computeStandings(
  playerIds: readonly string[],
  rounds: readonly DutchRound[],
): DutchStanding[] {
  const totals = computeTotals(playerIds, rounds);
  const sorted = playerIds
    .map((playerId, index) => ({ playerId, total: totals[playerId], index }))
    .sort((a, b) => a.total - b.total || a.index - b.index);

  let rank = 0;
  return sorted.map((entry, i) => {
    if (i === 0 || entry.total > sorted[i - 1].total) rank = i + 1;
    return { playerId: entry.playerId, total: entry.total, rank };
  });
}

/**
 * The game is finished once any player's total is at or above the target.
 * The winners are then the players with the lowest total.
 */
export function evaluateGame(
  playerIds: readonly string[],
  rounds: readonly DutchRound[],
  targetScore: number = DUTCH_TARGET_SCORE,
): DutchResult {
  const standings = computeStandings(playerIds, rounds);
  const highest = standings[standings.length - 1];

  if (!highest || highest.total < targetScore) {
    return { status: "running", standings };
  }

  const winnerIds = standings.filter((s) => s.rank === 1).map((s) => s.playerId);
  return { status: "finished", standings, winnerIds };
}

export type RoundValidation =
  | { ok: true; scores: Record<string, number> }
  | { ok: false; error: "missing_player" | "unknown_player" | "invalid_points" };

/** Validates the input of one round: exactly one valid score per player. */
export function validateRound(
  playerIds: readonly string[],
  scores: Readonly<Record<string, number>>,
): RoundValidation {
  const known = new Set(playerIds);
  for (const id of Object.keys(scores)) {
    if (!known.has(id)) return { ok: false, error: "unknown_player" };
  }

  const result: Record<string, number> = {};
  for (const id of playerIds) {
    const points = scores[id];
    if (points === undefined) return { ok: false, error: "missing_player" };
    if (!isValidRoundPoints(points)) return { ok: false, error: "invalid_points" };
    result[id] = points;
  }
  return { ok: true, scores: result };
}
