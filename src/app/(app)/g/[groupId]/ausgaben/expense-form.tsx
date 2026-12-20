"use client";

import { useRef, useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { createExpenseAction } from "@/lib/actions/expenses";
import type { ActionState } from "@/lib/actions/result";
import { CATEGORY_LABEL, EXPENSE_CATEGORIES } from "@/lib/validation/expenses";

const MODES = [
  { value: "equal", label: "Gleichmäßig" },
  { value: "exact", label: "Beträge" },
  { value: "percent", label: "Prozent" },
  { value: "shares", label: "Anteile" },
] as const;
const SUFFIX = { equal: "", exact: "EUR", percent: "%", shares: "Anteile" } as const;

type Person = { id: string; name: string };

/**
 * New expense. `people` are the selectable persons: all group members, or the
 * trip participants inside a trip. Everyone is preselected, but any subset can
 * be chosen so that an expense only concerns certain people.
 */
export function ExpenseForm({
  groupId,
  tripId,
  people,
  currentUserId,
  today,
}: {
  groupId: string;
  tripId: string | null;
  people: Person[];
  currentUserId: string;
  today: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [mode, setMode] = useState<(typeof MODES)[number]["value"]>("equal");
  const [state, setState] = useState<ActionState>(undefined);
  const [pending, startTransition] = useTransition();

  // A plain submit handler instead of a form action: React resets the form
  // after an action, which would wipe the inputs when validation fails.
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await createExpenseAction(undefined, formData);
      setState(result);
      if (!result?.error) {
        formRef.current?.reset();
        setMode("equal");
      }
    });
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="flex flex-col gap-3">
      <input type="hidden" name="groupId" value={groupId} />
      {tripId && <input type="hidden" name="tripId" value={tripId} />}
      <div className="flex flex-col gap-2">
        <Label htmlFor="exp-desc">Beschreibung</Label>
        <Input id="exp-desc" name="description" required maxLength={120} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="exp-amount">Betrag (EUR)</Label>
          <Input id="exp-amount" name="amount" inputMode="decimal" required placeholder="0,00" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="exp-date">Datum</Label>
          <Input id="exp-date" name="expenseDate" type="date" required defaultValue={today} />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="exp-paid">Bezahlt von</Label>
        <select
          id="exp-paid"
          name="paidBy"
          defaultValue={people.some((p) => p.id === currentUserId) ? currentUserId : people[0]?.id}
          className="h-9 rounded-md border bg-background px-2 text-sm"
        >
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="exp-cat">Kategorie</Label>
          <select id="exp-cat" name="category" className="h-9 rounded-md border bg-background px-2 text-sm">
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="exp-mode">Aufteilung</Label>
          <select
            id="exp-mode"
            name="splitMode"
            value={mode}
            onChange={(e) => setMode(e.target.value as typeof mode)}
            className="h-9 rounded-md border bg-background px-2 text-sm"
          >
            {MODES.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">Aufgeteilt auf (nur angehakte Personen)</legend>
        <div className="flex flex-col gap-2">
          {people.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="participantIds" value={p.id} defaultChecked />
                {p.name}
              </label>
              {mode !== "equal" && (
                <span className="flex items-center gap-1">
                  <Input
                    name={`value_${p.id}`}
                    inputMode="decimal"
                    defaultValue={mode === "shares" ? "1" : ""}
                    aria-label={`Wert für ${p.name}`}
                    className="h-8 w-24"
                  />
                  <span className="w-12 text-xs text-muted-foreground">{SUFFIX[mode]}</span>
                </span>
              )}
            </div>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-col gap-2">
        <Label htmlFor="exp-note">Notiz (optional)</Label>
        <Textarea id="exp-note" name="note" rows={2} maxLength={500} />
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending} className="w-fit">
        {pending ? "Wird gespeichert ..." : "Ausgabe speichern"}
      </Button>
    </form>
  );
}
