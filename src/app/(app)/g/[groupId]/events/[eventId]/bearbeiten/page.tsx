import { canManageEvents } from "@/lib/auth/roles";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isUuid, requireGroup } from "@/lib/auth/dal";
import { loadEvent } from "@/lib/data/events";
import { EventForm } from "../../event-form";

export const metadata: Metadata = { title: "Event bearbeiten" };

export default async function EditEventPage({
  params,
}: PageProps<"/g/[groupId]/events/[eventId]/bearbeiten">) {
  const { groupId, eventId } = await params;
  if (!isUuid(eventId)) notFound();
  const { group, role } = await requireGroup(groupId);
  const event = await loadEvent(group.id, eventId);
  if (!event) notFound();

  const canManage = canManageEvents(role);
  if (!canManage) notFound();

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Event bearbeiten</h1>
      <EventForm
        groupId={group.id}
        eventId={event.id}
        initial={{
          title: event.title,
          description: event.description,
          locationText: event.locationText ?? "",
          locationUrl: event.locationUrl ?? "",
          dateMode: event.status === "planning" ? "poll" : "fixed",
          startDate: event.startDate ?? "",
          endDate: event.endDate ?? "",
          startTime: event.startTime ?? "",
          endTime: event.endTime ?? "",
        }}
      />
    </div>
  );
}
