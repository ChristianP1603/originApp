"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireGroup } from "@/lib/auth/dal";
import {
  commentSchema,
  dateOptionSchema,
  eventFormSchema,
  eventRefSchema,
  idRefSchema,
  programItemSchema,
  rsvpSchema,
  voteSchema,
} from "@/lib/validation/events";
import type { ActionState } from "./result";

// Authorization is enforced by RLS (see the events migration). Every action
// additionally requires membership of the group, so a forged id of another
// group fails early.

function eventPath(groupId: string, eventId: string) {
  return `/g/${groupId}/events/${eventId}`;
}

function formFields(formData: FormData, keys: string[]) {
  return Object.fromEntries(keys.map((k) => [k, formData.get(k) ?? ""]));
}

const EVENT_FIELDS = [
  "groupId", "title", "description", "locationText", "locationUrl",
  "dateMode", "startDate", "endDate", "startTime", "endTime",
];

export async function createEventAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = eventFormSchema.safeParse(formFields(formData, EVENT_FIELDS));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { user } = await requireGroup(parsed.data.groupId);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .insert({
      group_id: parsed.data.groupId,
      title: parsed.data.title,
      description: parsed.data.description,
      location_text: parsed.data.locationText,
      location_url: parsed.data.locationUrl,
      status: parsed.data.status,
      start_date: parsed.data.startDate,
      end_date: parsed.data.endDate,
      start_time: parsed.data.startTime,
      end_time: parsed.data.endTime,
      created_by: user.id,
    })
    .select("id")
    .single();
  if (error || !data) return { error: "Das Event konnte nicht erstellt werden." };

  redirect(eventPath(parsed.data.groupId, data.id));
}

export async function updateEventAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ref = eventRefSchema.safeParse(formFields(formData, ["groupId", "eventId"]));
  const parsed = eventFormSchema.safeParse(formFields(formData, EVENT_FIELDS));
  if (!ref.success || !parsed.success) {
    return { error: parsed.success ? "Ungültiges Event." : parsed.error.issues[0].message };
  }
  await requireGroup(ref.data.groupId);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .update({
      title: parsed.data.title,
      description: parsed.data.description,
      location_text: parsed.data.locationText,
      location_url: parsed.data.locationUrl,
      status: parsed.data.status,
      start_date: parsed.data.startDate,
      end_date: parsed.data.endDate,
      start_time: parsed.data.startTime,
      end_time: parsed.data.endTime,
    })
    .eq("id", ref.data.eventId)
    .eq("group_id", ref.data.groupId)
    .select("id");
  // RLS filters rows the user may not edit: no row means no permission.
  if (error || !data || data.length === 0) {
    return { error: "Das Event konnte nicht gespeichert werden." };
  }

  redirect(eventPath(ref.data.groupId, ref.data.eventId));
}

export async function deleteEventAction(formData: FormData): Promise<void> {
  const ref = eventRefSchema.safeParse(formFields(formData, ["groupId", "eventId"]));
  if (!ref.success) return;
  await requireGroup(ref.data.groupId);

  const supabase = await createClient();
  await supabase.from("events").delete().eq("id", ref.data.eventId).eq("group_id", ref.data.groupId);
  redirect(`/g/${ref.data.groupId}/events`);
}

export async function setRsvpAction(formData: FormData): Promise<void> {
  const parsed = rsvpSchema.safeParse(formFields(formData, ["groupId", "eventId", "response"]));
  if (!parsed.success) return;
  const { user } = await requireGroup(parsed.data.groupId);

  const supabase = await createClient();
  // No upsert: ON CONFLICT DO UPDATE would need update rights on the key
  // columns, which are deliberately not granted. Update first, insert if new.
  const { data: updated, error: updateError } = await supabase
    .from("event_rsvps")
    .update({ response: parsed.data.response, updated_at: new Date().toISOString() })
    .eq("event_id", parsed.data.eventId)
    .eq("user_id", user.id)
    .select("event_id");
  if (updateError) console.error("rsvp update failed", updateError.code);
  if (!updateError && (updated ?? []).length === 0) {
    const { error } = await supabase.from("event_rsvps").insert({
      event_id: parsed.data.eventId,
      group_id: parsed.data.groupId,
      user_id: user.id,
      response: parsed.data.response,
    });
    if (error) console.error("rsvp insert failed", error.code);
  }
  revalidatePath(eventPath(parsed.data.groupId, parsed.data.eventId));
}

