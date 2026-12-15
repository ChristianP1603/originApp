"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/form-submit";
import { createFlip7GameAction } from "@/lib/actions/flip7";

export function NewGameForm({
  groupId,
  currentUserId,
  members,
}: {
  groupId: string;
  currentUserId: string;
  members: { id: string; name: string }[];
}) {
  const [state, action] = useActionState(createFlip7GameAction, undefined);

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="groupId" value={groupId} />
      <fieldset className="flex flex-col gap-1">
        <legend className="sr-only">Mitspieler</legend>
        {members.map((m) => (
          <label
            key={m.id}
            className="flex min-h-11 items-center gap-3 rounded-md border px-3 text-sm"
          >
            <input
              type="checkbox"
              name="playerIds"
              value={m.id}
              defaultChecked={m.id === currentUserId}
              className="size-4"
            />
            {m.name}
          </label>
        ))}
      </fieldset>
      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <SubmitButton pendingLabel="Wird gestartet ...">Spiel starten</SubmitButton>
    </form>
  );
}
