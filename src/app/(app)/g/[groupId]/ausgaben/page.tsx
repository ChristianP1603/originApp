import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { requireGroup } from "@/lib/auth/dal";
import { canManageEvents } from "@/lib/auth/roles";
import { loadExpenseOverview } from "@/lib/data/expenses";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BalancesCard, ExpenseList } from "./expense-views";
import { ExpenseForm } from "./expense-form";
import { TripForm } from "./trip-form";

export const metadata: Metadata = { title: "Ausgaben" };

export default async function AusgabenPage({ params }: PageProps<"/g/[groupId]/ausgaben">) {
  const { groupId } = await params;
  const { group, user, role } = await requireGroup(groupId);
  const data = await loadExpenseOverview(group.id, null);
  const names = new Map(data.members.map((m) => [m.id, m.name]));
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });

  return (
    <div className="flex flex-col gap-4">
      <BalancesCard groupId={group.id} tripId={null} data={data} names={names} />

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

      <Card>
        <CardHeader>
          <CardTitle>Neue Ausgabe</CardTitle>
        </CardHeader>
        <CardContent>
          <ExpenseForm groupId={group.id} tripId={null} people={data.members} currentUserId={user.id} today={today} />
        </CardContent>
      </Card>

      <section className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">Verlauf</h2>
        <ExpenseList groupId={group.id} data={data} names={names} userId={user.id} canModerate={canManageEvents(role)} />
      </section>
    </div>
  );
}
