"use client";

import { useState, useTransition } from "react";
import { ChevronDown, HandCoins } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { recordSettlementAction } from "@/lib/actions/expenses";
import type { ActionState } from "@/lib/actions/result";

type Person = { id: string; name: string };

/** Manual payment entry; after saving it offers to enter another one. */
export function SettlementForm({
  groupId,
  tripId,
  people,
  currentUserId,
}: {
  groupId: string;
  tripId: string | null;
  people: Person[];
  currentUserId: string;
}) {
  const [state, setState] = useState<ActionState>(undefined);
  const [pending, startTransition] = useTransition();
  const others = people.filter((p) => p.id !== currentUserId);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      setState(await recordSettlementAction(undefined, formData));
    });
  }

  function another() {
    setState(undefined);
  }

  return (
    <Card className="gap-0 py-0">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted">
            <HandCoins className="size-5" aria-hidden />
          </span>
          <span className="flex flex-1 flex-col">
            <span className="text-sm font-medium">Zahlung erfassen</span>
            <span className="text-xs text-muted-foreground">
              Du hast bezahlt oder Geld bekommen
            </span>
          </span>
          <ChevronDown
            className="size-4 transition-transform group-open:rotate-180"
            aria-hidden
          />
        </summary>
        <div className="border-t p-4">
          {state?.ok && (
            <div
              role="status"
              className="mb-3 flex flex-col gap-2 rounded-md border p-3 text-sm"
            >
              <p className="font-medium">Zahlung gespeichert.</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="w-fit"
                onClick={another}
              >
                Noch eine Zahlung anlegen
              </Button>
            </div>
          )}
          {!state?.ok && (
            <form onSubmit={onSubmit} className="flex flex-col gap-3">
              <input type="hidden" name="groupId" value={groupId} />
              {tripId && <input type="hidden" name="tripId" value={tripId} />}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="set-dir">Art</Label>
                  <select
                    id="set-dir"
                    name="direction"
                    className="h-9 rounded-md border bg-background px-2 text-sm"
                  >
                    <option value="paid">Ich habe gezahlt an</option>
                    <option value="received">Ich habe bekommen von</option>
                  </select>
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="set-other">Person</Label>
                  <select
                    id="set-other"
                    name="otherUser"
                    required
                    className="h-9 rounded-md border bg-background px-2 text-sm"
                  >
                    {others.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="set-amount">Betrag (EUR)</Label>
                <Input
                  id="set-amount"
                  name="amount"
                  inputMode="decimal"
                  required
                  placeholder="0,00"
                />
              </div>
              {state?.error && (
                <p role="alert" className="text-sm text-destructive">
                  {state.error}
                </p>
              )}
              <Button type="submit" disabled={pending} className="w-fit">
                {pending ? "Wird gespeichert ..." : "Zahlung speichern"}
              </Button>
            </form>
          )}
        </div>
      </details>
    </Card>
  );
}
