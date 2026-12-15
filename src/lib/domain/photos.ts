export const PHOTO_BUCKET = "event-photos";
export const MAX_FULL_EDGE = 1600;
export const MAX_THUMB_EDGE = 480;
/** Photos from the phone camera are shrunk in the browser; this limits what we try to read. */
export const MAX_SOURCE_BYTES = 30 * 1024 * 1024;
export const MAX_PHOTOS_PER_UPLOAD = 20;

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const PATH_RE = new RegExp(`^(${UUID})/(${UUID})/(${UUID})\\.jpg$`);

/** Scales (width, height) down so the longer edge is at most `maxEdge`; never scales up. */
export function scaledSize(
  width: number,
  height: number,
  maxEdge: number,
): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  const longest = Math.max(width, height);
  if (longest <= maxEdge) return { width, height };
  const factor = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * factor)),
    height: Math.max(1, Math.round(height * factor)),
  };
}

export function photoPath(groupId: string, eventId: string, photoId: string): string {
  return `${groupId}/${eventId}/${photoId}.jpg`;
}

/** The thumbnail lies next to the full-size file: "<id>_t.jpg". */
export function thumbPath(path: string): string {
  return path.replace(/\.jpg$/, "_t.jpg");
}

/** Splits a storage path, or returns null if it does not have the expected shape. */
export function parsePhotoPath(
  path: string,
): { groupId: string; eventId: string; photoId: string } | null {
  const m = PATH_RE.exec(path.toLowerCase());
  return m ? { groupId: m[1], eventId: m[2], photoId: m[3] } : null;
}

/**
 * Orders photos for "best photos": most likes first, then newest. Photos
 * without likes are not "best" and are left out.
 */
export function rankBestPhotos<T extends { createdAt: string; likeCount: number }>(
  photos: readonly T[],
  limit: number,
): T[] {
  return photos
    .filter((p) => p.likeCount > 0)
    .sort(
      (a, b) =>
        b.likeCount - a.likeCount ||
        (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0),
    )
    .slice(0, Math.max(0, limit));
}
