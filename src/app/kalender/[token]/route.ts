import { createClient } from "@/lib/supabase/server";
import { buildCalendar } from "@/lib/domain/ics";
import { normalizeTime } from "@/lib/domain/events";

// Calendar apps poll this URL without a session; the long random token in the
// path is the credential. The database function returns only that person's
// events and an empty list for unknown tokens.
const TOKEN_RE = /^[0-9a-f]{48}$/;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token: raw } = await params;
  const token = raw.replace(/\.ics$/, "");
  if (!TOKEN_RE.test(token)) return new Response("Not found", { status: 404 });

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("calendar_feed_events", { p_token: token });
  if (error) return new Response("Error", { status: 500 });

  const body = buildCalendar(
    (data ?? []).map((e) => ({
      id: e.id,
      title: e.title,
      description: e.description,
      locationText: e.location_text,
      locationUrl: e.location_url,
      startDate: e.start_date,
      endDate: e.end_date,
      startTime: normalizeTime(e.start_time),
      endTime: normalizeTime(e.end_time),
      updatedAt: e.updated_at,
      groupName: e.group_name,
    })),
    new Date().toISOString(),
  );

  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="originals.ics"',
      "Cache-Control": "private, max-age=300",
      "X-Robots-Tag": "noindex",
    },
  });
}
