"use server";

import { revalidatePath } from "next/cache";
import { requireGroup } from "@/lib/auth/dal";
import { canManageEvents } from "@/lib/auth/roles";
import { thumbPath, PHOTO_BUCKET } from "@/lib/domain/photos";
import { createClient } from "@/lib/supabase/server";
import { coverSchema, likeSchema, photoRefSchema, registerPhotoSchema } from "@/lib/validation/photos";
import type { ActionState } from "./result";

function revalidate(groupId: string, eventId?: string) {
  revalidatePath(`/g/${groupId}/fotos`);
  revalidatePath(`/g/${groupId}/events`);
  if (eventId) revalidatePath(`/g/${groupId}/events/${eventId}`);
}

/**
 * Called after the browser has uploaded the files to Storage: records the
 * photo. RLS checks membership; the path must lie in this group's and event's folder.
 */
export async function registerPhotoAction(input: {
  groupId: string;
  eventId: string;
  path: string;
}): Promise<ActionState> {
  const parsed = registerPhotoSchema.safeParse(input);
  if (!parsed.success) return { error: "Das Foto konnte nicht gespeichert werden." };
  const { user } = await requireGroup(parsed.data.groupId);

  const supabase = await createClient();
  const { error } = await supabase.from("event_photos").insert({
    event_id: parsed.data.eventId,
    group_id: parsed.data.groupId,
    uploaded_by: user.id,
    storage_path: parsed.data.path.toLowerCase(),
  });
  if (error) return { error: "Das Foto konnte nicht gespeichert werden." };

  revalidate(parsed.data.groupId, parsed.data.eventId);
  return undefined;
}

export async function deletePhotoAction(formData: FormData): Promise<void> {
  const ref = photoRefSchema.safeParse({
    groupId: formData.get("groupId"),
    photoId: formData.get("photoId"),
  });
  if (!ref.success) return;
  await requireGroup(ref.data.groupId);

  const supabase = await createClient();
  const { data: photo } = await supabase
    .from("event_photos")
    .select("storage_path, event_id")
    .eq("id", ref.data.photoId)
    .eq("group_id", ref.data.groupId)
    .maybeSingle();
  if (!photo) return;

  // RLS lets only the uploader and organisers delete; delete the record first
  // so that a denied request leaves the files untouched.
  const { data: deleted } = await supabase
    .from("event_photos")
    .delete()
    .eq("id", ref.data.photoId)
    .select("id");
  if (!deleted || deleted.length === 0) return;

  await supabase.storage.from(PHOTO_BUCKET).remove([photo.storage_path, thumbPath(photo.storage_path)]);
  revalidate(ref.data.groupId, photo.event_id);
}

export async function toggleLikeAction(formData: FormData): Promise<void> {
  const parsed = likeSchema.safeParse({
    groupId: formData.get("groupId"),
    photoId: formData.get("photoId"),
    liked: formData.get("liked"),
  });
  if (!parsed.success) return;
  const { user } = await requireGroup(parsed.data.groupId);

  const supabase = await createClient();
  if (parsed.data.liked) {
    await supabase
      .from("photo_likes")
      .upsert(
        { photo_id: parsed.data.photoId, group_id: parsed.data.groupId, user_id: user.id },
        { onConflict: "photo_id,user_id", ignoreDuplicates: true },
      );
  } else {
    await supabase
      .from("photo_likes")
      .delete()
      .eq("photo_id", parsed.data.photoId)
      .eq("user_id", user.id);
  }
  revalidatePath(`/g/${parsed.data.groupId}/fotos`);
}

export async function setCoverPhotoAction(formData: FormData): Promise<void> {
  const parsed = coverSchema.safeParse({
    groupId: formData.get("groupId"),
    eventId: formData.get("eventId"),
    photoId: formData.get("photoId") ?? "",
  });
  if (!parsed.success) return;
  const { role } = await requireGroup(parsed.data.groupId);
  if (!canManageEvents(role)) return;

  const supabase = await createClient();
  await supabase
    .from("events")
    .update({ cover_photo_id: parsed.data.photoId })
    .eq("id", parsed.data.eventId)
    .eq("group_id", parsed.data.groupId);

  revalidate(parsed.data.groupId, parsed.data.eventId);
}
