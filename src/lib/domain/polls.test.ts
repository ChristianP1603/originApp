import { describe, expect, it } from "vitest";
import { parseOptionLines, tallyPoll } from "./polls";

describe("parseOptionLines", () => {
  it("trims, drops blanks and keeps the order", () => {
    expect(parseOptionLines("  Kroatien \n\n Italien\r\nGriechenland  ")).toEqual([
      "Kroatien",
      "Italien",
      "Griechenland",
    ]);
  });
  it("removes duplicates ignoring case", () => {
    expect(parseOptionLines("Ja\nja\nNein\nJA ")).toEqual(["Ja", "Nein"]);
  });
  it("returns an empty list for blank input", () => {
    expect(parseOptionLines(" \n \n")).toEqual([]);
  });
});

describe("tallyPoll", () => {
  const options = ["a", "b", "c"];

  it("counts votes and marks the leader", () => {
    const r = tallyPoll(options, [
      { optionId: "a", userId: "u1" },
      { optionId: "a", userId: "u2" },
      { optionId: "b", userId: "u3" },
    ]);
    expect(r.voters).toBe(3);
    expect(r.options.map((o) => o.count)).toEqual([2, 1, 0]);
    expect(r.options.map((o) => o.percent)).toEqual([67, 33, 0]);
    expect(r.options.map((o) => o.leading)).toEqual([true, false, false]);
  });
  it("lets tied options share the lead", () => {
    const r = tallyPoll(options, [
      { optionId: "a", userId: "u1" },
      { optionId: "b", userId: "u2" },
    ]);
    expect(r.options.map((o) => o.leading)).toEqual([true, true, false]);
  });
  it("has no leader without votes", () => {
    const r = tallyPoll(options, []);
    expect(r.voters).toBe(0);
    expect(r.options.every((o) => !o.leading && o.percent === 0 && o.count === 0)).toBe(true);
  });
  it("counts a person once per option and once as voter in multiple choice", () => {
    const r = tallyPoll(options, [
      { optionId: "a", userId: "u1" },
      { optionId: "b", userId: "u1" },
      { optionId: "a", userId: "u1" },
    ]);
    expect(r.voters).toBe(1);
    expect(r.options.map((o) => o.count)).toEqual([1, 1, 0]);
    expect(r.options.map((o) => o.percent)).toEqual([100, 100, 0]);
  });
  it("ignores votes for unknown options", () => {
    const r = tallyPoll(options, [{ optionId: "zzz", userId: "u1" }]);
    expect(r.voters).toBe(0);
  });
});
