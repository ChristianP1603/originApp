"use client";

import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/form-submit";
import { createTripAction } from "@/lib/actions/expenses";

export function TripForm({
  groupId,
  people,
  currentUserId,
}: {
  groupId: string;
  people: { id: string; name: string }[];
  currentUserId: string;
}) {
  const [state, action] = useActionState(createTripAction, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="groupId" value={groupId} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="trip-name">Name des Urlaubs</Label>
        <Input id="trip-name" name="name" required maxLength={80} />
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
                defaultChecked={p.id === currentUserId}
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
      <SubmitButton pendingLabel="Wird angelegt ..." className="w-fit">
        Urlaub anlegen
      </SubmitButton>
    </form>
  );
}
