"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/form-submit";
import { createInviteAction } from "@/lib/actions/groups";

export function InviteCreator({ groupId }: { groupId: string }) {
  const [state, action] = useActionState(createInviteAction, undefined);

  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="groupId" value={groupId} />
      <input type="hidden" name="validDays" value="7" />
      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <SubmitButton variant="secondary" pendingLabel="Wird erstellt ...">
        Neuen Einladungslink erstellen (7 Tage gültig)
      </SubmitButton>
    </form>
  );
}
