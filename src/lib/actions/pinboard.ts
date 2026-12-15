"use server";

import { revalidatePath } from "next/cache";
import { requireGroup } from "@/lib/auth/dal";
import { canManageEvents } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { pinboardPostSchema, pinboardRefSchema } from "@/lib/validation/pinboard";
import type { ActionState } from "./result";

const path = (groupId: string) => `/g/${groupId}/pinnwand`;

export async function createPostAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = pinboardPostSchema.safeParse({
    groupId: formData.get("groupId"),
    title: formData.get("title") ?? "",
    body: formData.get("body") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { user, role } = await requireGroup(parsed.data.groupId);
  if (!canManageEvents(role)) return { error: "Nur Orga darf Beiträge schreiben." };

  const supabase = await createClient();
  const { error } = await supabase.from("pinboard_posts").insert({
    group_id: parsed.data.groupId,
    author_id: user.id,
    title: parsed.data.title,
    body: parsed.data.body,
  });
  if (error) return { error: "Der Beitrag konnte nicht gespeichert werden." };

  revalidatePath(path(parsed.data.groupId));
  return undefined;
}

export async function togglePinAction(formData: FormData): Promise<void> {
  const ref = pinboardRefSchema.safeParse({
    groupId: formData.get("groupId"),
    postId: formData.get("postId"),
  });
  if (!ref.success) return;
  await requireGroup(ref.data.groupId);

  const pinned = formData.get("pinned") === "true";
  const supabase = await createClient();
  await supabase
    .from("pinboard_posts")
    .update({ pinned })
    .eq("id", ref.data.postId)
    .eq("group_id", ref.data.groupId);

  revalidatePath(path(ref.data.groupId));
}

export async function deletePostAction(formData: FormData): Promise<void> {
  const ref = pinboardRefSchema.safeParse({
    groupId: formData.get("groupId"),
    postId: formData.get("postId"),
  });
  if (!ref.success) return;
  await requireGroup(ref.data.groupId);

  const supabase = await createClient();
  await supabase
    .from("pinboard_posts")
    .delete()
    .eq("id", ref.data.postId)
    .eq("group_id", ref.data.groupId);

  revalidatePath(path(ref.data.groupId));
}
