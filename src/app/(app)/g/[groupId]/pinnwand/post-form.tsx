"use client";

import { useActionState, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/components/form-submit";
import { createPostAction } from "@/lib/actions/pinboard";
import type { ActionState } from "@/lib/actions/result";

export function PostForm({ groupId, onDone }: { groupId: string; onDone?: () => void }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(
    async (prev: ActionState, formData: FormData) => {
      const result = await createPostAction(prev, formData);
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
        <Label htmlFor="post-title">Überschrift</Label>
        <Input id="post-title" name="title" required maxLength={120} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="post-body">Text (optional)</Label>
        <Textarea id="post-body" name="body" rows={4} maxLength={5000} />
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <SubmitButton pendingLabel="Wird veröffentlicht ..." className="w-fit">
        Veröffentlichen
      </SubmitButton>
    </form>
  );
}
