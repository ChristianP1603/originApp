/**
 * Event helpers: date formatting, RSVP summaries, date poll ranking and
 * program grouping. Pure functions; dates are ISO "YYYY-MM-DD" strings so
 * that time zones can never shift a day.
 */

export type Response = "yes" | "maybe" | "no";

const MONTHS_LONG = [
  "Januar", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember",
];
const MONTHS_SHORT = [
  "Jan.", "Feb.", "März", "Apr.", "Mai", "Juni",
  "Juli", "Aug.", "Sep.", "Okt.", "Nov.", "Dez.",
];
const WEEKDAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseIsoDate(iso: string): { y: number; m: number; d: number } | null {
  const match = ISO_DATE.exec(iso);
  if (!match) return null;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return null;
  }
  return { y, m, d };
}

export function isValidDateRange(start: string, end: string): boolean {
  return parseIsoDate(start) !== null && parseIsoDate(end) !== null && end >= start;
}

/** "17.–20. Dezember 2026", "30. Dez. 2026 – 2. Jan. 2027", "23. Dezember 2026". */
export function formatDateRange(startIso: string, endIso: string): string {
  const s = parseIsoDate(startIso);
  const e = parseIsoDate(endIso);
  if (!s || !e) return "";

  if (startIso === endIso) return `${s.d}. ${MONTHS_LONG[s.m - 1]} ${s.y}`;
  if (s.y === e.y && s.m === e.m) {
    return `${s.d}.–${e.d}. ${MONTHS_LONG[s.m - 1]} ${s.y}`;
  }
  const left = `${s.d}. ${MONTHS_SHORT[s.m - 1]}${s.y === e.y ? "" : ` ${s.y}`}`;
  return `${left} – ${e.d}. ${MONTHS_SHORT[e.m - 1]} ${e.y}`;
}

/** "19:30" or "19:30:00" -> "19:30"; null for anything else. */
export function normalizeTime(value: string | null | undefined): string | null {
  if (!value) return null;
  const m = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?$/.exec(value.trim());
  return m ? `${m[1]}:${m[2]}` : null;
}

/**
 * A range of days with optional times, e.g. "17.-20. Dezember 2026, ab 19:00 Uhr"
 * or "23. Dezember 2026, 18:00 bis 22:30 Uhr". Without a start time the event is
 * all-day and the result equals formatDateRange.
 */
export function formatWhen(
  startIso: string,
  endIso: string,
  startTime: string | null,
  endTime: string | null,
): string {
  const range = formatDateRange(startIso, endIso);
  const start = normalizeTime(startTime);
  const end = normalizeTime(endTime);
  if (!start) return range;
  if (!end) return `${range}, ab ${start} Uhr`;
  if (startIso === endIso) return `${range}, ${start} bis ${end} Uhr`;
  return `${range}, ab ${start} Uhr bis ${end} Uhr`;
}

/** "Do, 17. Dezember" for program headings. */
export function formatDay(iso: string): string {
  const p = parseIsoDate(iso);
  if (!p) return "";
  const weekday = WEEKDAYS[new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()];
  return `${weekday}, ${p.d}. ${MONTHS_LONG[p.m - 1]}`;
}

export type RsvpSummary = Record<Response, string[]> & { counts: Record<Response, number> };

/** Groups user ids by answer; the order inside a group follows the input. */
export function summarizeRsvps(
  rsvps: readonly { userId: string; response: Response }[],
): RsvpSummary {
  const summary: RsvpSummary = {
    yes: [], maybe: [], no: [], counts: { yes: 0, maybe: 0, no: 0 },
  };
  for (const r of rsvps) {
    summary[r.response].push(r.userId);
    summary.counts[r.response] += 1;
  }
  return summary;
}

export type PollOption = {
  id: string;
  startDate: string;
  endDate: string;
  votes: readonly { userId: string; response: Response }[];
};

export type RankedOption = {
  id: string;
  yes: number;
  maybe: number;
  no: number;
  /** True for the best option(s); several options can share the lead. */
  leading: boolean;
};

/**
 * Ranks date options: most "yes" first, then most "maybe", then the earliest
 * date. Options without any vote are never leading.
 */
export function rankPollOptions(options: readonly PollOption[]): RankedOption[] {
  const scored = options.map((o) => ({
    id: o.id,
    startDate: o.startDate,
    yes: o.votes.filter((v) => v.response === "yes").length,
    maybe: o.votes.filter((v) => v.response === "maybe").length,
    no: o.votes.filter((v) => v.response === "no").length,
  }));

  scored.sort(
    (a, b) =>
      b.yes - a.yes ||
      b.maybe - a.maybe ||
      (a.startDate < b.startDate ? -1 : a.startDate > b.startDate ? 1 : 0),
  );

  const top = scored[0];
  return scored.map((o) => ({
    id: o.id,
    yes: o.yes,
    maybe: o.maybe,
    no: o.no,
    leading: !!top && o.yes + o.maybe > 0 && o.yes === top.yes && o.maybe === top.maybe,
  }));
}

export type ProgramItem = {
  id: string;
  day: string;
  position: number;
  title: string;
  description: string;
  isAlternative: boolean;
};

export type ProgramDay = { day: string; items: ProgramItem[] };

/** Groups program items by day (ascending); inside a day by position, regular items before alternatives. */
export function groupProgramByDay(items: readonly ProgramItem[]): ProgramDay[] {
  const byDay = new Map<string, ProgramItem[]>();
  for (const item of items) {
    const list = byDay.get(item.day) ?? [];
    list.push(item);
    byDay.set(item.day, list);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([day, list]) => ({
      day,
      items: [...list].sort(
        (a, b) =>
          Number(a.isAlternative) - Number(b.isAlternative) ||
          a.position - b.position ||
          (a.id < b.id ? -1 : 1),
      ),
    }));
}

export type EventForSorting = {
  id: string;
  status: "planning" | "confirmed";
  startDate: string | null;
  endDate: string | null;
};

/**
 * Splits events into "upcoming" (not yet over, planning events without date
 * first, then by start date) and "past" (newest first). `today` is an ISO date.
 */
export function partitionEvents<T extends EventForSorting>(
  events: readonly T[],
  today: string,
): { upcoming: T[]; past: T[] } {
  const isPast = (e: T) => e.endDate !== null && e.endDate < today;
  const upcoming = events
    .filter((e) => !isPast(e))
    .sort((a, b) => {
      if (a.startDate === null && b.startDate !== null) return -1;
      if (a.startDate !== null && b.startDate === null) return 1;
      const sa = a.startDate ?? "";
      const sb = b.startDate ?? "";
      return sa < sb ? -1 : sa > sb ? 1 : a.id < b.id ? -1 : 1;
    });
  const past = events
    .filter(isPast)
    .sort((a, b) => ((a.startDate ?? "") < (b.startDate ?? "") ? 1 : -1));
  return { upcoming, past };
}
