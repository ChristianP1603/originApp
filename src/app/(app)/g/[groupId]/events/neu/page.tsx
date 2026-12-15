import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireGroup } from "@/lib/auth/dal";
import { canManageEvents } from "@/lib/auth/roles";
import { EventForm } from "../event-form";

export const metadata: Metadata = { title: "Neues Event" };

export default async function NewEventPage({ params }: PageProps<"/g/[groupId]/events/neu">) {
  const { groupId } = await params;
  const { group, role } = await requireGroup(groupId);
  if (!canManageEvents(role)) notFound();

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Neues Event</h1>
      <EventForm groupId={group.id} />
    </div>
  );
}
