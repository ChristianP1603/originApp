import "server-only";
import { createClient } from "@/lib/supabase/server";
import { PHOTO_BUCKET, thumbPath } from "@/lib/domain/photos";

const SIGNED_URL_SECONDS = 60 * 60;

export type PhotoView = {
  id: string;
  eventId: string;
  eventTitle: string;
  uploaderName: string;
  uploadedBy: string;
  createdAt: string;
  thumbUrl: string | null;
  fullUrl: string | null;
  likeCount: number;
  likedByMe: boolean;
};

/** Signed URLs (private bucket) for a list of storage paths, keyed by path. */
export async function signedUrls(paths: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  if (paths.length === 0) return result;
  const supabase = await createClient();
  const { data } = await supabase.storage
    .from(PHOTO_BUCKET)
    .createSignedUrls(paths, SIGNED_URL_SECONDS);
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) result.set(item.path, item.signedUrl);
  }
  return result;
}

/** Photos of a group (optionally of one event), newest first, with likes and signed URLs. */
export async function loadPhotos(
  groupId: string,
  userId: string,
  options: { eventId?: string; limit?: number } = {},
): Promise<PhotoView[]> {
  const supabase = await createClient();

  let query = supabase
    .from("event_photos")
    .select("id, event_id, uploaded_by, storage_path, created_at, events!event_photos_event_id_group_id_fkey(title), profiles!event_photos_uploaded_by_fkey(display_name)")
    .eq("group_id", groupId)
    .order("created_at", { ascending: false })
    .limit(options.limit ?? 200);
  if (options.eventId) query = query.eq("event_id", options.eventId);

  const [{ data: photos, error }, { data: likes }] = await Promise.all([
    query,
    supabase.from("photo_likes").select("photo_id, user_id").eq("group_id", groupId),
  ]);
  // Never swallow this silently: an ambiguous embed once made all photos "disappear".
  if (error) console.error("loadPhotos failed", error.code, error.message);

  const rows = photos ?? [];
  const urls = await signedUrls(rows.flatMap((p) => [p.storage_path, thumbPath(p.storage_path)]));

  const likeSets = new Map<string, Set<string>>();
  for (const l of likes ?? []) {
    const set = likeSets.get(l.photo_id) ?? new Set<string>();
    set.add(l.user_id);
    likeSets.set(l.photo_id, set);
  }

  return rows.map((p) => ({
    id: p.id,
    eventId: p.event_id,
    eventTitle: p.events?.title ?? "",
    uploaderName: p.profiles?.display_name ?? "Ehemaliges Mitglied",
    uploadedBy: p.uploaded_by,
    createdAt: p.created_at,
    thumbUrl: urls.get(thumbPath(p.storage_path)) ?? urls.get(p.storage_path) ?? null,
    fullUrl: urls.get(p.storage_path) ?? null,
    likeCount: likeSets.get(p.id)?.size ?? 0,
    likedByMe: likeSets.get(p.id)?.has(userId) ?? false,
  }));
}

/** Signed URLs of the chosen cover photos, keyed by event id. */
export async function loadCoverUrls(
  events: { id: string; coverPhotoId: string | null }[],
): Promise<Map<string, string>> {
  const withCover = events.filter((e) => e.coverPhotoId);
  const result = new Map<string, string>();
  if (withCover.length === 0) return result;

  const supabase = await createClient();
  const { data } = await supabase
    .from("event_photos")
    .select("id, storage_path")
    .in("id", withCover.map((e) => e.coverPhotoId as string));
  const urls = await signedUrls((data ?? []).map((p) => p.storage_path));
  const pathById = new Map((data ?? []).map((p) => [p.id, p.storage_path]));

  for (const e of withCover) {
    const path = pathById.get(e.coverPhotoId as string);
    const url = path ? urls.get(path) : undefined;
    if (url) result.set(e.id, url);
  }
  return result;
}
