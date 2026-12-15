/** Splits a textarea into poll options: one per line, trimmed, no blanks or duplicates. */
export function parseOptionLines(text: string): string[] {
  const seen = new Set<string>();
  const options: string[] = [];
  for (const line of text.split(/\r\n|\r|\n/)) {
    const label = line.trim();
    if (!label) continue;
    const key = label.toLocaleLowerCase("de-DE");
    if (seen.has(key)) continue;
    seen.add(key);
    options.push(label);
  }
  return options;
}

export type PollVote = { optionId: string; userId: string };

export type OptionResult = {
  optionId: string;
  count: number;
  /** Share of all voters who chose this option, rounded to whole percent. */
  percent: number;
  leading: boolean;
};

/**
 * Counts votes per option. `voters` is the number of distinct people who voted,
 * which is the base for the percentages (in a poll with multiple choice the
 * shares can add up to more than 100). Ties share the lead; without any vote
 * nobody leads.
 */
export function tallyPoll(
  optionIds: readonly string[],
  votes: readonly PollVote[],
): { options: OptionResult[]; voters: number } {
  const known = new Set(optionIds);
  const counts = new Map<string, number>(optionIds.map((id) => [id, 0]));
  const voters = new Set<string>();

  const seen = new Set<string>();
  for (const v of votes) {
    if (!known.has(v.optionId)) continue;
    const key = `${v.optionId}:${v.userId}`;
    if (seen.has(key)) continue; // a person counts once per option
    seen.add(key);
    counts.set(v.optionId, (counts.get(v.optionId) ?? 0) + 1);
    voters.add(v.userId);
  }

  const max = Math.max(0, ...counts.values());
  return {
    voters: voters.size,
    options: optionIds.map((optionId) => {
      const count = counts.get(optionId) ?? 0;
      return {
        optionId,
        count,
        percent: voters.size === 0 ? 0 : Math.round((count * 100) / voters.size),
        leading: max > 0 && count === max,
      };
    }),
  };
}
