import { describe, expect, it } from "vitest";
import { buildCalendar, escapeText, foldLine, localToUtcIcs, nextDay } from "./ics";
import { splitLinks } from "./linkify";
import { computeStandings, evaluateGame, validateRound } from "./flip7";
import { formatDateRange, formatWhen, parseIsoDate, partitionEvents, rankPollOptions } from "./events";
import { parseOptionLines, tallyPoll } from "./polls";
import { scaledSize } from "./photos";
import { computeFlip7Stats } from "./stats";

describe("ics: escaping and folding with unusual text", () => {
  it("escapes semicolons so that clients do not split the value", () => {
    expect(escapeText("Pizza; Pasta")).toBe("Pizza\\; Pasta");
  });

  it("keeps emoji and umlauts intact and never folds inside a character", () => {
    const line = "SUMMARY:" + "Grüße 🎉".repeat(40);
    const folded = foldLine(line);
    const encoder = new TextEncoder();
    for (const part of folded.split("\r\n")) expect(encoder.encode(part).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, "")).toBe(line);
  });

  it("turns a title with a line break into one logical line", () => {
    const ics = buildCalendar(
      [{
        id: "e1", title: "Zeile 1\r\nZeile 2", description: "", locationText: null,
        locationUrl: "https://a.de/x\r\nEND:VEVENT", startDate: "2026-12-17", endDate: "2026-12-17",
        updatedAt: "2026-12-15T10:00:00Z", groupName: "A;B,C",
      }],
      "2026-12-15T10:00:00Z",
    );
    expect(ics).toContain("SUMMARY:Zeile 1\\nZeile 2");
    expect(ics).toContain("CATEGORIES:A\\;B\\,C");
    // An injected END:VEVENT inside the URL must not become its own line.
    expect(ics.split("\r\n").filter((l) => l === "END:VEVENT")).toHaveLength(1);
  });

  it("builds a valid empty calendar", () => {
    const ics = buildCalendar([], "2026-12-15T10:00:00Z");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).not.toContain("BEGIN:VEVENT");
  });
});

describe("ics: dates, time zones and daylight saving time", () => {
  it("uses winter time (UTC+1) and summer time (UTC+2)", () => {
    expect(localToUtcIcs("2026-12-17", "19:00")).toBe("20261217T180000Z");
    expect(localToUtcIcs("2026-07-17", "19:00")).toBe("20260717T170000Z");
  });

  it("handles the hour around the switch to summer time (2027-03-28)", () => {
    expect(localToUtcIcs("2027-03-28", "01:59")).toBe("20270328T005900Z");
    expect(localToUtcIcs("2027-03-28", "03:00")).toBe("20270328T010000Z");
  });

  it("handles the switch back to winter time (2026-10-25)", () => {
    expect(localToUtcIcs("2026-10-25", "01:59")).toBe("20261024T235900Z");
    expect(localToUtcIcs("2026-10-25", "03:00")).toBe("20261025T020000Z");
  });

  it("an event over midnight keeps its end on the next day", () => {
    const ics = buildCalendar(
      [{
        id: "e2", title: "Party", description: "", locationText: null, locationUrl: null,
        startDate: "2026-12-31", endDate: "2027-01-01", startTime: "22:00", endTime: "02:00",
        updatedAt: "2026-12-15T10:00:00Z", groupName: "A",
      }],
      "2026-12-15T10:00:00Z",
    );
    expect(ics).toContain("DTSTART:20261231T210000Z");
    expect(ics).toContain("DTEND:20270101T010000Z");
  });

  it("all-day events end on the day after the last day (exclusive end)", () => {
    expect(nextDay("2026-12-31")).toBe("2027-01-01");
    expect(nextDay("2100-02-28")).toBe("2100-03-01"); // 2100 is not a leap year
    expect(nextDay("2000-02-28")).toBe("2000-02-29");
  });
});

