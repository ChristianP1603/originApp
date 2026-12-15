import { describe, expect, it } from "vitest";
import {
  formatDateRange,
  formatDay,
  formatWhen,
  normalizeTime,
  groupProgramByDay,
  isValidDateRange,
  parseIsoDate,
  partitionEvents,
  rankPollOptions,
  summarizeRsvps,
  type ProgramItem,
} from "./events";

describe("parseIsoDate / isValidDateRange", () => {
  it("parses valid dates and rejects invalid ones", () => {
    expect(parseIsoDate("2026-12-17")).toEqual({ y: 2026, m: 12, d: 17 });
    expect(parseIsoDate("2026-02-30")).toBeNull();
    expect(parseIsoDate("2026-13-01")).toBeNull();
    expect(parseIsoDate("17.12.2026")).toBeNull();
    expect(parseIsoDate("")).toBeNull();
  });

  it("accepts leap days only in leap years", () => {
    expect(parseIsoDate("2028-02-29")).not.toBeNull();
    expect(parseIsoDate("2027-02-29")).toBeNull();
  });

  it("requires end >= start", () => {
    expect(isValidDateRange("2026-12-17", "2026-12-20")).toBe(true);
    expect(isValidDateRange("2026-12-17", "2026-12-17")).toBe(true);
    expect(isValidDateRange("2026-12-20", "2026-12-17")).toBe(false);
    expect(isValidDateRange("2026-12-17", "foo")).toBe(false);
  });
});

describe("formatDateRange", () => {
  it.each([
    ["2026-12-23", "2026-12-23", "23. Dezember 2026"],
    ["2026-12-17", "2026-12-20", "17.–20. Dezember 2026"],
    ["2026-12-30", "2027-01-02", "30. Dez. 2026 – 2. Jan. 2027"],
    ["2026-11-29", "2026-12-02", "29. Nov. – 2. Dez. 2026"],
  ])("%s to %s", (start, end, expected) => {
    expect(formatDateRange(start, end)).toBe(expected);
  });

  it("returns an empty string for invalid input", () => {
    expect(formatDateRange("x", "2026-12-20")).toBe("");
  });
});

describe("formatDay", () => {
  it("includes the weekday", () => {
    expect(formatDay("2026-12-17")).toBe("Do, 17. Dezember");
    expect(formatDay("2026-12-20")).toBe("So, 20. Dezember");
  });
});

describe("summarizeRsvps", () => {
  it("groups answers and counts them", () => {
    const s = summarizeRsvps([
      { userId: "a", response: "yes" },
      { userId: "b", response: "no" },
      { userId: "c", response: "yes" },
      { userId: "d", response: "maybe" },
    ]);
    expect(s.yes).toEqual(["a", "c"]);
    expect(s.counts).toEqual({ yes: 2, maybe: 1, no: 1 });
  });

  it("handles no answers", () => {
    expect(summarizeRsvps([]).counts).toEqual({ yes: 0, maybe: 0, no: 0 });
  });
});

describe("rankPollOptions", () => {
  const v = (userId: string, response: "yes" | "maybe" | "no") => ({ userId, response });

  it("puts the option with most yes first and marks it as leading", () => {
    const ranked = rankPollOptions([
      { id: "o1", startDate: "2026-12-22", endDate: "2026-12-22", votes: [v("a", "yes")] },
      { id: "o2", startDate: "2026-12-23", endDate: "2026-12-23", votes: [v("a", "yes"), v("b", "yes")] },
    ]);
    expect(ranked.map((r) => r.id)).toEqual(["o2", "o1"]);
    expect(ranked.map((r) => r.leading)).toEqual([true, false]);
  });

  it("uses maybe as tie breaker, then the earliest date", () => {
    const ranked = rankPollOptions([
      { id: "late", startDate: "2026-12-24", endDate: "2026-12-24", votes: [v("a", "yes")] },
      { id: "early", startDate: "2026-12-23", endDate: "2026-12-23", votes: [v("a", "yes")] },
      { id: "maybe", startDate: "2026-12-25", endDate: "2026-12-25", votes: [v("a", "yes"), v("b", "maybe")] },
    ]);
    expect(ranked.map((r) => r.id)).toEqual(["maybe", "early", "late"]);
    expect(ranked.map((r) => r.leading)).toEqual([true, false, false]);
  });

  it("marks equal leaders all as leading", () => {
    const ranked = rankPollOptions([
      { id: "a", startDate: "2026-12-23", endDate: "2026-12-23", votes: [v("x", "yes")] },
      { id: "b", startDate: "2026-12-24", endDate: "2026-12-24", votes: [v("y", "yes")] },
    ]);
    expect(ranked.every((r) => r.leading)).toBe(true);
  });

  it("never marks options without positive votes as leading", () => {
    const ranked = rankPollOptions([
      { id: "a", startDate: "2026-12-23", endDate: "2026-12-23", votes: [v("x", "no")] },
      { id: "b", startDate: "2026-12-24", endDate: "2026-12-24", votes: [] },
    ]);
    expect(ranked.some((r) => r.leading)).toBe(false);
    expect(ranked[0]).toMatchObject({ no: 1 });
  });

  it("handles an empty list", () => {
    expect(rankPollOptions([])).toEqual([]);
  });
});

