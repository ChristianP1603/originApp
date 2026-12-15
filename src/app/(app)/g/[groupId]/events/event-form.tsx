"use client";

import { useActionState, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SubmitButton } from "@/components/form-submit";
import { createEventAction, updateEventAction } from "@/lib/actions/events";

export type EventFormValues = {
  title: string;
  description: string;
  locationText: string;
  locationUrl: string;
  dateMode: "fixed" | "poll";
  startDate: string;
  endDate: string;
};

export const EMPTY_EVENT: EventFormValues = {
  title: "",
  description: "",
  locationText: "",
  locationUrl: "",
  dateMode: "fixed",
  startDate: "",
  endDate: "",
};

export function EventForm({
  groupId,
  eventId,
  initial = EMPTY_EVENT,
}: {
  groupId: string;
  eventId?: string;
  initial?: EventFormValues;
}) {
  const [state, action] = useActionState(
    eventId ? updateEventAction : createEventAction,
    undefined,
  );
  const [mode, setMode] = useState(initial.dateMode);

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="groupId" value={groupId} />
      {eventId && <input type="hidden" name="eventId" value={eventId} />}

      <div className="flex flex-col gap-2">
        <Label htmlFor="title">Titel</Label>
        <Input id="title" name="title" required maxLength={120} defaultValue={initial.title} />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Termin</legend>
        <label className="flex min-h-11 items-center gap-3 rounded-md border px-3 text-sm">
          <input
            type="radio"
            name="dateMode"
            value="fixed"
            checked={mode === "fixed"}
            onChange={() => setMode("fixed")}
          />
          Termin steht fest
        </label>
        <label className="flex min-h-11 items-center gap-3 rounded-md border px-3 text-sm">
          <input
            type="radio"
            name="dateMode"
            value="poll"
            checked={mode === "poll"}
            onChange={() => setMode("poll")}
          />
          Termin wird abgestimmt (Vorschläge danach auf der Event-Seite)
        </label>
        {mode === "fixed" && (
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="startDate">Von</Label>
              <Input id="startDate" name="startDate" type="date" required defaultValue={initial.startDate} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="endDate">Bis (optional)</Label>
              <Input id="endDate" name="endDate" type="date" defaultValue={initial.endDate} />
            </div>
          </div>
        )}
      </fieldset>

      <div className="flex flex-col gap-2">
        <Label htmlFor="description">Beschreibung</Label>
        <Textarea id="description" name="description" rows={6} maxLength={5000} defaultValue={initial.description} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="locationText">Ort / Unterkunft</Label>
        <Input id="locationText" name="locationText" maxLength={200} defaultValue={initial.locationText} />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="locationUrl">Link (optional)</Label>
        <Input
          id="locationUrl"
          name="locationUrl"
          type="url"
          inputMode="url"
          placeholder="https://"
          maxLength={2048}
          defaultValue={initial.locationUrl}
        />
      </div>

      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <SubmitButton pendingLabel="Wird gespeichert ...">
        {eventId ? "Speichern" : "Event erstellen"}
      </SubmitButton>
    </form>
  );
}
