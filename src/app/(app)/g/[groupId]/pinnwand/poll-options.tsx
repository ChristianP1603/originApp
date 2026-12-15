"use client";

import { useOptimistic, useTransition } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { votePollAction } from "@/lib/actions/pinboard";

export type PollOptionView = {
  id: string;
  label: string;
  count: number;
  voters: string[];
  leading: boolean;
};

/**
 * Options of one poll. A vote is shown at once while the server saves it.
 * Counts and bars are recomputed from the server data after the save.
 */
export function PollOptions({
  groupId,
  multiple,
  closed,
  options,
  voters,
  mine,
}: {
  groupId: string;
  multiple: boolean;
  closed: boolean;
  options: PollOptionView[];
  voters: number;
  mine: string[];
}) {
  const [optimisticMine, setOptimisticMine] = useOptimistic(
    mine,
    (_current: string[], next: string[]) => next,
  );
  const [pending, startTransition] = useTransition();

  function toggle(optionId: string) {
    if (closed) return;
    const selected = !optimisticMine.includes(optionId);
    const next = multiple
      ? selected
        ? [...optimisticMine, optionId]
        : optimisticMine.filter((id) => id !== optionId)
      : selected
        ? [optionId]
        : [];

    const formData = new FormData();
    formData.set("groupId", groupId);
    formData.set("optionId", optionId);
    formData.set("selected", String(selected));
    startTransition(async () => {
      setOptimisticMine(next);
      await votePollAction(formData);
    });
  }

  // Own vote changes are applied to the server counts for the instant view.
  const adjust = (id: string) =>
    (optimisticMine.includes(id) ? 1 : 0) - (mine.includes(id) ? 1 : 0);
  const myVoted = optimisticMine.length > 0 ? 1 : 0;
  const wasVoted = mine.length > 0 ? 1 : 0;
  const totalVoters = Math.max(0, voters + myVoted - wasVoted);

  return (
    <ul className="flex flex-col gap-2" aria-busy={pending}>
      {options.map((o) => {
        const count = Math.max(0, o.count + adjust(o.id));
        const percent = totalVoters === 0 ? 0 : Math.round((count * 100) / totalVoters);
        const chosen = optimisticMine.includes(o.id);
        return (
          <li key={o.id}>
            <button
              type="button"
              disabled={closed}
              onClick={() => toggle(o.id)}
              aria-pressed={chosen}
              className={cn(
                "relative flex min-h-11 w-full items-center justify-between gap-3 overflow-hidden rounded-md border px-3 py-2 text-left text-sm transition-colors",
                chosen ? "border-primary" : "hover:bg-accent",
                closed && "cursor-default",
              )}
            >
              <span
                aria-hidden
                className={cn("absolute inset-y-0 left-0", chosen ? "bg-primary/20" : "bg-muted")}
                style={{ width: `${percent}%` }}
              />
              <span className="relative flex min-w-0 items-center gap-2">
                {chosen && <Check className="size-4 shrink-0 text-primary" />}
                <span className={cn("break-words", o.leading && count > 0 && "font-semibold")}>{o.label}</span>
              </span>
              <span className="relative shrink-0 tabular-nums text-xs text-muted-foreground">
                {count} ({percent} %)
              </span>
            </button>
            {o.voters.length > 0 && (
              <p className="mt-1 px-1 text-xs text-muted-foreground">{o.voters.join(", ")}</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
