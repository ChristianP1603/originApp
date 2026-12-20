import type { Metadata } from "next";
import Link from "next/link";
import { Activity, BarChart3, ChevronRight, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requireGroup } from "@/lib/auth/dal";
import { canManageEvents } from "@/lib/auth/roles";
import { loadExpenseOverview } from "@/lib/data/expenses";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OpenDebtsNotice } from "./open-debts-notice";
import { BalancesCard, ExpenseList, MySummaryCard } from "./expense-views";
import { SettlementForm } from "./settlement-form";
import { NewExpense } from "./new-expense";
import { TripForm } from "./trip-form";

import { ReviewNotice } from "./review-notice";

export const metadata: Metadata = { title: "Ausgaben" };

export default async function AusgabenPage({ params }: PageProps<"/g/[groupId]/ausgaben">) {
  const { groupId } = await params;
  const { group, user, role } = await requireGroup(groupId);
  const data = await loadExpenseOverview(group.id, null);
  const names = new Map(data.members.map((m) => [m.id, m.name]));
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });

  return (
    <div className="flex flex-col gap-4">
      <OpenDebtsNotice groupId={group.id} debts={data.debts} userId={user.id} names={names} link={false} />
      <div className="flex flex-wrap gap-2">
        <Button asChild size="sm" variant="outline">
          <Link href={`/g/${group.id}/ausgaben/statistik`}>
            <BarChart3 className="size-4" aria-hidden /> Statistik
          </Link>
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link href={`/g/${group.id}/ausgaben/aktivitaet`}>
            <Activity className="size-4" aria-hidden /> Aktivität
          </Link>
        </Button>
        <Button asChild size="sm" variant="outline">
          <a href={`/g/${group.id}/ausgaben/export`} download>
            <Download className="size-4" aria-hidden /> CSV exportieren
          </a>
        </Button>
      </div>
      <ReviewNotice groupId={group.id} expenses={data.expenses} />
      <NewExpense groupId={group.id} tripId={null} people={data.members} currentUserId={user.id} today={today} />
      <SettlementForm groupId={group.id} tripId={null} people={data.members} currentUserId={user.id} />
      <MySummaryCard groupId={group.id} tripId={null} data={data} names={names} userId={user.id} />

      <Card>
        <CardHeader>
          <CardTitle>Urlaube</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {data.trips.length > 0 && (
            <ul className="flex flex-col divide-y rounded-md border">
              {data.trips.map((t) => (
                <li key={t.id}>
                  <Link
                    href={`/g/${group.id}/ausgaben/urlaub/${t.id}`}
                    className="flex items-center justify-between p-3 text-sm hover:bg-muted"
                  >
                    <span>
                      {t.name}
                      <span className="text-muted-foreground"> · {t.memberIds.length} Personen</span>
                    </span>
                    <ChevronRight className="size-4" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <details>
            <summary className="cursor-pointer text-sm font-medium">Neuen Urlaub anlegen</summary>
            <div className="pt-3">
              <TripForm groupId={group.id} people={data.members} currentUserId={user.id} />
            </div>
          </details>
        </CardContent>
      </Card>

      <BalancesCard groupId={group.id} tripId={null} data={data} names={names} userId={user.id} isOrga={canManageEvents(role)} />

      <section className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">Verlauf</h2>
        <ExpenseList groupId={group.id} data={data} names={names} userId={user.id} canModerate={canManageEvents(role)} />
      </section>
    </div>
  );
}
