"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/form-submit";
import { acceptInviteAction } from "@/lib/actions/groups";

export function AcceptInviteForm({ token }: { token: string }) {
  const [state, action] = useActionState(acceptInviteAction, undefined);

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="token" value={token} />
      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <SubmitButton className="w-full" pendingLabel="Beitritt ...">
        Gruppe beitreten
      </SubmitButton>
    </form>
  );
}
