import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { isUuid, requireGroup } from "@/lib/auth/dal";
import { canManageEvents } from "@/lib/auth/roles";
import { loadExpenseOverview } from "@/lib/data/expenses";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ExpenseForm } from "../../expense-form";

export const metadata: Metadata = { title: "Ausgabe bearbeiten" };

export default async function EditExpensePage({
  params,
}: PageProps<"/g/[groupId]/ausgaben/bearbeiten/[expenseId]">) {
  const { groupId, expenseId } = await params;
  const { group, user, role } = await requireGroup(groupId);
  if (!isUuid(expenseId)) notFound();

  const data = await loadExpenseOverview(group.id, null);
  const expense = data.expenses.find((e) => e.id === expenseId);
  if (!expense) notFound();
  // The database enforces this too; the page just does not offer the form.
  if (expense.createdBy !== user.id && !canManageEvents(role)) notFound();

  const trip = expense.tripId ? data.trips.find((t) => t.id === expense.tripId) : null;
  const people = trip ? data.members.filter((m) => trip.memberIds.includes(m.id)) : data.members;
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });

  return (
    <div className="flex flex-col gap-4">
      <Link
        href={trip ? `/g/${group.id}/ausgaben/urlaub/${trip.id}` : `/g/${group.id}/ausgaben`}
        className="flex w-fit items-center gap-1 text-sm text-muted-foreground"
      >
        <ChevronLeft className="size-4" /> Zurück
      </Link>
      <Card>
        <CardHeader>
          <CardTitle>Ausgabe bearbeiten</CardTitle>
        </CardHeader>
        <CardContent>
          <ExpenseForm
            key={expense.id}
            groupId={group.id}
            tripId={expense.tripId}
            people={people}
            currentUserId={user.id}
            today={today}
            initial={{
              expenseId: expense.id,
              description: expense.description,
              amountCents: expense.amountCents,
              expenseDate: expense.expenseDate,
              paidBy: expense.paidBy,
              category: expense.category,
              note: expense.note,
              shares: expense.shares,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
