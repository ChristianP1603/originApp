"use client";

import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/form-submit";
import { createGroupAction } from "@/lib/actions/groups";

export function CreateGroupForm() {
  const [state, action] = useActionState(createGroupAction, undefined);

  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" required maxLength={80} autoComplete="off" />
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <SubmitButton pendingLabel="Wird erstellt ...">Gruppe erstellen</SubmitButton>
    </form>
  );
}
