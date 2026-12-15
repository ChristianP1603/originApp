"use client";

import { useActionState, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/components/form-submit";
import { createPollAction } from "@/lib/actions/pinboard";
import type { ActionState } from "@/lib/actions/result";

export function PollForm({ groupId, onDone }: { groupId: string; onDone?: () => void }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(
    async (prev: ActionState, formData: FormData) => {
      const result = await createPollAction(prev, formData);
      if (!result?.error) {
        formRef.current?.reset();
        onDone?.();
      }
      return result;
    },
    undefined,
  );

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-3">
      <input type="hidden" name="groupId" value={groupId} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="poll-question">Frage</Label>
        <Input id="poll-question" name="question" required maxLength={200} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="poll-options">Antworten (eine pro Zeile, 2 bis 10)</Label>
        <Textarea id="poll-options" name="options" rows={4} required placeholder={"Kroatien\nItalien"} />
      </div>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" name="multiple" />
        Mehrfachauswahl erlauben
      </label>
      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <SubmitButton pendingLabel="Wird erstellt ..." className="w-fit">
        Umfrage erstellen
      </SubmitButton>
    </form>
  );
}
