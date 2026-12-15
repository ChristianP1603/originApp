import { describe, expect, it } from "vitest";
import { buildCalendar, escapeText, foldLine, localToUtcIcs, nextDay, toIcsTimestamp } from "./ics";

const event = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Skitrip, Flachau",
  description: "Zeile 1\nZeile 2; mit Semikolon",
  locationText: "Mountain Residence",
  locationUrl: "https://www.booking.com/Share-RSvFT0",
  startDate: "2026-12-17",
  endDate: "2026-12-20",
  updatedAt: "2026-12-15T16:45:00.000Z",
  groupName: "Originals",
};

describe("escapeText", () => {
  it("escapes backslash, semicolon, comma and newlines", () => {
    expect(escapeText("a\\b;c,d\ne\r\nf")).toBe("a\\\\b\\;c\\,d\\ne\\nf");
  });
});

describe("nextDay", () => {
  it("rolls over month and year boundaries", () => {
    expect(nextDay("2026-12-31")).toBe("2027-01-01");
    expect(nextDay("2026-02-28")).toBe("2026-03-01");
    expect(nextDay("2028-02-28")).toBe("2028-02-29");
  });
});

describe("toIcsTimestamp", () => {
  it("formats UTC without separators", () => {
    expect(toIcsTimestamp("2026-12-15T16:45:00.000Z")).toBe("20261215T164500Z");
  });
});

describe("foldLine", () => {
  it("leaves short lines alone", () => {
    expect(foldLine("SUMMARY:kurz")).toBe("SUMMARY:kurz");
  });
  it("folds long lines to at most 75 octets", () => {
    const folded = foldLine("DESCRIPTION:" + "a".repeat(200));
    const parts = folded.split("\r\n");
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(new TextEncoder().encode(p).length).toBeLessThanOrEqual(75);
    expect(parts.slice(1).every((p) => p.startsWith(" "))).toBe(true);
    expect(parts.map((p, i) => (i ? p.slice(1) : p)).join("")).toBe("DESCRIPTION:" + "a".repeat(200));
  });
  it("never splits a multi-byte character", () => {
    const folded = foldLine("SUMMARY:" + "ä".repeat(100));
    const unfolded = folded.split("\r\n").map((p, i) => (i ? p.slice(1) : p)).join("");
    expect(unfolded).toBe("SUMMARY:" + "ä".repeat(100));
  });
});

describe("buildCalendar", () => {
  const ics = buildCalendar([event], "2026-12-15T17:00:00.000Z");

  it("is a well-formed calendar with CRLF line ends", () => {
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
  });
  it("writes all-day events with an exclusive end date", () => {
    expect(ics).toContain("DTSTART;VALUE=DATE:20261217");
    expect(ics).toContain("DTEND;VALUE=DATE:20261221");
  });
  it("uses a stable UID and escapes text", () => {
    expect(ics).toContain("UID:11111111-1111-4111-8111-111111111111@originals");
    expect(ics).toContain("SUMMARY:Skitrip\\, Flachau");
    expect(ics).toContain("LAST-MODIFIED:20261215T164500Z");
  });
  it("puts the booking link into the description and URL", () => {
    expect(ics).toContain("URL:https://www.booking.com/Share-RSvFT0");
  });
  it("is valid with no events", () => {
    const empty = buildCalendar([], "2026-12-15T17:00:00.000Z");
    expect(empty).not.toContain("BEGIN:VEVENT");
    expect(empty).toContain("END:VCALENDAR");
  });
});

describe("timed events", () => {
  it("converts Vienna winter time (UTC+1) and summer time (UTC+2) to UTC", () => {
    expect(localToUtcIcs("2026-12-23", "18:00")).toBe("20261223T170000Z");
    expect(localToUtcIcs("2026-07-01", "18:00")).toBe("20260701T160000Z");
  });
  it("handles midnight and the day before in UTC", () => {
    expect(localToUtcIcs("2026-12-31", "00:30")).toBe("20261230T233000Z");
  });
  it("handles the day of the clock change", () => {
    // 2026-03-29: clocks go from 02:00 to 03:00; 12:00 is already summer time.
    expect(localToUtcIcs("2026-03-29", "12:00")).toBe("20260329T100000Z");
    expect(localToUtcIcs("2026-03-28", "12:00")).toBe("20260328T110000Z");
  });
  it("writes DTSTART/DTEND in UTC for events with times", () => {
    const ics = buildCalendar(
      [{ ...event, startDate: "2026-12-23", endDate: "2026-12-23", startTime: "18:00", endTime: "22:30" }],
      "2026-12-15T17:00:00.000Z",
    );
    expect(ics).toContain("DTSTART:20261223T170000Z");
    expect(ics).toContain("DTEND:20261223T213000Z");
    expect(ics).not.toContain("VALUE=DATE");
  });
  it("omits DTEND when only a start time is set", () => {
    const ics = buildCalendar(
      [{ ...event, startDate: "2026-12-23", endDate: "2026-12-23", startTime: "18:00", endTime: null }],
      "2026-12-15T17:00:00.000Z",
    );
    expect(ics).toContain("DTSTART:20261223T170000Z");
    expect(ics).not.toContain("DTEND");
  });
});
