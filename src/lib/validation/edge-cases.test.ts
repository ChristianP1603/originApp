import { describe, expect, it } from "vitest";
import { flip7PointsSchema, createFlip7GameSchema } from "./flip7";
import { eventFormSchema, commentSchema, dateOptionSchema, programItemSchema } from "./events";
import { createPollSchema, pinboardPostSchema } from "./pinboard";
import { createGroupSchema, createInviteSchema, inviteTokenSchema } from "./groups";
import { registerPhotoSchema } from "./photos";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("flip7PointsSchema: unusual values", () => {
  it.each(["1e2", "0x1F", "+5", "--5", "-101", "5.0", "5,5", "１２", "NaN", "Infinity", "1000", "99999999999999999999", "0 0", "٣"])(
    "rejects %j",
    (value) => expect(flip7PointsSchema.safeParse(value).success).toBe(false),
  );

  it.each([null, undefined, 5, true, {}, []])("rejects the non-string value %j", (value) => {
    expect(flip7PointsSchema.safeParse(value).success).toBe(false);
  });

  it.each([["0", 0], ["-0", 0], ["-15", -15], ["-100", -100], ["007", 7], ["500", 500], ["\t42\n", 42]])("accepts %j", (value, expected) => {
    expect(flip7PointsSchema.parse(value)).toBe(expected);
  });

  it("rejects 501 with the maximum in the message", () => {
    const r = flip7PointsSchema.safeParse("501");
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toContain("500");
  });
});

describe("createFlip7GameSchema: many players and odd names", () => {
  const groupId = id(100);
  const guests = (n: number) => Array.from({ length: n }, (_, i) => `Gast ${i}`);

  it("accepts exactly 12 and rejects 13 players", () => {
    expect(createFlip7GameSchema.safeParse({ groupId, memberIds: [], guestNames: guests(12) }).success).toBe(true);
    expect(createFlip7GameSchema.safeParse({ groupId, memberIds: [], guestNames: guests(13) }).success).toBe(false);
  });

  it("counts members and guests together", () => {
    const members = Array.from({ length: 7 }, (_, i) => id(i + 1));
    expect(createFlip7GameSchema.safeParse({ groupId, memberIds: members, guestNames: guests(5) }).success).toBe(true);
    expect(createFlip7GameSchema.safeParse({ groupId, memberIds: members, guestNames: guests(6) }).success).toBe(false);
  });

  it("accepts a 40 character name and rejects 41; counts emoji as characters", () => {
    expect(createFlip7GameSchema.safeParse({ groupId, memberIds: [id(1)], guestNames: ["a".repeat(40)] }).success).toBe(true);
    expect(createFlip7GameSchema.safeParse({ groupId, memberIds: [id(1)], guestNames: ["a".repeat(41)] }).success).toBe(false);
    expect(createFlip7GameSchema.safeParse({ groupId, memberIds: [id(1)], guestNames: ["Zoë 🎲 O'Brien-Müller"] }).success).toBe(true);
  });

  it("detects duplicates that differ only in case or surrounding spaces", () => {
    expect(createFlip7GameSchema.safeParse({ groupId, memberIds: [id(1)], guestNames: ["Oma", " OMA "] }).success).toBe(false);
  });

  it("rejects an invalid group id and non-uuid members", () => {
    expect(createFlip7GameSchema.safeParse({ groupId: "x", memberIds: [id(1), id(2)], guestNames: [] }).success).toBe(false);
    expect(createFlip7GameSchema.safeParse({ groupId, memberIds: ["1", "2"], guestNames: [] }).success).toBe(false);
  });
});

