import { Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deletePhotoAction, setCoverPhotoAction } from "@/lib/actions/photos";
import type { PhotoView } from "@/lib/data/photos";
import { LikeButton } from "./like-button";

/**
 * Grid of photos. Thumbnails open the full-size picture in a new tab.
 * Delete is offered to the uploader and organisers, "cover" to organisers
 * (RLS enforces both again).
 */
export function PhotoGrid({
  groupId,
  userId,
  canModerate,
  coverPhotoId,
  photos,
  showEvent = false,
}: {
  groupId: string;
  userId: string;
  canModerate: boolean;
  coverPhotoId?: string | null;
  photos: PhotoView[];
  showEvent?: boolean;
}) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {photos.map((p) => {
        const canDelete = canModerate || p.uploadedBy === userId;
        const isCover = coverPhotoId === p.id;
        return (
          <li key={p.id} className="flex flex-col overflow-hidden rounded-lg border bg-card">
            {p.thumbUrl && p.fullUrl ? (
              <a href={p.fullUrl} target="_blank" rel="noopener noreferrer" className="block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.thumbUrl}
                  alt={`Foto von ${p.uploaderName}`}
                  loading="lazy"
                  className="aspect-square w-full object-cover"
                />
              </a>
            ) : (
              <div className="flex aspect-square items-center justify-center bg-muted text-xs text-muted-foreground">
                Nicht verfügbar
              </div>
            )}
            <div className="flex flex-col gap-1 p-2">
              {showEvent && <p className="truncate text-xs font-medium">{p.eventTitle}</p>}
              <p className="truncate text-xs text-muted-foreground">{p.uploaderName}</p>
              <div className="flex flex-wrap items-center gap-1">
                <LikeButton groupId={groupId} photoId={p.id} liked={p.likedByMe} count={p.likeCount} />
                {canModerate && coverPhotoId !== undefined && (
                  <form action={setCoverPhotoAction}>
                    <input type="hidden" name="groupId" value={groupId} />
                    <input type="hidden" name="eventId" value={p.eventId} />
                    <input type="hidden" name="photoId" value={isCover ? "" : p.id} />
                    <Button
                      type="submit"
                      variant="ghost"
                      size="sm"
                      aria-pressed={isCover}
                      title={isCover ? "Titelbild entfernen" : "Als Titelbild verwenden"}
                    >
                      <Star className={isCover ? "fill-primary text-primary" : undefined} />
                      <span className="sr-only">{isCover ? "Titelbild entfernen" : "Als Titelbild"}</span>
                    </Button>
                  </form>
                )}
                {canDelete && (
                  <form action={deletePhotoAction}>
                    <input type="hidden" name="groupId" value={groupId} />
                    <input type="hidden" name="photoId" value={p.id} />
                    <Button type="submit" variant="ghost" size="sm" title="Foto löschen">
                      <Trash2 />
                      <span className="sr-only">Foto löschen</span>
                    </Button>
                  </form>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
