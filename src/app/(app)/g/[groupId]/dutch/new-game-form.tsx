"use client";

import { useActionState, useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/form-submit";
import { createDutchGameAction } from "@/lib/actions/dutch";

type Member = { id: string; name: string };

export function NewGameForm({
  groupId,
  currentUserId,
  members,
  recentGuests,
}: {
  groupId: string;
  currentUserId: string;
  members: Member[];
  recentGuests: string[];
}) {
  const [state, action] = useActionState(createDutchGameAction, undefined);
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set([currentUserId]),
  );
  // Guests get a stable key so that removing one does not shift the others.
  const [guests, setGuests] = useState<{ key: number; name: string }[]>([]);
  const [nextKey, setNextKey] = useState(1);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="groupId" value={groupId} />

      <fieldset className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <legend className="text-sm font-medium">Mitglieder</legend>
          <div className="flex gap-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setSelected(new Set(members.map((m) => m.id)))}
            >
              Alle
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setSelected(new Set())}
            >
              Keine
            </Button>
          </div>
        </div>
        {members.map((m) => (
          <label
            key={m.id}
            className="flex min-h-11 items-center gap-3 rounded-md border px-3 text-sm"
          >
            <input
              type="checkbox"
              name="memberIds"
              value={m.id}
              checked={selected.has(m.id)}
              onChange={() => toggle(m.id)}
              className="size-4"
            />
            {m.name}
          </label>
        ))}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium">Gäste (nur mit Namen)</legend>
        {guests.map((g) => (
          <div key={g.key} className="flex items-center gap-2">
            <Input
              name="guestNames"
              value={g.name}
              maxLength={40}
              placeholder="Name"
              aria-label="Name des Gastes"
              autoComplete="off"
              onChange={(e) =>
                setGuests((prev) =>
                  prev.map((x) =>
                    x.key === g.key ? { ...x, name: e.target.value } : x,
                  ),
                )
              }
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Gast entfernen"
              onClick={() => setGuests((prev) => prev.filter((x) => x.key !== g.key))}
            >
              <X />
            </Button>
          </div>
        ))}
        {recentGuests.length > 0 && (
          <div className="flex flex-col gap-1">
            <p className="text-xs text-muted-foreground">Zuletzt dabei</p>
            <div className="flex flex-wrap gap-2">
              {recentGuests.map((name) => {
                const used = guests.some(
                  (g) => g.name.trim().toLowerCase() === name.toLowerCase(),
                );
                return (
                  <Button
                    key={name}
                    type="button"
                    variant={used ? "default" : "outline"}
                    size="sm"
                    aria-pressed={used}
                    onClick={() => {
                      if (used) {
                        setGuests((prev) =>
                          prev.filter((g) => g.name.trim().toLowerCase() !== name.toLowerCase()),
                        );
                      } else {
                        setGuests((prev) => [...prev, { key: nextKey, name }]);
                        setNextKey((k) => k + 1);
                      }
                    }}
                  >
                    {name}
                  </Button>
                );
              })}
            </div>
          </div>
        )}
        <Button
          type="button"
          variant="outline"
          className="w-fit"
          onClick={() => {
            setGuests((prev) => [...prev, { key: nextKey, name: "" }]);
            setNextKey((k) => k + 1);
          }}
        >
          <Plus />
          Gast hinzufügen
        </Button>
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