describe("eventFormSchema: unusual input", () => {
  const base = {
    groupId: id(1), title: "Skitrip", description: "", locationText: "", locationUrl: "",
    dateMode: "fixed" as const, startDate: "2026-12-17", endDate: "", startTime: "", endTime: "",
  };
  const ok = (patch: object) => eventFormSchema.safeParse({ ...base, ...patch }).success;

  it("rejects an end date before the start date and impossible dates", () => {
    expect(ok({ endDate: "2026-12-16" })).toBe(false);
    expect(ok({ startDate: "2026-02-30" })).toBe(false);
    expect(ok({ startDate: "" })).toBe(false);
    expect(ok({ endDate: "morgen" })).toBe(false);
  });

  it("accepts a one-day event with an empty end date and stores it as same day", () => {
    const r = eventFormSchema.parse(base);
    expect(r.endDate).toBe("2026-12-17");
    expect(r.status).toBe("confirmed");
  });

  it("checks times: same-day end must be after start, over midnight needs the next date", () => {
    expect(ok({ startTime: "20:00", endTime: "20:00" })).toBe(false);
    expect(ok({ startTime: "22:00", endTime: "02:00" })).toBe(false);
    expect(ok({ startTime: "22:00", endTime: "02:00", endDate: "2026-12-18" })).toBe(true);
    expect(ok({ endTime: "20:00" })).toBe(false);
    expect(ok({ startTime: "24:00" })).toBe(false);
    expect(ok({ startTime: "7:30" })).toBe(false);
    expect(ok({ startTime: "12:60" })).toBe(false);
    expect(ok({ startTime: "00:00", endTime: "23:59" })).toBe(true);
  });

  it("drops dates and times in poll mode", () => {
    const r = eventFormSchema.parse({ ...base, dateMode: "poll", startDate: "kaputt", startTime: "bad" });
    expect(r).toMatchObject({ startDate: null, endDate: null, startTime: null, endTime: null, status: "planning" });
  });

  it("limits the lengths at the boundary", () => {
    expect(ok({ title: "a".repeat(120) })).toBe(true);
    expect(ok({ title: "a".repeat(121) })).toBe(false);
    expect(ok({ title: " \n\t " })).toBe(false);
    expect(ok({ description: "a".repeat(5000) })).toBe(true);
    expect(ok({ description: "a".repeat(5001) })).toBe(false);
    expect(ok({ locationText: "a".repeat(201) })).toBe(false);
  });

  it("accepts emoji, umlauts and quotes in texts", () => {
    expect(ok({ title: "Käse & Wein \"Spezial\" 🍷", description: "<script>alert(1)</script>" })).toBe(true);
  });

  it.each(["javascript:alert(1)", "data:text/html,x", "ftp://a.de", "//evil.de", "a.de", "https://", "https://exa mple.de", "file:///etc/passwd"])(
    "rejects the link %j",
    (url) => expect(ok({ locationUrl: url })).toBe(false),
  );

  it("accepts http and https links in any case and rejects overlong links", () => {
    expect(ok({ locationUrl: "HTTPS://Example.com/Pfad?q=ä" })).toBe(true);
    expect(ok({ locationUrl: "https://a.de/" + "x".repeat(2100) })).toBe(false);
  });

  it("normalises Windows line breaks in the description", () => {
    expect(eventFormSchema.parse({ ...base, description: "a\r\nb\r\n" }).description).toBe("a\nb");
  });
});

describe("other event inputs", () => {
  it("rejects a date option that ends before it starts", () => {
    expect(dateOptionSchema.safeParse({ groupId: id(1), eventId: id(2), startDate: "2026-12-20", endDate: "2026-12-19" }).success).toBe(false);
    expect(dateOptionSchema.parse({ groupId: id(1), eventId: id(2), startDate: "2026-12-20", endDate: "" }).endDate).toBe("2026-12-20");
  });

  it("limits comments to 2000 characters and rejects blank ones", () => {
    const base = { groupId: id(1), eventId: id(2) };
    expect(commentSchema.safeParse({ ...base, body: "a".repeat(2000) }).success).toBe(true);
    expect(commentSchema.safeParse({ ...base, body: "a".repeat(2001) }).success).toBe(false);
    expect(commentSchema.safeParse({ ...base, body: " \n " }).success).toBe(false);
  });

  it("accepts program items only with a valid day", () => {
    const base = { groupId: id(1), eventId: id(2), title: "Wandern", description: "", isAlternative: "on" };
    expect(programItemSchema.safeParse({ ...base, day: "2026-12-18" }).success).toBe(true);
    expect(programItemSchema.safeParse({ ...base, day: "18.12.2026" }).success).toBe(false);
    expect(programItemSchema.parse({ ...base, day: "2026-12-18", isAlternative: undefined }).isAlternative).toBe(false);
  });
});

