"use client";

import { useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/actions/result";
import { createTripAction, updateTripAction } from "@/lib/actions/expenses";

export function TripForm({
  groupId,
  people,
  currentUserId,
  initial,
}: {
  groupId: string;
  people: { id: string; name: string }[];
  currentUserId: string;
  /** Existing trip to edit. */
  initial?: { tripId: string; name: string; memberIds: string[] };
}) {
  const [state, setState] = useState<ActionState>(undefined);
  const [pending, startTransition] = useTransition();

  // Plain submit handler so that a validation error keeps the inputs.
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      setState(
        initial ? await updateTripAction(undefined, formData) : await createTripAction(undefined, formData),
      );
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <input type="hidden" name="groupId" value={groupId} />
      {initial && <input type="hidden" name="tripId" value={initial.tripId} />}
      <div className="flex flex-col gap-2">
        <Label htmlFor="trip-name">Name des Urlaubs</Label>
        <Input id="trip-name" name="name" required maxLength={80} defaultValue={initial?.name} />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">Wer war dabei?</legend>
        <div className="grid grid-cols-2 gap-2">
          {people.map((p) => (
            <label key={p.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="memberIds"
                value={p.id}
                defaultChecked={initial ? initial.memberIds.includes(p.id) : p.id === currentUserId}
              />
              {p.name}
            </label>
          ))}
        </div>
      </fieldset>
      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending} className="w-fit">
        {pending ? "Wird gespeichert ..." : initial ? "Änderungen speichern" : "Urlaub anlegen"}
      </Button>
    </form>
  );
}