describe("linkify: punctuation and brackets", () => {
  const hrefs = (t: string) => splitLinks(t).filter((s) => s.type === "link").map((s) => s.value);

  it("keeps balanced brackets inside the link", () => {
    expect(hrefs("https://de.wikipedia.org/wiki/Flip_(Spiel)")).toEqual(["https://de.wikipedia.org/wiki/Flip_(Spiel)"]);
    expect(hrefs("Siehe (https://a.de/x_(y)).")).toEqual(["https://a.de/x_(y)"]);
  });

  it("removes sentence punctuation and a closing bracket without opening one", () => {
    expect(hrefs("(siehe https://a.de/x)")).toEqual(["https://a.de/x"]);
    expect(hrefs("Link: https://a.de/x?!.")).toEqual(["https://a.de/x"]);
  });

  it("ignores other schemes and bare text", () => {
    expect(hrefs("javascript:alert(1) ftp://a.de data:text/html,x")).toEqual([]);
    expect(hrefs("https://")).toEqual([]);
  });

  it("returns the original text when joined back together", () => {
    const text = "a https://x.de/a_(b). b\nhttp://y.de, 😀";
    expect(splitLinks(text).map((s) => s.value).join("")).toBe(text);
  });
});

describe("flip7: unusual games", () => {
  const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

  it("handles twelve players with all totals equal", () => {
    const players = ids(12);
    const rounds = [{ scores: Object.fromEntries(players.map((p) => [p, 200])) }];
    const result = evaluateGame(players, rounds);
    expect(result.status).toBe("finished");
    if (result.status === "finished") expect(result.winnerIds).toEqual(players);
  });

  it("uses competition ranking (1, 1, 3) for ties", () => {
    const s = computeStandings(["a", "b", "c"], [{ scores: { a: 50, b: 50, c: 10 } }]);
    expect(s.map((x) => x.rank)).toEqual([1, 1, 3]);
  });

  it("is not finished at 199 and finished at exactly 200", () => {
    expect(evaluateGame(["a", "b"], [{ scores: { a: 199, b: 0 } }]).status).toBe("running");
    expect(evaluateGame(["a", "b"], [{ scores: { a: 199, b: 0 } }, { scores: { a: 1, b: 0 } }]).status).toBe("finished");
  });

  it("ignores scores of unknown players and treats missing scores as 0", () => {
    const s = computeStandings(["a", "b"], [{ scores: { a: 10, ghost: 999 } }]);
    expect(s).toEqual([
      { playerId: "a", total: 10, rank: 1 },
      { playerId: "b", total: 0, rank: 2 },
    ]);
  });

  it("works without rounds and with an empty player list", () => {
    expect(evaluateGame(["a", "b"], []).status).toBe("running");
    expect(evaluateGame([], []).status).toBe("running");
  });

  it("uses a custom target score", () => {
    expect(evaluateGame(["a", "b"], [{ scores: { a: 50, b: 0 } }], 50).status).toBe("finished");
  });

  it.each([NaN, Infinity, -0.5, 0.1, 501, Number.MAX_SAFE_INTEGER])("rejects %s as round points", (points) => {
    expect(validateRound(["a"], { a: points })).toEqual({ ok: false, error: "invalid_points" });
  });

  it("accepts the boundaries 0 and 500", () => {
    expect(validateRound(["a", "b"], { a: 0, b: 500 }).ok).toBe(true);
  });
});

describe("stats: guests and duplicates", () => {
  it("counts a guest by key across games and ignores running games", () => {
    const player = { id: "x", key: "guest:oma", name: "Oma", isGuest: true };
    const other = { id: "y", key: "u1", name: "Anna", isGuest: false };
    const game = (finished: boolean, winner: string) => ({
      players: [player, other],
      rounds: [{ scores: { x: 10, y: 20 } }],
      winnerIds: finished ? [winner] : [],
      finished,
    });
    const stats = computeFlip7Stats([game(true, "x"), game(true, "y"), game(false, "x")]);
    const oma = stats.find((s) => s.key === "guest:oma");
    expect(oma).toMatchObject({ games: 2, wins: 1, winRate: 0.5, totalPoints: 20, bestRound: 10 });
  });

  it("returns an empty list without games", () => {
    expect(computeFlip7Stats([])).toEqual([]);
  });
});