describe("pinboard, groups, invites and photos", () => {
  it("polls need 2 to 10 distinct options of at most 100 characters", () => {
    const poll = (options: string) => createPollSchema.safeParse({ groupId: id(1), question: "Wohin?", options, multiple: "on" });
    expect(poll("A").success).toBe(false);
    expect(poll("A\nA\n a ").success).toBe(false);
    expect(poll("A\nB").success).toBe(true);
    expect(poll(Array.from({ length: 10 }, (_, i) => `O${i}`).join("\n")).success).toBe(true);
    expect(poll(Array.from({ length: 11 }, (_, i) => `O${i}`).join("\n")).success).toBe(false);
    expect(poll(`${"a".repeat(101)}\nB`).success).toBe(false);
    expect(poll("\n\n\n").success).toBe(false);
  });

  it("pinboard posts need a title; the body may be empty", () => {
    expect(pinboardPostSchema.safeParse({ groupId: id(1), title: "  ", body: "" }).success).toBe(false);
    expect(pinboardPostSchema.safeParse({ groupId: id(1), title: "Hallo", body: "" }).success).toBe(true);
    expect(pinboardPostSchema.safeParse({ groupId: id(1), title: "a".repeat(121), body: "" }).success).toBe(false);
  });

  it("group names: trimmed, 1 to 80 characters", () => {
    expect(createGroupSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(createGroupSchema.safeParse({ name: "a".repeat(80) }).success).toBe(true);
    expect(createGroupSchema.safeParse({ name: "a".repeat(81) }).success).toBe(false);
    expect(createGroupSchema.parse({ name: "  Runde 🎲 " }).name).toBe("Runde 🎲");
  });

  it("invites live 1 to 30 days; the default is 7", () => {
    const v = (validDays: unknown) => createInviteSchema.safeParse({ groupId: id(1), validDays }).success;
    expect(v("0")).toBe(false);
    expect(v("31")).toBe(false);
    expect(v("-1")).toBe(false);
    expect(v("1.5")).toBe(false);
    expect(v("30")).toBe(true);
    expect(createInviteSchema.parse({ groupId: id(1) }).validDays).toBe(7);
  });

  it("invite tokens must be 48 lowercase hex characters", () => {
    expect(inviteTokenSchema.safeParse("a".repeat(48)).success).toBe(true);
    expect(inviteTokenSchema.safeParse("A".repeat(48)).success).toBe(false);
    expect(inviteTokenSchema.safeParse("a".repeat(47)).success).toBe(false);
    expect(inviteTokenSchema.safeParse("a".repeat(48) + "\n").success).toBe(false);
    expect(inviteTokenSchema.safeParse("../" + "a".repeat(45)).success).toBe(false);
  });

  it("photo paths must lie in the folder of the group and event", () => {
    const g = id(1), e = id(2), p = id(3);
    const reg = (path: string) => registerPhotoSchema.safeParse({ groupId: g, eventId: e, path }).success;
    expect(reg(`${g}/${e}/${p}.jpg`)).toBe(true);
    expect(reg(`${g}/${id(9)}/${p}.jpg`)).toBe(false);
    expect(reg(`${id(9)}/${e}/${p}.jpg`)).toBe(false);
    expect(reg(`${g}/${e}/../${e}/${p}.jpg`)).toBe(false);
    expect(reg(`${g}/${e}/${p}.png`)).toBe(false);
    expect(reg(`${g}/${e}/${p}.jpg/extra`)).toBe(false);
    expect(reg("")).toBe(false);
  });
});
