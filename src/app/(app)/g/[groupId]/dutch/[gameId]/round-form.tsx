"use client";

import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/form-submit";
import { addDutchRoundAction } from "@/lib/actions/dutch";

type RoundPlayer = {
  id: string;
  name: string;
  color: string;
  /** Total before this round. */
  total: number;
  /** Prefilled points when correcting a round. */
  initial?: number;
};

export function RoundForm({
  groupId,
  gameId,
  players,
  replaceLast = false,
}: {
  groupId: string;
  gameId: string;
  players: RoundPlayer[];
  replaceLast?: boolean;
}) {
  const [state, action] = useActionState(addDutchRoundAction, undefined);

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="gameId" value={gameId} />
      {replaceLast && <input type="hidden" name="replaceLast" value="1" />}

      <ul className="flex flex-col gap-2">
        {players.map((p) => (
          <li
            key={p.id}
            className="flex items-center gap-2 rounded-md border p-2"
            style={{ borderLeft: `4px solid ${p.color}` }}
          >
            <div className="min-w-0 flex-1">
              <label htmlFor={`score-${p.id}`} className="block truncate text-sm font-medium">
                {p.name}
              </label>
              <p className="text-xs text-muted-foreground tabular-nums">Bisher {p.total}</p>
            </div>
            <Input
              id={`score-${p.id}`}
              name={`score:${p.id}`}
              type="number"
              min={-100}
              max={100}
              step={1}
              placeholder="0"
              defaultValue={p.initial}
              className="w-20 text-right tabular-nums"
            />
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        Rundensumme je Spieler, auch negative Werte sind möglich (z. B. -8). Ein leeres Feld zählt als 0.
      </p>
      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <SubmitButton pendingLabel="Wird gespeichert ...">
        {replaceLast ? "Korrektur speichern" : "Runde speichern"}
      </SubmitButton>
    </form>
  );
}
