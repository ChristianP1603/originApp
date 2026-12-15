/**
 * Statistics derived from games, expenses and events. Pure functions; every
 * number is computed from the raw records, nothing is stored.
 */

export type Flip7StatsGame = {
  /** Players of the game with a stable key: user id for members, "guest:<name>" for guests. */
  players: { id: string; key: string; name: string; isGuest: boolean }[];
  /** Player id -> points, one entry per round. */
  rounds: { scores: Readonly<Record<string, number>> }[];
  /** Player ids that won (empty while the game is running). */
  winnerIds: string[];
  finished: boolean;
};

export type Flip7PlayerStats = {
  key: string;
  name: string;
  isGuest: boolean;
  /** Finished games the person took part in. */
  games: number;
  wins: number;
  /** wins / games, 0 without games. */
  winRate: number;
  rounds: number;
  totalPoints: number;
  /** Average points per round, rounded to one decimal. */
  averagePerRound: number;
  bestRound: number;
};

/** Per-person Flip 7 statistics over finished games (running games are ignored). */
export function computeFlip7Stats(games: readonly Flip7StatsGame[]): Flip7PlayerStats[] {
  const map = new Map<string, Flip7PlayerStats>();

  for (const game of games) {
    if (!game.finished) continue;
    for (const player of game.players) {
      const entry =
        map.get(player.key) ??
        {
          key: player.key,
          name: player.name,
          isGuest: player.isGuest,
          games: 0, wins: 0, winRate: 0, rounds: 0,
          totalPoints: 0, averagePerRound: 0, bestRound: 0,
        };
      entry.games += 1;
      if (game.winnerIds.includes(player.id)) entry.wins += 1;
      for (const round of game.rounds) {
        const points = round.scores[player.id] ?? 0;
        entry.rounds += 1;
        entry.totalPoints += points;
        entry.bestRound = Math.max(entry.bestRound, points);
      }
      map.set(player.key, entry);
    }
  }

  const result = [...map.values()].map((e) => ({
    ...e,
    winRate: e.games === 0 ? 0 : e.wins / e.games,
    averagePerRound: e.rounds === 0 ? 0 : Math.round((e.totalPoints / e.rounds) * 10) / 10,
  }));
  return result.sort(
    (a, b) => b.wins - a.wins || b.winRate - a.winRate || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
  );
}

export type LeaderboardEntry = { key: string; name: string; value: number };

/**
 * Sorts descending by value; ties are ordered by name so that the result is
 * deterministic. Entries with a value of 0 are dropped.
 */
export function leaderboard(entries: readonly LeaderboardEntry[], limit = 5): LeaderboardEntry[] {
  return entries
    .filter((e) => e.value > 0)
    .sort((a, b) => b.value - a.value || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .slice(0, limit);
}

/** Total money paid per user in cents (what they advanced, not what they owe). */
export function totalPaidByUser(
  expenses: readonly { paidBy: string; amountCents: number }[],
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const e of expenses) totals[e.paidBy] = (totals[e.paidBy] ?? 0) + e.amountCents;
  return totals;
}

/** Users who owe money, biggest debt first: balances come from computeBalances(). */
export function debtors(
  balances: Readonly<Record<string, number>>,
): { userId: string; debtCents: number }[] {
  return Object.entries(balances)
    .filter(([, b]) => b < 0)
    .map(([userId, b]) => ({ userId, debtCents: -b }))
    .sort((a, b) => b.debtCents - a.debtCents || (a.userId < b.userId ? -1 : 1));
}

/** Number of "yes" answers per user over all events. */
export function attendanceCounts(
  rsvps: readonly { userId: string; response: "yes" | "maybe" | "no" }[],
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const r of rsvps) {
    if (r.response === "yes") counts[r.userId] = (counts[r.userId] ?? 0) + 1;
  }
  return counts;
}
