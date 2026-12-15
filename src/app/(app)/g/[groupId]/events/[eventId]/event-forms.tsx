"use client";

import { useActionState, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/components/form-submit";
import {
  addCommentAction,
  addDateOptionAction,
  addProgramItemAction,
} from "@/lib/actions/events";
import type { ActionState } from "@/lib/actions/result";

/** Runs the action and resets the form after a successful submit. */
function useResettingAction(
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>,
) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction] = useActionState(
    async (prev: ActionState, formData: FormData) => {
      const result = await action(prev, formData);
      if (!result?.error) formRef.current?.reset();
      return result;
    },
    undefined,
  );
  return { formRef, state, formAction };
}

function ErrorText({ error }: { error?: string }) {
  if (!error) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {error}
    </p>
  );
}

export function CommentForm({ groupId, eventId }: { groupId: string; eventId: string }) {
  const { formRef, state, formAction } = useResettingAction(addCommentAction);
  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="eventId" value={eventId} />
      <Label htmlFor="comment-body" className="sr-only">
        Kommentar
      </Label>
      <Textarea id="comment-body" name="body" rows={3} maxLength={2000} required placeholder="Wünsche, Ideen, Fragen ..." />
      <ErrorText error={state?.error} />
      <SubmitButton pendingLabel="Wird gesendet ..." className="w-fit">
        Kommentar senden
      </SubmitButton>
    </form>
  );
}

export function DateOptionForm({ groupId, eventId }: { groupId: string; eventId: string }) {
  const { formRef, state, formAction } = useResettingAction(addDateOptionAction);
  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="eventId" value={eventId} />
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor="opt-start">Von</Label>
          <Input id="opt-start" name="startDate" type="date" required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="opt-end">Bis (optional)</Label>
          <Input id="opt-end" name="endDate" type="date" />
        </div>
      </div>
      <ErrorText error={state?.error} />
      <SubmitButton variant="secondary" pendingLabel="Wird gespeichert ..." className="w-fit">
        Terminvorschlag hinzufügen
      </SubmitButton>
    </form>
  );
}

export function ProgramItemForm({
  groupId,
  eventId,
  defaultDay,
}: {
  groupId: string;
  eventId: string;
  defaultDay: string;
}) {
  const { formRef, state, formAction } = useResettingAction(addProgramItemAction);
  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="eventId" value={eventId} />
      <div className="flex flex-col gap-2">
        <Label htmlFor="prog-day">Tag</Label>
        <Input id="prog-day" name="day" type="date" required defaultValue={defaultDay} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="prog-title">Programmpunkt</Label>
        <Input id="prog-title" name="title" required maxLength={200} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="prog-desc">Details (optional)</Label>
        <Textarea id="prog-desc" name="description" rows={3} maxLength={2000} />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isAlternative" className="size-4" />
        Alternativprogramm
      </label>
      <ErrorText error={state?.error} />
      <SubmitButton variant="secondary" pendingLabel="Wird gespeichert ..." className="w-fit">
        Programmpunkt hinzufügen
      </SubmitButton>
    </form>
  );
}