describe("groupProgramByDay", () => {
  const item = (id: string, day: string, position: number, isAlternative = false): ProgramItem => ({
    id, day, position, title: id, description: "", isAlternative,
  });

  it("sorts days, positions and puts alternatives last", () => {
    const days = groupProgramByDay([
      item("sa-alt", "2026-12-19", 0, true),
      item("fr", "2026-12-18", 0),
      item("sa-2", "2026-12-19", 2),
      item("sa-1", "2026-12-19", 1),
      item("do", "2026-12-17", 0),
    ]);
    expect(days.map((d) => d.day)).toEqual(["2026-12-17", "2026-12-18", "2026-12-19"]);
    expect(days[2].items.map((i) => i.id)).toEqual(["sa-1", "sa-2", "sa-alt"]);
  });

  it("returns an empty list without items", () => {
    expect(groupProgramByDay([])).toEqual([]);
  });
});

describe("partitionEvents", () => {
  const ev = (id: string, startDate: string | null, endDate: string | null, status: "planning" | "confirmed" = "confirmed") => ({
    id, status, startDate, endDate,
  });

  it("splits past and upcoming and sorts them", () => {
    const { upcoming, past } = partitionEvents(
      [
        ev("silvester", "2026-12-31", "2026-12-31"),
        ev("ski", "2026-12-17", "2026-12-20"),
        ev("alt", "2026-12-01", "2026-12-02"),
        ev("offen", null, null, "planning"),
        ev("feier", "2026-12-23", "2026-12-23"),
      ],
      "2026-12-15",
    );
    expect(upcoming.map((e) => e.id)).toEqual(["offen", "ski", "feier", "silvester"]);
    expect(past.map((e) => e.id)).toEqual(["alt"]);
  });

  it("keeps a running multi-day event upcoming", () => {
    const { upcoming, past } = partitionEvents([ev("ski", "2026-12-17", "2026-12-20")], "2026-12-19");
    expect(upcoming).toHaveLength(1);
    expect(past).toHaveLength(0);
  });

  it("treats an event that ended yesterday as past", () => {
    const { past } = partitionEvents([ev("x", "2026-12-17", "2026-12-18")], "2026-12-19");
    expect(past).toHaveLength(1);
  });
});

describe("normalizeTime", () => {
  it("accepts HH:MM and HH:MM:SS", () => {
    expect(normalizeTime("19:30")).toBe("19:30");
    expect(normalizeTime("07:05:00")).toBe("07:05");
    expect(normalizeTime("00:00")).toBe("00:00");
  });
  it("rejects everything else", () => {
    for (const v of ["24:00", "12:60", "7:30", "abc", "", null, undefined]) {
      expect(normalizeTime(v)).toBeNull();
    }
  });
});

describe("formatWhen", () => {
  it("stays all-day without a start time", () => {
    expect(formatWhen("2026-12-23", "2026-12-23", null, null)).toBe("23. Dezember 2026");
    expect(formatWhen("2026-12-23", "2026-12-23", null, "20:00")).toBe("23. Dezember 2026");
  });
  it("shows a start time only", () => {
    expect(formatWhen("2026-12-23", "2026-12-23", "18:00:00", null)).toBe("23. Dezember 2026, ab 18:00 Uhr");
  });
  it("shows start and end on one day", () => {
    expect(formatWhen("2026-12-23", "2026-12-23", "18:00", "22:30")).toBe("23. Dezember 2026, 18:00 bis 22:30 Uhr");
  });
  it("handles multi-day events", () => {
    expect(formatWhen("2026-12-17", "2026-12-20", "07:00", "18:00")).toBe("17.–20. Dezember 2026, ab 07:00 Uhr bis 18:00 Uhr");
  });
});
