"use client";

import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/form-submit";
import { renameGroupAction } from "@/lib/actions/groups";

export function RenameGroup({ groupId, name }: { groupId: string; name: string }) {
  const [state, action] = useActionState(renameGroupAction, undefined);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="groupId" value={groupId} />
      <Label htmlFor="group-name">Name der Gruppe</Label>
      <div className="flex gap-2">
        <Input id="group-name" name="name" defaultValue={name} required maxLength={80} />
        <SubmitButton pendingLabel="Speichern ...">Speichern</SubmitButton>
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
    </form>
  );
}
