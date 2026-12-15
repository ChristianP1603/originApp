import { describe, expect, it } from "vitest";
import {
  commentSchema,
  dateOptionSchema,
  eventFormSchema,
  programItemSchema,
} from "./events";

const groupId = "6b1d1f8e-3b0a-4a62-9f3e-1c2d3e4f5a6b";
const eventId = "7c2e2f9f-4c1b-4b73-8a4f-2d3e4f5a6b7c";

const base = {
  groupId,
  title: " Skitrip ",
  description: "Zeile 1\r\nZeile 2 ",
  locationText: "",
  locationUrl: "",
  dateMode: "fixed" as const,
  startDate: "2026-12-17",
  endDate: "2026-12-20",
  startTime: "",
  endTime: "",
};

describe("eventFormSchema", () => {
  it("normalises a fixed event", () => {
    const r = eventFormSchema.parse(base);
    expect(r).toMatchObject({
      title: "Skitrip",
      description: "Zeile 1\nZeile 2",
      locationText: null,
      locationUrl: null,
      startDate: "2026-12-17",
      endDate: "2026-12-20",
      status: "confirmed",
    });
  });

  it("defaults the end date to the start date", () => {
    const r = eventFormSchema.parse({ ...base, endDate: "" });
    expect(r.endDate).toBe("2026-12-17");
  });

  it("creates a planning event without dates for a poll", () => {
    const r = eventFormSchema.parse({ ...base, dateMode: "poll", startDate: "", endDate: "" });
    expect(r).toMatchObject({ status: "planning", startDate: null, endDate: null });
  });

  it("rejects bad dates and reversed ranges", () => {
    expect(eventFormSchema.safeParse({ ...base, startDate: "" }).success).toBe(false);
    expect(eventFormSchema.safeParse({ ...base, startDate: "2026-02-30" }).success).toBe(false);
    expect(
      eventFormSchema.safeParse({ ...base, startDate: "2026-12-20", endDate: "2026-12-17" }).success,
    ).toBe(false);
  });

  it.each(["javascript:alert(1)", "data:text/html,x", "ftp://x.de", "booking.com/x", "//evil.example"])(
    "rejects the link %j",
    (locationUrl) => {
      expect(eventFormSchema.safeParse({ ...base, locationUrl }).success).toBe(false);
    },
  );

  it("accepts https links", () => {
    expect(
      eventFormSchema.safeParse({ ...base, locationUrl: "https://www.booking.com/Share-RSvFT0" }).success,
    ).toBe(true);
  });

  it("rejects empty titles and too long descriptions", () => {
    expect(eventFormSchema.safeParse({ ...base, title: "   " }).success).toBe(false);
    expect(eventFormSchema.safeParse({ ...base, description: "x".repeat(5001) }).success).toBe(false);
  });
});

describe("dateOptionSchema", () => {
  it("defaults the end date", () => {
    const r = dateOptionSchema.parse({ groupId, eventId, startDate: "2026-12-23", endDate: "" });
    expect(r.endDate).toBe("2026-12-23");
  });

  it("rejects reversed ranges", () => {
    expect(
      dateOptionSchema.safeParse({ groupId, eventId, startDate: "2026-12-24", endDate: "2026-12-23" }).success,
    ).toBe(false);
  });
});

describe("programItemSchema", () => {
  it("parses the alternative checkbox", () => {
    const input = { groupId, eventId, day: "2026-12-19", title: "Spa", description: "" };
    expect(programItemSchema.parse({ ...input, isAlternative: "on" }).isAlternative).toBe(true);
    expect(programItemSchema.parse(input).isAlternative).toBe(false);
  });

  it("requires a valid day and a title", () => {
    expect(programItemSchema.safeParse({ groupId, eventId, day: "x", title: "A", description: "" }).success).toBe(false);
    expect(programItemSchema.safeParse({ groupId, eventId, day: "2026-12-19", title: " ", description: "" }).success).toBe(false);
  });
});

describe("commentSchema", () => {
  it("trims and limits the text", () => {
    expect(commentSchema.parse({ groupId, eventId, body: " Hi " }).body).toBe("Hi");
    expect(commentSchema.safeParse({ groupId, eventId, body: "  " }).success).toBe(false);
    expect(commentSchema.safeParse({ groupId, eventId, body: "x".repeat(2001) }).success).toBe(false);
  });
});

describe("event times", () => {
  it("keeps an event all-day without times", () => {
    const r = eventFormSchema.parse(base);
    expect(r).toMatchObject({ startTime: null, endTime: null });
  });
  it("accepts start and end time on one day", () => {
    const r = eventFormSchema.parse({ ...base, endDate: "", startTime: "18:00", endTime: "22:30" });
    expect(r).toMatchObject({ startTime: "18:00", endTime: "22:30" });
  });
  it("accepts a start time only", () => {
    const r = eventFormSchema.parse({ ...base, startTime: "18:00" });
    expect(r).toMatchObject({ startTime: "18:00", endTime: null });
  });
  it("rejects an end time without a start time", () => {
    expect(eventFormSchema.safeParse({ ...base, endTime: "22:00" }).success).toBe(false);
  });
  it("rejects an end time that is not after the start on the same day", () => {
    const same = { ...base, endDate: "2026-12-17", startTime: "18:00" };
    expect(eventFormSchema.safeParse({ ...same, endTime: "18:00" }).success).toBe(false);
    expect(eventFormSchema.safeParse({ ...same, endTime: "17:00" }).success).toBe(false);
  });
  it("allows an earlier end time on a later day", () => {
    const r = eventFormSchema.safeParse({ ...base, startTime: "18:00", endTime: "10:00" });
    expect(r.success).toBe(true);
  });
  it("rejects malformed times", () => {
    expect(eventFormSchema.safeParse({ ...base, startTime: "25:00" }).success).toBe(false);
    expect(eventFormSchema.safeParse({ ...base, startTime: "abc" }).success).toBe(false);
  });
  it("drops times for events with a date poll", () => {
    const r = eventFormSchema.parse({ ...base, dateMode: "poll", startTime: "18:00" });
    expect(r).toMatchObject({ startTime: null, endTime: null });
  });
});