export async function voteDateAction(formData: FormData): Promise<void> {
  const parsed = voteSchema.safeParse(
    formFields(formData, ["groupId", "eventId", "optionId", "response"]),
  );
  if (!parsed.success) return;
  const { user } = await requireGroup(parsed.data.groupId);

  const supabase = await createClient();
  // Update first, insert if this is the first vote (see setRsvpAction).
  const { data: updated, error: updateError } = await supabase
    .from("event_date_votes")
    .update({ response: parsed.data.response })
    .eq("option_id", parsed.data.optionId)
    .eq("user_id", user.id)
    .select("option_id");
  if (updateError) console.error("vote update failed", updateError.code);
  if (!updateError && (updated ?? []).length === 0) {
    const { error } = await supabase.from("event_date_votes").insert({
      option_id: parsed.data.optionId,
      event_id: parsed.data.eventId,
      group_id: parsed.data.groupId,
      user_id: user.id,
      response: parsed.data.response,
    });
    if (error) console.error("vote insert failed", error.code);
  }
  revalidatePath(eventPath(parsed.data.groupId, parsed.data.eventId));
}

export async function addDateOptionAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = dateOptionSchema.safeParse(
    formFields(formData, ["groupId", "eventId", "startDate", "endDate"]),
  );
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await requireGroup(parsed.data.groupId);

  const supabase = await createClient();
  const { error } = await supabase.from("event_date_options").insert({
    event_id: parsed.data.eventId,
    group_id: parsed.data.groupId,
    start_date: parsed.data.startDate,
    end_date: parsed.data.endDate,
  });
  if (error) {
    return {
      error:
        error.code === "23505"
          ? "Diesen Terminvorschlag gibt es schon."
          : "Der Terminvorschlag konnte nicht gespeichert werden.",
    };
  }
  revalidatePath(eventPath(parsed.data.groupId, parsed.data.eventId));
  return undefined;
}

export async function deleteDateOptionAction(formData: FormData): Promise<void> {
  const parsed = idRefSchema.safeParse(formFields(formData, ["groupId", "eventId", "id"]));
  if (!parsed.success) return;
  await requireGroup(parsed.data.groupId);

  const supabase = await createClient();
  await supabase.from("event_date_options").delete().eq("id", parsed.data.id).eq("event_id", parsed.data.eventId);
  revalidatePath(eventPath(parsed.data.groupId, parsed.data.eventId));
}

export async function confirmDateAction(formData: FormData): Promise<void> {
  const parsed = idRefSchema.safeParse(formFields(formData, ["groupId", "eventId", "id"]));
  if (!parsed.success) return;
  await requireGroup(parsed.data.groupId);

  const supabase = await createClient();
  await supabase.rpc("confirm_event_date", { p_option_id: parsed.data.id });
  revalidatePath(eventPath(parsed.data.groupId, parsed.data.eventId));
}

export async function addProgramItemAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = programItemSchema.safeParse(
    formFields(formData, ["groupId", "eventId", "day", "title", "description", "isAlternative"]),
  );
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await requireGroup(parsed.data.groupId);

  const supabase = await createClient();
  // Append at the end of the day.
  const { data: last } = await supabase
    .from("event_program_items")
    .select("position")
    .eq("event_id", parsed.data.eventId)
    .eq("day", parsed.data.day)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await supabase.from("event_program_items").insert({
    event_id: parsed.data.eventId,
    group_id: parsed.data.groupId,
    day: parsed.data.day,
    position: (last?.position ?? -1) + 1,
    title: parsed.data.title,
    description: parsed.data.description,
    is_alternative: parsed.data.isAlternative,
  });
  if (error) return { error: "Der Programmpunkt konnte nicht gespeichert werden." };

  revalidatePath(eventPath(parsed.data.groupId, parsed.data.eventId));
  return undefined;
}

export async function deleteProgramItemAction(formData: FormData): Promise<void> {
  const parsed = idRefSchema.safeParse(formFields(formData, ["groupId", "eventId", "id"]));
  if (!parsed.success) return;
  await requireGroup(parsed.data.groupId);

  const supabase = await createClient();
  await supabase.from("event_program_items").delete().eq("id", parsed.data.id).eq("event_id", parsed.data.eventId);
  revalidatePath(eventPath(parsed.data.groupId, parsed.data.eventId));
}

export async function addCommentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = commentSchema.safeParse(formFields(formData, ["groupId", "eventId", "body"]));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { user } = await requireGroup(parsed.data.groupId);

  const supabase = await createClient();
  const { error } = await supabase.from("event_comments").insert({
    event_id: parsed.data.eventId,
    group_id: parsed.data.groupId,
    user_id: user.id,
    body: parsed.data.body,
  });
  if (error) return { error: "Der Kommentar konnte nicht gespeichert werden." };

  revalidatePath(eventPath(parsed.data.groupId, parsed.data.eventId));
  return undefined;
}

export async function deleteCommentAction(formData: FormData): Promise<void> {
  const parsed = idRefSchema.safeParse(formFields(formData, ["groupId", "eventId", "id"]));
  if (!parsed.success) return;
  await requireGroup(parsed.data.groupId);

  const supabase = await createClient();
  await supabase.from("event_comments").delete().eq("id", parsed.data.id).eq("event_id", parsed.data.eventId);
  revalidatePath(eventPath(parsed.data.groupId, parsed.data.eventId));
}
