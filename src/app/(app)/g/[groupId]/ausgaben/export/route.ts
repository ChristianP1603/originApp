import { requireGroup } from "@/lib/auth/dal";
import { loadExpenseOverview } from "@/lib/data/expenses";
import { toCsv } from "@/lib/domain/expense-stats";
import { centsToInputValue } from "@/lib/domain/money";
import { CATEGORY_LABEL, EXPENSE_CATEGORIES } from "@/lib/validation/expenses";

/** CSV export of all expenses and payments of the group (members only, via RLS). */
export async function GET(_request: Request, ctx: RouteContext<"/g/[groupId]/ausgaben/export">) {
  const { groupId } = await ctx.params;
  const { group } = await requireGroup(groupId);
  const data = await loadExpenseOverview(group.id, null);

  const name = (id: string) => data.members.find((m) => m.id === id)?.name ?? "Unbekannt";
  const trip = (id: string | null) => data.trips.find((t) => t.id === id)?.name ?? "";
  const category = (c: string) =>
    (EXPENSE_CATEGORIES as readonly string[]).includes(c)
      ? CATEGORY_LABEL[c as (typeof EXPENSE_CATEGORIES)[number]]
      : c;

  const rows: string[][] = [
    ["Typ", "Datum", "Beschreibung", "Betrag (EUR)", "Bezahlt von / Zahler", "An", "Kategorie", "Urlaub", "Aufgeteilt auf", "Notiz"],
    ...data.expenses.map((e) => [
      "Ausgabe",
      e.expenseDate,
      e.description,
      centsToInputValue(e.amountCents),
      name(e.paidBy),
      "",
      category(e.category),
      trip(e.tripId),
      Object.entries(e.shares)
        .map(([id, cents]) => `${name(id)} (${centsToInputValue(cents)})`)
        .join(", "),
      e.note ?? "",
    ]),
    ...data.settlements.map((s) => [
      "Zahlung",
      s.createdAt.slice(0, 10),
      "Ausgleichszahlung",
      centsToInputValue(s.amountCents),
      name(s.fromUser),
      name(s.toUser),
      "",
      trip(s.tripId),
      "",
      "",
    ]),
  ];

  return new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="ausgaben.csv"',
      "Cache-Control": "private, no-store",
    },
  });
}
