import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { normalizeTime } from "@/lib/domain/events";
import type { PollOption, ProgramItem, Response } from "@/lib/domain/events";

export type EventSummary = {
  id: string;
  title: string;
  status: "planning" | "confirmed";
  startDate: string | null;
  endDate: string | null;
  startTime: string | null;
  endTime: string | null;
  locationText: string | null;
  coverImage: string | null;
  coverPhotoId: string | null;
  yesCount: number;
};

export async function listEvents(groupId: string): Promise<EventSummary[]> {
  const supabase = await createClient();
  const [{ data: events }, { data: rsvps }] = await Promise.all([
    supabase
      .from("events")
      .select("id, title, status, start_date, end_date, start_time, end_time, location_text, cover_image, cover_photo_id")
      .eq("group_id", groupId),
    supabase.from("event_rsvps").select("event_id, response").eq("group_id", groupId),
  ]);

  const yes = new Map<string, number>();
  for (const r of rsvps ?? []) {
    if (r.response === "yes") yes.set(r.event_id, (yes.get(r.event_id) ?? 0) + 1);
  }

  return (events ?? []).map((e) => ({
    id: e.id,
    title: e.title,
    status: e.status,
    startDate: e.start_date,
    endDate: e.end_date,
    startTime: normalizeTime(e.start_time),
    endTime: normalizeTime(e.end_time),
    locationText: e.location_text,
    coverImage: e.cover_image,
    coverPhotoId: e.cover_photo_id,
    yesCount: yes.get(e.id) ?? 0,
  }));
}

export type EventDetail = {
  id: string;
  groupId: string;
  title: string;
  description: string;
  locationText: string | null;
  locationUrl: string | null;
  coverImage: string | null;
  coverPhotoId: string | null;
  status: "planning" | "confirmed";
  startDate: string | null;
  endDate: string | null;
  startTime: string | null;
  endTime: string | null;
  createdBy: string;
  members: { id: string; name: string }[];
  rsvps: { userId: string; response: Response }[];
  program: ProgramItem[];
  pollOptions: PollOption[];
  comments: { id: string; userId: string; body: string; createdAt: string }[];
};

export const loadEvent = cache(
  async (groupId: string, eventId: string): Promise<EventDetail | null> => {
    const supabase = await createClient();

    const { data: event } = await supabase
      .from("events")
      .select(
        "id, group_id, title, description, location_text, location_url, cover_image, cover_photo_id, status, start_date, end_date, start_time, end_time, created_by",
      )
      .eq("id", eventId)
      .eq("group_id", groupId)
      .maybeSingle();
    if (!event) return null;

    const [members, rsvps, program, options, votes, comments] = await Promise.all([
      supabase
        .from("group_members")
        .select("user_id, profiles!inner(display_name)")
        .eq("group_id", groupId),
      supabase.from("event_rsvps").select("user_id, response").eq("event_id", eventId),
      supabase
        .from("event_program_items")
        .select("id, day, position, title, description, is_alternative")
        .eq("event_id", eventId),
      supabase
        .from("event_date_options")
        .select("id, start_date, end_date")
        .eq("event_id", eventId),
      supabase
        .from("event_date_votes")
        .select("option_id, user_id, response")
        .eq("event_id", eventId),
      supabase
        .from("event_comments")
        .select("id, user_id, body, created_at")
        .eq("event_id", eventId)
        .order("created_at", { ascending: true }),
    ]);

    return {
      id: event.id,
      groupId: event.group_id,
      title: event.title,
      description: event.description,
      locationText: event.location_text,
      locationUrl: event.location_url,
      coverImage: event.cover_image,
      coverPhotoId: event.cover_photo_id,
      status: event.status,
      startDate: event.start_date,
      endDate: event.end_date,
      startTime: normalizeTime(event.start_time),
      endTime: normalizeTime(event.end_time),
      createdBy: event.created_by,
      members: (members.data ?? []).map((m) => ({
        id: m.user_id,
        name: m.profiles.display_name,
      })),
      rsvps: (rsvps.data ?? []).map((r) => ({ userId: r.user_id, response: r.response })),
      program: (program.data ?? []).map((p) => ({
        id: p.id,
        day: p.day,
        position: p.position,
        title: p.title,
        description: p.description,
        isAlternative: p.is_alternative,
      })),
      pollOptions: (options.data ?? []).map((o) => ({
        id: o.id,
        startDate: o.start_date,
        endDate: o.end_date,
        votes: (votes.data ?? [])
          .filter((v) => v.option_id === o.id)
          .map((v) => ({ userId: v.user_id, response: v.response })),
      })),
      comments: (comments.data ?? []).map((c) => ({
        id: c.id,
        userId: c.user_id,
        body: c.body,
        createdAt: c.created_at,
      })),
    };
  },
);
