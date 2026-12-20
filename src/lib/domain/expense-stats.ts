/**
 * Statistics over expenses (totals per trip, year, category and person) and
 * CSV export. Pure functions, integer cents only.
 */

export type StatExpense = {
  tripId: string | null;
  paidBy: string;
  amountCents: number;
  expenseDate: string; // YYYY-MM-DD
  category: string;
  shares: Readonly<Record<string, number>>;
};

export type Total = { cents: number; count: number };

const empty = (): Total => ({ cents: 0, count: 0 });

function group<K extends string | null>(
  expenses: readonly StatExpense[],
  keyOf: (e: StatExpense) => K,
): Map<K, Total> {
  const map = new Map<K, Total>();
  for (const e of expenses) {
    const key = keyOf(e);
    const t = map.get(key) ?? empty();
    t.cents += e.amountCents;
    t.count += 1;
    map.set(key, t);
  }
  return map;
}

export function totalOf(expenses: readonly StatExpense[]): Total {
  return expenses.reduce(
    (t, e) => ({ cents: t.cents + e.amountCents, count: t.count + 1 }),
    empty(),
  );
}

/** Newest year first. */
export function totalsByYear(expenses: readonly StatExpense[]) {
  return [...group(expenses, (e) => e.expenseDate.slice(0, 4))]
    .map(([year, t]) => ({ year, ...t }))
    .sort((a, b) => (a.year < b.year ? 1 : -1));
}

/** One row per trip that has expenses, plus null for expenses without a trip. Biggest first. */
export function totalsByTrip(expenses: readonly StatExpense[]) {
  return [...group(expenses, (e) => e.tripId)]
    .map(([tripId, t]) => ({ tripId, ...t }))
    .sort((a, b) => b.cents - a.cents || String(a.tripId).localeCompare(String(b.tripId)));
}

/** Biggest first, ties by name. */
export function totalsByCategory(expenses: readonly StatExpense[]) {
  return [...group(expenses, (e) => e.category)]
    .map(([category, t]) => ({ category, ...t }))
    .sort((a, b) => b.cents - a.cents || a.category.localeCompare(b.category));
}

/** What each person paid and what their share of all expenses is. */
export function totalsByPerson(expenses: readonly StatExpense[]) {
  const people = new Map<string, { paidCents: number; shareCents: number }>();
  const get = (id: string) => {
    const p = people.get(id) ?? { paidCents: 0, shareCents: 0 };
    people.set(id, p);
    return p;
  };
  for (const e of expenses) {
    get(e.paidBy).paidCents += e.amountCents;
    for (const [id, share] of Object.entries(e.shares)) get(id).shareCents += share;
  }
  return [...people]
    .map(([userId, p]) => ({ userId, ...p }))
    .sort((a, b) => b.paidCents - a.paidCents || a.userId.localeCompare(b.userId));
}

// --- CSV -------------------------------------------------------------------

/**
 * Escapes one CSV cell (semicolon separated, as German Excel expects). Cells
 * that start with =, +, - or @ get a leading apostrophe so that spreadsheets
 * do not run them as formulas.
 */
export function csvCell(value: string): string {
  let v = value.replace(/\r\n|\r/g, "\n");
  if (/^[=+\-@\t]/.test(v)) v = `'${v}`;
  return /[";\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function toCsv(rows: readonly (readonly string[])[]): string {
  // BOM so that Excel detects UTF-8 (umlauts).
  return "\uFEFF" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n") + "\r\n";
}

// --- Pie chart -------------------------------------------------------------

export type PieSegment = { key: string; cents: number; fraction: number; start: number; end: number };

/**
 * Turns values into pie segments with start and end as a fraction of the full
 * circle (0 to 1). Zero and negative values are skipped. Empty if the total is 0.
 */
export function pieSegments(rows: readonly { key: string; cents: number }[]): PieSegment[] {
  const used = rows.filter((r) => r.cents > 0);
  const total = used.reduce((a, r) => a + r.cents, 0);
  if (total === 0) return [];
  let acc = 0;
  return used.map((r) => {
    const start = acc;
    acc += r.cents;
    return { key: r.key, cents: r.cents, fraction: r.cents / total, start: start / total, end: acc / total };
  });
}
