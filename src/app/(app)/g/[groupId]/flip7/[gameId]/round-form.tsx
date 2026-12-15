"use client";

import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/form-submit";
import { addFlip7RoundAction } from "@/lib/actions/flip7";

export function RoundForm({
  groupId,
  gameId,
  players,
}: {
  groupId: string;
  gameId: string;
  players: { id: string; name: string }[];
}) {
  const [state, action] = useActionState(addFlip7RoundAction, undefined);

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="gameId" value={gameId} />
      <div className="grid gap-3 sm:grid-cols-2">
        {players.map((p) => (
          <div key={p.id} className="flex items-center justify-between gap-3">
            <Label htmlFor={`score-${p.id}`} className="min-w-0 truncate">
              {p.name}
            </Label>
            <Input
              id={`score-${p.id}`}
              name={`score:${p.id}`}
              type="number"
              inputMode="numeric"
              min={0}
              max={500}
              step={1}
              defaultValue={0}
              required
              className="w-24 text-right"
            />
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Rundensumme je Spieler. Bei einem Bust 0 eintragen.
      </p>
      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <SubmitButton pendingLabel="Wird gespeichert ...">Runde speichern</SubmitButton>
    </form>
  );
}
