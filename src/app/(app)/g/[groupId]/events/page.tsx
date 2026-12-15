import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, ChevronRight, Plus } from "lucide-react";
import { requireGroup } from "@/lib/auth/dal";
import { canManageEvents } from "@/lib/auth/roles";
import { listEvents, type EventSummary } from "@/lib/data/events";
import { loadCoverUrls } from "@/lib/data/photos";
import { formatWhen, partitionEvents } from "@/lib/domain/events";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Events" };

function berlinToday(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());
}

function EventRow({
  groupId,
  event,
  coverUrl,
}: {
  groupId: string;
  event: EventSummary;
  coverUrl: string | undefined;
}) {
  const cover = coverUrl ?? event.coverImage;
  const when =
    event.startDate && event.endDate
      ? formatWhen(event.startDate, event.endDate, event.startTime, event.endTime)
      : "Termin wird abgestimmt";
  return (
    <li>
      <Link
        href={`/g/${groupId}/events/${event.id}`}
        className="group block overflow-hidden rounded-xl border bg-card shadow-sm transition-shadow hover:shadow-md"
      >
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover}
            alt=""
            className="aspect-[2/1] w-full object-cover"
            loading="lazy"
          />
        )}
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">{event.title}</p>
            <p className="truncate text-sm text-primary">{when}</p>
            <p className="truncate text-xs text-muted-foreground">
              {event.locationText ?? ""}
              {event.locationText && event.yesCount > 0 ? " · " : ""}
              {event.yesCount > 0 ? `${event.yesCount} Zusagen` : ""}
            </p>
          </div>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </div>
      </Link>
    </li>
  );
}

export default async function EventsPage({ params }: PageProps<"/g/[groupId]/events">) {
  const { groupId } = await params;
  const { group, role } = await requireGroup(groupId);
  const events = await listEvents(group.id);
  const coverUrls = await loadCoverUrls(events);
  const { upcoming, past } = partitionEvents(events, berlinToday());

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Events</h1>
        <div className="flex gap-2">
        <Button asChild variant="outline">
          <Link href={`/g/${group.id}/events/kalender`}>
            <CalendarPlus />
            Kalender
          </Link>
        </Button>
        {canManageEvents(role) && (
          <Button asChild>
            <Link href={`/g/${group.id}/events/neu`}>
              <Plus />
              Neues Event
            </Link>
          </Button>
        )}
        </div>
      </div>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Anstehend</h2>
        {upcoming.length === 0 ? (
          <p className="text-sm text-muted-foreground">Keine anstehenden Events.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {upcoming.map((e) => (
              <EventRow key={e.id} groupId={group.id} event={e} coverUrl={coverUrls.get(e.id)} />
            ))}
          </ul>
        )}
      </section>

      {past.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Vergangen</h2>
          <ul className="flex flex-col gap-2">
            {past.map((e) => (
              <EventRow key={e.id} groupId={group.id} event={e} coverUrl={coverUrls.get(e.id)} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
