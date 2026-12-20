import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, Download } from "lucide-react";
import { requireGroup } from "@/lib/auth/dal";
import { loadExpenseOverview } from "@/lib/data/expenses";
import {
  totalOf,
  totalsByCategory,
  totalsByPerson,
  totalsByTrip,
  totalsByYear,
} from "@/lib/domain/expense-stats";
import { formatCents } from "@/lib/domain/money";
import { CATEGORY_LABEL, EXPENSE_CATEGORIES } from "@/lib/validation/expenses";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CategoryPie } from "./category-pie";

export const metadata: Metadata = { title: "Ausgaben-Statistik" };

const label = (c: string) =>
  (EXPENSE_CATEGORIES as readonly string[]).includes(c)
    ? CATEGORY_LABEL[c as (typeof EXPENSE_CATEGORIES)[number]]
    : c;

/** Horizontal bars. The value is always written out, the bar is decoration. */
function Bars({ rows }: { rows: { key: string; label: string; cents: number; count: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.cents));
  const total = rows.reduce((a, r) => a + r.cents, 0);
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">Keine Daten.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.key} className="flex flex-col gap-1 text-sm">
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate font-medium">{r.label}</span>
            <span className="shrink-0 tabular-nums">
              {formatCents(r.cents)}
              <span className="text-muted-foreground">
                {" "}
                · {total > 0 ? Math.round((r.cents / total) * 100) : 0} % · {r.count}
              </span>
            </span>
          </div>
          <div className="h-2 rounded-full bg-muted" aria-hidden>
            <div className="h-2 rounded-full bg-primary" style={{ width: `${(r.cents / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function ExpenseStatsPage({
  params,
  searchParams,
}: PageProps<"/g/[groupId]/ausgaben/statistik">) {
  const { groupId } = await params;
  const { jahr } = await searchParams;
  const { group } = await requireGroup(groupId);
  const data = await loadExpenseOverview(group.id, null);

  const years = totalsByYear(data.expenses);
  const selected = typeof jahr === "string" && years.some((y) => y.year === jahr) ? jahr : null;
  const scoped = selected ? data.expenses.filter((e) => e.expenseDate.startsWith(selected)) : data.expenses;

  const total = totalOf(scoped);
  const tripName = new Map(data.trips.map((t) => [t.id, t.name]));
  const personName = new Map(data.members.map((m) => [m.id, m.name]));
  const base = `/g/${group.id}/ausgaben`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Link href={base} className="flex items-center gap-1 text-sm text-muted-foreground">
          <ChevronLeft className="size-4" /> Ausgaben
        </Link>
        <Button asChild size="sm" variant="outline">
          <a href={`${base}/export`} download>
            <Download className="size-4" aria-hidden /> CSV exportieren
          </a>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Gesamtausgaben{selected ? ` ${selected}` : ""}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p className="text-2xl font-semibold tabular-nums">{formatCents(total.cents)}</p>
          <p className="text-sm text-muted-foreground">{total.count} Ausgaben</p>
          {years.length > 0 && (
            <nav aria-label="Jahr" className="flex flex-wrap gap-2">
              <Button asChild size="sm" variant={selected ? "outline" : "default"}>
                <Link href={`${base}/statistik`}>Gesamt</Link>
              </Button>
              {years.map((y) => (
                <Button key={y.year} asChild size="sm" variant={selected === y.year ? "default" : "outline"}>
                  <Link href={`${base}/statistik?jahr=${y.year}`}>{y.year}</Link>
                </Button>
              ))}
            </nav>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Nach Kategorie</CardTitle>
        </CardHeader>
        <CardContent>
          <CategoryPie rows={totalsByCategory(scoped).map((r) => ({ key: r.category, label: label(r.category), ...r }))} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Je Urlaub</CardTitle>
        </CardHeader>
        <CardContent>
          <Bars
            rows={totalsByTrip(scoped).map((r) => ({
              key: r.tripId ?? "none",
              label: r.tripId ? (tripName.get(r.tripId) ?? "Urlaub") : "Ohne Urlaub",
              ...r,
            }))}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Je Jahr</CardTitle>
        </CardHeader>
        <CardContent>
          <Bars rows={years.map((r) => ({ key: r.year, label: r.year, ...r }))} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Je Person</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col divide-y rounded-md border text-sm">
            {totalsByPerson(scoped).map((p) => (
              <li key={p.userId} className="flex items-center justify-between gap-2 p-3">
                <span className="font-medium">{personName.get(p.userId) ?? "Unbekannt"}</span>
                <span className="text-right tabular-nums">
                  <span className="block">bezahlt {formatCents(p.paidCents)}</span>
                  <span className="block text-muted-foreground">Anteil {formatCents(p.shareCents)}</span>
                </span>
              </li>
            ))}
            {totalsByPerson(scoped).length === 0 && <li className="p-3 text-muted-foreground">Keine Daten.</li>}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
