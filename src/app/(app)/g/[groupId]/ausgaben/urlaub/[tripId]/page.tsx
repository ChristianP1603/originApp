import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { isUuid, requireGroup } from "@/lib/auth/dal";
import { canManageEvents } from "@/lib/auth/roles";
import { deleteTripAction } from "@/lib/actions/expenses";
import { loadExpenseOverview } from "@/lib/data/expenses";
import { BalancesCard, DeleteButton, ExpenseList, MySummaryCard } from "../../expense-views";
import { SettlementForm } from "../../settlement-form";
import { NewExpense } from "../../new-expense";
import { TripForm } from "../../trip-form";

import { ReviewNotice } from "../../review-notice";

export const metadata: Metadata = { title: "Urlaub" };

export default async function TripPage({ params }: PageProps<"/g/[groupId]/ausgaben/urlaub/[tripId]">) {
  const { groupId, tripId } = await params;
  const { group, user, role } = await requireGroup(groupId);
  if (!isUuid(tripId)) notFound();

  const data = await loadExpenseOverview(group.id, tripId);
  const trip = data.trips.find((t) => t.id === tripId);
  if (!trip) notFound();

  const names = new Map(data.members.map((m) => [m.id, m.name]));
  // Inside a trip only its participants are selectable by default.
  const people = data.members.filter((m) => trip.memberIds.includes(m.id));
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
  const canModerate = canManageEvents(role);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Link href={`/g/${group.id}/ausgaben`} className="flex items-center gap-1 text-sm text-muted-foreground">
          <ChevronLeft className="size-4" /> Ausgaben
        </Link>
        {(canModerate || trip.createdBy === user.id) && (
          <DeleteButton action={deleteTripAction} groupId={group.id} id={trip.id} label="Urlaub löschen" />
        )}
      </div>
      <h1 className="text-xl font-semibold">{trip.name}</h1>
      <p className="text-sm text-muted-foreground">Dabei: {people.map((p) => p.name).join(", ")}</p>

      {(canModerate || trip.createdBy === user.id) && (
        <details className="rounded-lg border bg-card p-4">
          <summary className="cursor-pointer text-sm font-medium">Urlaub bearbeiten</summary>
          <div className="pt-3">
            <TripForm
              groupId={group.id}
              people={data.members}
              currentUserId={user.id}
              initial={{ tripId: trip.id, name: trip.name, memberIds: trip.memberIds }}
            />
          </div>
        </details>
      )}

      <ReviewNotice groupId={group.id} expenses={data.expenses} />
      <NewExpense groupId={group.id} tripId={trip.id} people={people} currentUserId={user.id} today={today} />
      <SettlementForm groupId={group.id} tripId={trip.id} people={people} currentUserId={user.id} />
      <MySummaryCard groupId={group.id} tripId={trip.id} data={data} names={names} userId={user.id} />
      <BalancesCard groupId={group.id} tripId={trip.id} data={data} names={names} userId={user.id} isOrga={canModerate} />

      <section className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">Verlauf</h2>
        <ExpenseList groupId={group.id} data={data} names={names} userId={user.id} canModerate={canModerate} />
      </section>
    </div>
  );
}
