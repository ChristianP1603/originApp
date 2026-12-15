"use client";

import { useOptimistic, useTransition } from "react";
import { Button } from "@/components/ui/button";

type Response = "yes" | "maybe" | "no";

/**
 * Answer buttons that show the chosen answer immediately while the server
 * action runs in the background.
 */
export function ChoiceButtons({
  action,
  hidden,
  current,
  options,
}: {
  action: (formData: FormData) => Promise<void>;
  hidden: Record<string, string>;
  current: Response | undefined;
  options: { value: Response; label: string }[];
}) {
  const [optimistic, setOptimistic] = useOptimistic(current);
  const [pending, startTransition] = useTransition();

  function choose(value: Response) {
    const formData = new FormData();
    for (const [k, v] of Object.entries(hidden)) formData.set(k, v);
    formData.set("response", value);
    startTransition(async () => {
      setOptimistic(value);
      await action(formData);
    });
  }

  return (
    <div className="flex gap-2" aria-busy={pending}>
      {options.map(({ value, label }) => (
        <Button
          key={value}
          type="button"
          variant={optimistic === value ? "default" : "outline"}
          data-response={optimistic === value ? value : undefined}
          size="sm"
          className="flex-1"
          aria-pressed={optimistic === value}
          onClick={() => choose(value)}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}
