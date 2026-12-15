import type { Metadata } from "next";
import Link from "next/link";
import { requireGroup } from "@/lib/auth/dal";
import { canManageEvents } from "@/lib/auth/roles";
import { loadPhotos } from "@/lib/data/photos";
import { rankBestPhotos } from "@/lib/domain/photos";
import { PhotoGrid } from "@/components/photos/photo-grid";

export const metadata: Metadata = { title: "Fotos" };

export default async function PhotosPage({ params }: PageProps<"/g/[groupId]/fotos">) {
  const { groupId } = await params;
  const { group, role, user } = await requireGroup(groupId);
  const photos = await loadPhotos(group.id, user.id);

  const bestPhotos = rankBestPhotos(photos, 12);

  const byEvent = new Map<string, { title: string; photos: typeof photos }>();
  for (const p of photos) {
    const entry = byEvent.get(p.eventId) ?? { title: p.eventTitle, photos: [] };
    entry.photos.push(p);
    byEvent.set(p.eventId, entry);
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Fotos</h1>

      {photos.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Noch keine Fotos. Hochladen kannst du sie bei den einzelnen Events.
        </p>
      )}

      {bestPhotos.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Beste Fotos</h2>
          <PhotoGrid
            groupId={group.id}
            userId={user.id}
            canModerate={canManageEvents(role)}
            photos={bestPhotos}
            showEvent
          />
        </section>
      )}

      {[...byEvent.entries()].map(([eventId, entry]) => (
        <section key={eventId} className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">
            <Link href={`/g/${group.id}/events/${eventId}`} className="hover:underline">
              {entry.title}
            </Link>
          </h2>
          <PhotoGrid
            groupId={group.id}
            userId={user.id}
            canModerate={canManageEvents(role)}
            photos={entry.photos}
          />
        </section>
      ))}
    </div>
  );
}
