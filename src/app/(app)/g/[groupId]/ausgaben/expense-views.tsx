import {
  ArrowRight,
  Banknote,
  Bed,
  Car,
  ChevronDown,
  MessageSquare,
  Pencil,
  Receipt,
  ShoppingBag,
  Ticket,
  Trash2,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CATEGORY_LABEL, EXPENSE_CATEGORIES } from "@/lib/validation/expenses";
import { formatCents } from "@/lib/domain/money";
import { summarizeFor } from "@/lib/domain/expenses";
import { deleteExpenseAction, deleteSettlementAction } from "@/lib/actions/expenses";
import { SettleButton } from "./settle-button";
import type { ExpenseOverview } from "@/lib/data/expenses";

const CATEGORY_ICON: Record<string, LucideIcon> = {
  essen: Utensils,
  unterkunft: Bed,
  transport: Car,
  freizeit: Ticket,
  einkauf: ShoppingBag,
};

function initials(name: string) {
  return name.trim().slice(0, 2).toUpperCase();
}

function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium"
    >
      {initials(name)}
    </span>
  );
}

const dateFormat = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "medium",
  timeZone: "UTC",
});

/** Personal overview: totals and direct debts, like the Splitwise start page. */
export function MySummaryCard({
  groupId,
  tripId,
  data,
  names,
  userId,
}: {
  groupId: string;
  tripId: string | null;
  data: ExpenseOverview;
  names: Map<string, string>;
  userId: string;
}) {
  const name = (id: string) => names.get(id) ?? "Unbekannt";
  const { iOwe, owedToMe, totalIOwe, totalOwedToMe } = summarizeFor(data.debts, userId);
  const net = totalOwedToMe - totalIOwe;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Deine Gesamtsalden</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <dl className="grid grid-cols-3 gap-2 text-sm">
          <div className="rounded-md border p-3">
            <dt className="text-xs text-muted-foreground">Du bekommst</dt>
            <dd className="font-semibold tabular-nums text-primary">{formatCents(totalOwedToMe)}</dd>
          </div>
          <div className="rounded-md border p-3">
            <dt className="text-xs text-muted-foreground">Du schuldest</dt>
            <dd className="font-semibold tabular-nums text-destructive">{formatCents(totalIOwe)}</dd>
          </div>
          <div className="rounded-md border p-3">
            <dt className="text-xs text-muted-foreground">Gesamt</dt>
            <dd
              className={`font-semibold tabular-nums ${net < 0 ? "text-destructive" : net > 0 ? "text-primary" : ""}`}
            >
              {formatCents(net)}
            </dd>
          </div>
        </dl>
        {iOwe.length === 0 && owedToMe.length === 0 ? (
          <p className="text-sm text-muted-foreground">Du bist mit allen ausgeglichen.</p>
        ) : (
          <ul className="flex flex-col divide-y rounded-md border">
            {[...iOwe, ...owedToMe].map((debt) => {
              const mine = debt.from === userId;
              const other = mine ? debt.to : debt.from;
              return (
                <li
                  key={`${debt.from}-${debt.to}`}
                  className="flex flex-col gap-2 p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="flex items-center gap-3">
                    <Avatar name={name(other)} />
                    <span>
                      {mine ? (
                        <>
                          Du schuldest <span className="font-medium">{name(other)}</span>
                        </>
                      ) : (
                        <>
                          <span className="font-medium">{name(other)}</span> schuldet dir
                        </>
                      )}{" "}
                      <span className={`font-semibold tabular-nums ${mine ? "text-destructive" : "text-primary"}`}>
                        {formatCents(debt.amountCents)}
                      </span>
                    </span>
                  </span>
                  <SettleButton
                    groupId={groupId}
                    tripId={tripId}
                    from={debt.from}
                    to={debt.to}
                    amountCents={debt.amountCents}
                    amountLabel={formatCents(debt.amountCents)}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function BalancesCard({
  groupId,
  tripId,
  data,
  names,
  userId,
  isOrga,
}: {
  groupId: string;
  tripId: string | null;
  data: ExpenseOverview;
  names: Map<string, string>;
  userId: string;
  isOrga: boolean;
}) {
  const name = (id: string) => names.get(id) ?? "Unbekannt";
  const otherTransfers = data.transfers.filter((t) => t.from !== userId && t.to !== userId);
  const entries = Object.entries(data.balances).filter(([, v]) => v !== 0);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Salden der Gruppe</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">Alles ausgeglichen.</p>
        ) : (
          <ul className="flex flex-col divide-y rounded-md border">
            {entries.map(([id, cents]) => (
              <li key={id} className="flex items-center gap-3 p-3 text-sm">
                <Avatar name={name(id)} />
                <span className="min-w-0 flex-1 truncate font-medium">{name(id)}</span>
                <span className="text-right">
                  <span className="block text-xs text-muted-foreground">{cents > 0 ? "bekommt" : "schuldet"}</span>
                  <span className={`font-semibold tabular-nums ${cents > 0 ? "text-primary" : "text-destructive"}`}>
                    {formatCents(Math.abs(cents))}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {otherTransfers.length > 0 && (
          <details className="group rounded-md border">
            <summary className="flex cursor-pointer list-none items-center justify-between p-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
              Ausgleich zwischen anderen ({otherTransfers.length})
              <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <ul className="flex flex-col gap-2 border-t p-3">
              {otherTransfers.map((t) => (
                <li
                  key={`${t.from}-${t.to}`}
                  className="flex flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-medium">{name(t.from)}</span>
                    <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
                    <span className="font-medium">{name(t.to)}</span>
                    <span className="font-semibold tabular-nums">{formatCents(t.amountCents)}</span>
                  </span>
                  {isOrga && (
                    <SettleButton
                      groupId={groupId}
                      tripId={tripId}
                      from={t.from}
                      to={t.to}
                      amountCents={t.amountCents}
                      amountLabel={formatCents(t.amountCents)}
                    />
                  )}
                </li>
              ))}
            </ul>
          </details>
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
  const renderSettlement = (s: ExpenseOverview["settlements"][number]) => (
    <li key={`s-${s.id}`} className="flex items-start gap-3 p-3 text-sm">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted">
        <Banknote className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="font-medium">Ausgleich</p>
          <p className="shrink-0 font-semibold tabular-nums">{formatCents(s.amountCents)}</p>
        </div>
        <p className="text-muted-foreground">
          {name(s.fromUser)} an {name(s.toUser)} · {dateFormat.format(new Date(s.createdAt))}
        </p>
      </div>
      {(canModerate || s.createdBy === userId) && (
        <UndoButton action={deleteSettlementAction} groupId={groupId} id={s.id} />
      )}
    </li>
  );
  const entries = [
    ...data.expenses.map((e) => ({
      kind: "expense" as const,
      date: e.expenseDate,
      e,
    })),
    ...data.settlements.map((s) => ({
      kind: "settlement" as const,
      date: s.createdAt.slice(0, 10),
      s,
    })),
  ].sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0));
  return (
    <ul className="flex flex-col divide-y rounded-md border bg-card">
      {entries.map((entry) => {
        if (entry.kind === "settlement") return renderSettlement(entry.s);
        const e = entry.e;
        const who = Object.keys(e.shares);
        const Icon = CATEGORY_ICON[e.category] ?? Receipt;
        const label = (EXPENSE_CATEGORIES as readonly string[]).includes(e.category)
          ? CATEGORY_LABEL[e.category as (typeof EXPENSE_CATEGORIES)[number]]
          : e.category;
        return (
          <li key={`e-${e.id}`} className="flex items-start gap-3 p-3 text-sm">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted" title={label}>
              <Icon className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <Link
                  href={`/g/${groupId}/ausgaben/ausgabe/${e.id}`}
                  className="truncate font-medium underline-offset-2 hover:underline"
                >
                  {e.description}
                </Link>
                <p className="shrink-0 font-semibold tabular-nums">{formatCents(e.amountCents)}</p>
              </div>
              <p className="text-muted-foreground">
                {name(e.paidBy)} hat bezahlt · {dateFormat.format(new Date(`${e.expenseDate}T00:00:00Z`))}
              </p>
              <p className="text-xs text-muted-foreground">
                {label}
                {e.tripId && tripName.get(e.tripId) ? ` · ${tripName.get(e.tripId)}` : ""} · für{" "}
                {who.map(name).join(", ")}
              </p>
              {e.note && <p className="mt-1 whitespace-pre-line text-muted-foreground">{e.note}</p>}
              <Link
                href={`/g/${groupId}/ausgaben/ausgabe/${e.id}`}
                className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground underline-offset-2 hover:underline"
              >
                <MessageSquare className="size-3" aria-hidden /> Kommentare ({data.commentCounts[e.id] ?? 0})
              </Link>
            </div>
            {(canModerate || e.createdBy === userId) && (
              <div className="flex shrink-0">
                <Button asChild size="icon" variant="ghost">
                  <Link
                    href={`/g/${groupId}/ausgaben/bearbeiten/${e.id}`}
                    aria-label="Ausgabe bearbeiten"
                    title="Ausgabe bearbeiten"
                  >
                    <Pencil className="size-4" />
                  </Link>
                </Button>
                <DeleteButton action={deleteExpenseAction} groupId={groupId} id={e.id} label="Ausgabe löschen" />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Reverts a recorded payment; shown as text so the action is obvious. */
function UndoButton({
  action,
  groupId,
  id,
}: {
  action: (formData: FormData) => Promise<void>;
  groupId: string;
  id: string;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="id" value={id} />
      <Button type="submit" size="sm" variant="ghost" className="text-muted-foreground">
        Rückgängig
      </Button>
    </form>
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
