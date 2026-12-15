/**
 * Builds an iCalendar (RFC 5545) feed of all-day events. Pure functions only,
 * so every edge case (escaping, line folding, date arithmetic) is testable.
 */

export type IcsEvent = {
  id: string;
  title: string;
  description: string;
  locationText: string | null;
  locationUrl: string | null;
  /** First day, "YYYY-MM-DD". */
  startDate: string;
  /** Last day (inclusive), "YYYY-MM-DD". */
  endDate: string;
  /** Local time (Europe/Vienna) "HH:MM" on the first day; null = all-day. */
  startTime?: string | null;
  /** Local time "HH:MM" on the last day. */
  endTime?: string | null;
  updatedAt: string;
  groupName: string;
};

/** Escapes TEXT values: backslash, semicolon, comma and line breaks. */
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

/**
 * Folds a content line to at most 75 octets per line (continuation lines
 * start with one space). Never splits inside a multi-byte character.
 */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;

  const parts: string[] = [];
  let current = "";
  let currentBytes = 0;
  let limit = 75;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (currentBytes + bytes > limit) {
      parts.push(current);
      current = "";
      currentBytes = 0;
      limit = 74; // the leading space of a continuation line counts too
    }
    current += char;
    currentBytes += bytes;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** "2026-12-17" -> "20261217". */
export function toIcsDate(date: string): string {
  return date.replaceAll("-", "");
}

/** The day after a "YYYY-MM-DD" date: DTEND of an all-day event is exclusive. */
export function nextDay(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  return next.toISOString().slice(0, 10);
}

/** ISO timestamp -> "20261215T164500Z". */
export function toIcsTimestamp(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

const TIME_ZONE = "Europe/Vienna";

function dateLines(event: IcsEvent): string[] {
  if (!event.startTime) {
    // All-day: DTEND is exclusive, so it is the day after the last day.
    return [
      `DTSTART;VALUE=DATE:${toIcsDate(event.startDate)}`,
      `DTEND;VALUE=DATE:${toIcsDate(nextDay(event.endDate))}`,
    ];
  }
  const lines = [`DTSTART:${localToUtcIcs(event.startDate, event.startTime)}`];
  if (event.endTime) lines.push(`DTEND:${localToUtcIcs(event.endDate, event.endTime)}`);
  return lines;
}

/**
 * Local wall-clock time in Europe/Vienna -> UTC "YYYYMMDDTHHMMSSZ".
 * Uses Intl for the zone rules, so daylight saving time is handled.
 */
export function localToUtcIcs(date: string, time: string): string {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const wanted = Date.UTC(y, mo - 1, d, h, mi);

  const offsetAt = (utcMs: number): number => {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: TIME_ZONE,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
    }).formatToParts(new Date(utcMs));
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
    return asUtc - utcMs;
  };

  // Two passes settle the offset around a DST change.
  let utc = wanted - offsetAt(wanted);
  utc = wanted - offsetAt(utc);
  return new Date(utc).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function eventLines(event: IcsEvent, now: string): string[] {
  const description = [event.description.trim(), event.locationUrl ?? ""]
    .filter(Boolean)
    .join("\n\n");
  const lines = [
    "BEGIN:VEVENT",
    `UID:${event.id}@originals`,
    `DTSTAMP:${toIcsTimestamp(now)}`,
    `LAST-MODIFIED:${toIcsTimestamp(event.updatedAt)}`,
    ...dateLines(event),
    `SUMMARY:${escapeText(event.title)}`,
    `CATEGORIES:${escapeText(event.groupName)}`,
  ];
  if (description) lines.push(`DESCRIPTION:${escapeText(description)}`);
  if (event.locationText) lines.push(`LOCATION:${escapeText(event.locationText)}`);
  // URL is not an escaped TEXT value: strip anything that could end the line.
  if (event.locationUrl) lines.push(`URL:${event.locationUrl.replace(/[\u0000-\u001f\u007f\s]/g, "")}`);
  lines.push("END:VEVENT");
  return lines;
}

export function buildCalendar(events: IcsEvent[], now: string, calendarName = "Originals"): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Originals//Events//DE",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(calendarName)}`,
    "X-WR-TIMEZONE:Europe/Vienna",
    // Hint for clients that honour it: check for changes every hour.
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
    ...events.flatMap((e) => eventLines(e, now)),
    "END:VCALENDAR",
  ];
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
