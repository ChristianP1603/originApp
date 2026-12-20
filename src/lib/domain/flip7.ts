/**
 * Flip 7 scoring. Pure functions only: no React, Next.js or Supabase.
 *
 * Rules as confirmed by the group:
 * - Only the total of each round per player is entered (0 for a bust).
 *   Totals may be negative ("With a Vengeance" Brutal mode).
 * - The game ends after the round in which at least one player reaches
 *   the target score (200 by default). The whole round is always played out.
 * - The highest total wins. If several players share the highest total,
 *   all of them win.
 */

export const FLIP7_TARGET_SCORE = 200;

/** Upper bound for a single round total; protects against typos. */
export const FLIP7_MAX_ROUND_POINTS = 500;

/**
 * Lower bound for a single round total. Negative rounds exist in the
 * "With a Vengeance" Brutal mode (modifiers and Flip 7 penalties).
 */
export const FLIP7_MIN_ROUND_POINTS = -100;

export type Flip7Round = {
  /** Player id -> points of this round. */
  scores: Readonly<Record<string, number>>;
};

export type Flip7Standing = {
  playerId: string;
  total: number;
  /** 1 = best. Players with equal totals share a rank (competition ranking). */
  rank: number;
};

export type Flip7Result =
  | { status: "running"; standings: Flip7Standing[] }
  | { status: "finished"; standings: Flip7Standing[]; winnerIds: string[] };

export function isValidRoundPoints(points: number): boolean {
  return (
    Number.isInteger(points) &&
    points >= FLIP7_MIN_ROUND_POINTS &&
    points <= FLIP7_MAX_ROUND_POINTS
  );
}

/** Sum of all rounds per player. Every player appears, even with 0. */
export function computeTotals(
  playerIds: readonly string[],
  rounds: readonly Flip7Round[],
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
 * Sorted standings (highest total first). Ties keep the order of
 * `playerIds`, so the result is deterministic.
 */
export function computeStandings(
  playerIds: readonly string[],
  rounds: readonly Flip7Round[],
): Flip7Standing[] {
  const totals = computeTotals(playerIds, rounds);
  const sorted = playerIds
    .map((playerId, index) => ({ playerId, total: totals[playerId], index }))
    .sort((a, b) => b.total - a.total || a.index - b.index);

  let rank = 0;
  return sorted.map((entry, i) => {
    if (i === 0 || entry.total < sorted[i - 1].total) rank = i + 1;
    return { playerId: entry.playerId, total: entry.total, rank };
  });
}

export function evaluateGame(
  playerIds: readonly string[],
  rounds: readonly Flip7Round[],
  targetScore: number = FLIP7_TARGET_SCORE,
): Flip7Result {
  const standings = computeStandings(playerIds, rounds);
  const top = standings[0];

  if (!top || top.total < targetScore) {
    return { status: "running", standings };
  }

  const winnerIds = standings.filter((s) => s.rank === 1).map((s) => s.playerId);
  return { status: "finished", standings, winnerIds };
}

export type RoundValidation =
  | { ok: true; scores: Record<string, number> }
  | { ok: false; error: "missing_player" | "unknown_player" | "invalid_points" };

/**
 * Validates the input of one round: exactly one valid score per player.
 */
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
