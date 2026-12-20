import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Pencil } from "lucide-react";
import { isUuid, requireGroup } from "@/lib/auth/dal";
import { canManageEvents } from "@/lib/auth/roles";
import { deleteCommentAction } from "@/lib/actions/expenses";
import { loadExpenseOverview } from "@/lib/data/expenses";
import { formatCents } from "@/lib/domain/money";
import { createClient } from "@/lib/supabase/server";
import { CATEGORY_LABEL, EXPENSE_CATEGORIES } from "@/lib/validation/expenses";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DeleteButton } from "../../expense-views";
import { CommentForm } from "./comment-form";

export const metadata: Metadata = { title: "Ausgabe" };

const dateTime = new Intl.DateTimeFormat("de-AT", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Vienna",
});

export default async function ExpenseDetailPage({
  params,
}: PageProps<"/g/[groupId]/ausgaben/ausgabe/[expenseId]">) {
  const { groupId, expenseId } = await params;
  const { group, user, role } = await requireGroup(groupId);
  if (!isUuid(expenseId)) notFound();

  const data = await loadExpenseOverview(group.id, null);
  const expense = data.expenses.find((e) => e.id === expenseId);
  if (!expense) notFound();

  const supabase = await createClient();
  const { data: comments } = await supabase
    .from("expense_comments")
    .select("id, user_id, body, created_at")
    .eq("expense_id", expense.id)
    .order("created_at", { ascending: true });

  const names = new Map(data.members.map((m) => [m.id, m.name]));
  const name = (id: string) => names.get(id) ?? "Unbekannt";
  const trip = data.trips.find((t) => t.id === expense.tripId);
  const canEdit = expense.createdBy === user.id || canManageEvents(role);
  const category = (EXPENSE_CATEGORIES as readonly string[]).includes(expense.category)
    ? CATEGORY_LABEL[expense.category as (typeof EXPENSE_CATEGORIES)[number]]
    : expense.category;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Link href={`/g/${group.id}/ausgaben`} className="flex items-center gap-1 text-sm text-muted-foreground">
          <ChevronLeft className="size-4" /> Ausgaben
        </Link>
        {canEdit && (
          <Button asChild size="sm" variant="outline">
            <Link href={`/g/${group.id}/ausgaben/bearbeiten/${expense.id}`}>
              <Pencil className="size-4" aria-hidden /> Bearbeiten
            </Link>
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{expense.description}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <p className="text-2xl font-semibold tabular-nums">{formatCents(expense.amountCents)}</p>
          <p className="text-muted-foreground">
            {name(expense.paidBy)} hat bezahlt · {expense.expenseDate} · {category}
            {trip ? ` · ${trip.name}` : ""}
          </p>
          {expense.note && <p className="whitespace-pre-line">{expense.note}</p>}
          <ul className="flex flex-col divide-y rounded-md border">
            {Object.entries(expense.shares).map(([id, cents]) => (
              <li key={id} className="flex justify-between p-3">
                <span>{name(id)}</span>
                <span className="tabular-nums">{formatCents(cents)}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Kommentare</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {(comments ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">Noch keine Kommentare.</p>
          ) : (
            <ul className="flex flex-col divide-y rounded-md border">
              {(comments ?? []).map((c) => (
                <li key={c.id} className="flex items-start justify-between gap-2 p-3 text-sm">
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">
                      {name(c.user_id)} · {dateTime.format(new Date(c.created_at))}
                    </p>
                    <p className="whitespace-pre-line break-words">{c.body}</p>
                  </div>
                  {(c.user_id === user.id || canManageEvents(role)) && (
                    <DeleteButton action={deleteCommentAction} groupId={group.id} id={c.id} label="Kommentar löschen" />
                  )}
                </li>
              ))}
            </ul>
          )}
          <CommentForm groupId={group.id} expenseId={expense.id} />
        </CardContent>
      </Card>
    </div>
  );
}
