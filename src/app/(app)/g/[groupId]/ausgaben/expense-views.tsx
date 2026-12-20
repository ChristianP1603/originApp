import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CATEGORY_LABEL, EXPENSE_CATEGORIES } from "@/lib/validation/expenses";
import { formatCents } from "@/lib/domain/money";
import {
  createSettlementAction,
  deleteExpenseAction,
  deleteSettlementAction,
} from "@/lib/actions/expenses";
import type { ExpenseOverview } from "@/lib/data/expenses";

const dateFormat = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeZone: "UTC" });

export function BalancesCard({
  groupId,
  tripId,
  data,
  names,
}: {
  groupId: string;
  tripId: string | null;
  data: ExpenseOverview;
  names: Map<string, string>;
}) {
  const name = (id: string) => names.get(id) ?? "Unbekannt";
  const entries = Object.entries(data.balances).filter(([, v]) => v !== 0);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Salden</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">Alles ausgeglichen.</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {entries.map(([id, cents]) => (
              <li key={id} className="flex justify-between">
                <span>{name(id)}</span>
                <span className={cents > 0 ? "text-primary" : "text-destructive"}>
                  {cents > 0 ? "bekommt " : "schuldet "}
                  {formatCents(Math.abs(cents))}
                </span>
              </li>
            ))}
          </ul>
        )}
        {data.transfers.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">Vereinfachter Ausgleich</h3>
            <ul className="flex flex-col gap-2">
              {data.transfers.map((t) => (
                <li key={`${t.from}-${t.to}`} className="flex items-center justify-between gap-2 text-sm">
                  <span>
                    {name(t.from)} zahlt {formatCents(t.amountCents)} an {name(t.to)}
                  </span>
                  <form action={createSettlementAction}>
                    <input type="hidden" name="groupId" value={groupId} />
                    {tripId && <input type="hidden" name="tripId" value={tripId} />}
                    <input type="hidden" name="fromUser" value={t.from} />
                    <input type="hidden" name="toUser" value={t.to} />
                    <input type="hidden" name="amountCents" value={t.amountCents} />
                    <Button type="submit" size="sm" variant="outline">
                      Schulden beglichen
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function ExpenseList({
  groupId,
  data,
  names,
  userId,
  canModerate,
}: {
  groupId: string;
  data: ExpenseOverview;
  names: Map<string, string>;
  userId: string;
  canModerate: boolean;
}) {
  const name = (id: string) => names.get(id) ?? "Unbekannt";
  const tripName = new Map(data.trips.map((t) => [t.id, t.name]));
  if (data.expenses.length === 0 && data.settlements.length === 0) {
    return <p className="text-sm text-muted-foreground">Noch keine Ausgaben erfasst.</p>;
  }
  return (
    <ul className="flex flex-col divide-y rounded-md border bg-card">
      {data.expenses.map((e) => {
        const who = Object.keys(e.shares);
        return (
          <li key={e.id} className="flex items-start justify-between gap-3 p-3 text-sm">
            <div className="min-w-0">
              <p className="font-medium">{e.description}</p>
              <p className="text-muted-foreground">
                {name(e.paidBy)} hat {formatCents(e.amountCents)} bezahlt
                {e.tripId && tripName.get(e.tripId) ? ` (${tripName.get(e.tripId)})` : ""}
              </p>
              <p className="text-muted-foreground">
                {(EXPENSE_CATEGORIES as readonly string[]).includes(e.category)
                  ? CATEGORY_LABEL[e.category as (typeof EXPENSE_CATEGORIES)[number]]
                  : e.category}{" "}
                · {dateFormat.format(new Date(`${e.expenseDate}T00:00:00Z`))} · für {who.map(name).join(", ")}
              </p>
              {e.note && <p className="whitespace-pre-line text-muted-foreground">{e.note}</p>}
            </div>
            {(canModerate || e.createdBy === userId) && (
              <DeleteButton action={deleteExpenseAction} groupId={groupId} id={e.id} label="Ausgabe löschen" />
            )}
          </li>
        );
      })}
      {data.settlements.map((s) => (
        <li key={s.id} className="flex items-start justify-between gap-3 p-3 text-sm">
          <div className="min-w-0">
            <p className="font-medium">Ausgleichszahlung</p>
            <p className="text-muted-foreground">
              {name(s.fromUser)} hat {formatCents(s.amountCents)} an {name(s.toUser)} gezahlt
            </p>
            <p className="text-muted-foreground">{dateFormat.format(new Date(s.createdAt))}</p>
          </div>
          {(canModerate || s.createdBy === userId) && (
            <DeleteButton action={deleteSettlementAction} groupId={groupId} id={s.id} label="Zahlung löschen" />
          )}
        </li>
      ))}
    </ul>
  );
}

export function DeleteButton({
  action,
  groupId,
  id,
  label,
}: {
  action: (formData: FormData) => Promise<void>;
  groupId: string;
  id: string;
  label: string;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="id" value={id} />
      <Button type="submit" size="icon" variant="ghost" aria-label={label} title={label}>
        <Trash2 className="size-4" />
      </Button>
    </form>
  );
}
