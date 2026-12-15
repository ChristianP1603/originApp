import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { requireGroup } from "@/lib/auth/dal";
import { canManageEvents } from "@/lib/auth/roles";
import { listEvents, type EventSummary } from "@/lib/data/events";
import { formatDateRange, partitionEvents } from "@/lib/domain/events";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Events" };

function berlinToday(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());
}

function EventRow({ groupId, event }: { groupId: string; event: EventSummary }) {
  const when =
    event.startDate && event.endDate
      ? formatDateRange(event.startDate, event.endDate)
      : "Termin wird abgestimmt";
  return (
    <li>
      <Link
        href={`/g/${groupId}/events/${event.id}`}
        className="flex items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 transition-colors hover:bg-accent"
      >
        <div className="min-w-0">
          <p className="truncate font-medium">{event.title}</p>
          <p className="truncate text-xs text-muted-foreground">
            {when}
            {event.locationText ? ` · ${event.locationText}` : ""}
            {event.yesCount > 0 ? ` · ${event.yesCount} Zusagen` : ""}
          </p>
        </div>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}

export default async function EventsPage({ params }: PageProps<"/g/[groupId]/events">) {
  const { groupId } = await params;
  const { group, role } = await requireGroup(groupId);
  const events = await listEvents(group.id);
  const { upcoming, past } = partitionEvents(events, berlinToday());

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Events</h1>
        {canManageEvents(role) && (
          <Button asChild>
            <Link href={`/g/${group.id}/events/neu`}>
              <Plus />
              Neues Event
            </Link>
          </Button>
        )}
      </div>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Anstehend</h2>
        {upcoming.length === 0 ? (
          <p className="text-sm text-muted-foreground">Keine anstehenden Events.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {upcoming.map((e) => (
              <EventRow key={e.id} groupId={group.id} event={e} />
            ))}
          </ul>
        )}
      </section>

      {past.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Vergangen</h2>
          <ul className="flex flex-col gap-2">
            {past.map((e) => (
              <EventRow key={e.id} groupId={group.id} event={e} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
