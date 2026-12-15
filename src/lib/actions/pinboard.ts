"use server";

import { revalidatePath } from "next/cache";
import { requireGroup } from "@/lib/auth/dal";
import { canManageEvents } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import {
  createPollSchema,
  pinboardPostSchema,
  pinboardRefSchema,
  pollRefSchema,
  pollVoteSchema,
} from "@/lib/validation/pinboard";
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

export async function createPollAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = createPollSchema.safeParse({
    groupId: formData.get("groupId"),
    question: formData.get("question") ?? "",
    options: formData.get("options") ?? "",
    multiple: formData.get("multiple") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { role } = await requireGroup(parsed.data.groupId);
  if (!canManageEvents(role)) return { error: "Nur Orga darf Umfragen erstellen." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_poll", {
    p_group_id: parsed.data.groupId,
    p_question: parsed.data.question,
    p_multiple: parsed.data.multiple,
    p_options: parsed.data.options,
  });
  if (error) return { error: "Die Umfrage konnte nicht erstellt werden." };

  revalidatePath(path(parsed.data.groupId));
  return undefined;
}

export async function votePollAction(formData: FormData): Promise<void> {
  const parsed = pollVoteSchema.safeParse({
    groupId: formData.get("groupId"),
    optionId: formData.get("optionId"),
    selected: formData.get("selected"),
  });
  if (!parsed.success) return;
  await requireGroup(parsed.data.groupId);

  const supabase = await createClient();
  const { error } = await supabase.rpc("cast_poll_vote", {
    p_option_id: parsed.data.optionId,
    p_selected: parsed.data.selected,
  });
  // P0001: the poll was closed in the meantime; the page reload shows it.
  if (error && error.code !== "P0001") console.error("cast_poll_vote failed", error.code);

  revalidatePath(path(parsed.data.groupId));
}

export async function setPollClosedAction(formData: FormData): Promise<void> {
  const ref = pollRefSchema.safeParse({
    groupId: formData.get("groupId"),
    pollId: formData.get("pollId"),
  });
  if (!ref.success) return;
  await requireGroup(ref.data.groupId);

  const supabase = await createClient();
  await supabase
    .from("polls")
    .update({ closed: formData.get("closed") === "true" })
    .eq("id", ref.data.pollId)
    .eq("group_id", ref.data.groupId);

  revalidatePath(path(ref.data.groupId));
}

export async function deletePollAction(formData: FormData): Promise<void> {
  const ref = pollRefSchema.safeParse({
    groupId: formData.get("groupId"),
    pollId: formData.get("pollId"),
  });
  if (!ref.success) return;
  await requireGroup(ref.data.groupId);

  const supabase = await createClient();
  await supabase.from("polls").delete().eq("id", ref.data.pollId).eq("group_id", ref.data.groupId);

  revalidatePath(path(ref.data.groupId));
}