describe("events: dates and formatting", () => {
  it.each(["2026-02-29", "2026-13-01", "2026-00-10", "2026-04-31", "26-01-01", "0000-01-01", "2026-1-1", "", "2026-12-17T10:00", " 2026-12-17"])(
    "rejects the invalid date %j",
    (value) => expect(parseIsoDate(value)).toBeNull(),
  );

  it("accepts 29 February in a leap year", () => {
    expect(parseIsoDate("2028-02-29")).toEqual({ y: 2028, m: 2, d: 29 });
  });

  it("formats ranges across month and year boundaries", () => {
    expect(formatDateRange("2026-12-30", "2027-01-02")).toBe("30. Dez. 2026 – 2. Jan. 2027");
    expect(formatDateRange("2026-11-28", "2026-12-02")).toBe("28. Nov. – 2. Dez. 2026");
    expect(formatDateRange("2026-13-01", "2026-12-02")).toBe("");
  });

  it("formats times without a start time as all-day, even if an end time is given", () => {
    expect(formatWhen("2026-12-17", "2026-12-17", null, "20:00")).toBe("17. Dezember 2026");
    expect(formatWhen("2026-12-17", "2026-12-17", "bad", null)).toBe("17. Dezember 2026");
    expect(formatWhen("2026-12-17", "2026-12-18", "22:00", "02:00")).toBe("17.–18. Dezember 2026, ab 22:00 Uhr bis 02:00 Uhr");
  });

  it("sorts events without a date first and moves finished events to the past", () => {
    const e = (id: string, status: "planning" | "confirmed", startDate: string | null, endDate: string | null) => ({ id, status, startDate, endDate });
    const { upcoming, past } = partitionEvents(
      [e("a", "confirmed", "2026-12-20", "2026-12-21"), e("b", "planning", null, null), e("c", "confirmed", "2026-12-01", "2026-12-14"), e("d", "confirmed", "2026-12-15", "2026-12-15")],
      "2026-12-15",
    );
    expect(upcoming.map((x) => x.id)).toEqual(["b", "d", "a"]);
    expect(past.map((x) => x.id)).toEqual(["c"]);
  });

  it("lets several date options share the lead and never leads without votes", () => {
    const o = (id: string, startDate: string, responses: ("yes" | "maybe" | "no")[]) => ({
      id, startDate, endDate: startDate, votes: responses.map((response, i) => ({ userId: `u${i}`, response })),
    });
    const ranked = rankPollOptions([o("a", "2026-12-20", ["yes"]), o("b", "2026-12-18", ["yes"]), o("c", "2026-12-19", ["no"])]);
    expect(ranked.map((r) => [r.id, r.leading])).toEqual([["b", true], ["a", true], ["c", false]]);
    expect(rankPollOptions([o("a", "2026-12-20", []), o("b", "2026-12-19", ["no"])]).some((r) => r.leading)).toBe(false);
    expect(rankPollOptions([])).toEqual([]);
  });
});

describe("polls: unusual input", () => {
  it("removes blank lines and duplicates that differ only by case or umlaut case", () => {
    expect(parseOptionLines("Ja\r\n\r\n  ja \nÄpfel\näpfel\n\n")).toEqual(["Ja", "Äpfel"]);
  });

  it("ignores votes for unknown options and counts duplicates once", () => {
    const r = tallyPoll(["a", "b"], [
      { optionId: "a", userId: "u1" }, { optionId: "a", userId: "u1" },
      { optionId: "zzz", userId: "u2" },
    ]);
    expect(r.voters).toBe(1);
    expect(r.options.map((o) => [o.count, o.percent, o.leading])).toEqual([[1, 100, true], [0, 0, false]]);
  });

  it("shares the lead on a tie and rounds percentages", () => {
    const r = tallyPoll(["a", "b", "c"], [
      { optionId: "a", userId: "u1" }, { optionId: "b", userId: "u2" }, { optionId: "c", userId: "u3" },
    ]);
    expect(r.options.every((o) => o.leading && o.percent === 33)).toBe(true);
  });
});

describe("photos: scaling", () => {
  it("never scales up and keeps at least one pixel", () => {
    expect(scaledSize(800, 600, 1600)).toEqual({ width: 800, height: 600 });
    expect(scaledSize(100000, 1, 1600)).toEqual({ width: 1600, height: 1 });
    expect(scaledSize(0, 100, 1600)).toEqual({ width: 0, height: 0 });
    expect(scaledSize(-5, 100, 1600)).toEqual({ width: 0, height: 0 });
  });

  it("scales portrait and landscape photos alike", () => {
    expect(scaledSize(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(scaledSize(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 });
  });
});
