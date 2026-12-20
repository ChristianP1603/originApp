import { describe, expect, it } from "vitest";
import { dutchPointsSchema } from "./dutch";

describe("dutchPointsSchema", () => {
  it.each([["0", 0], ["-8", -8], [" 37 ", 37], ["100", 100], ["-100", -100]])(
    "accepts %j",
    (input, expected) => {
      expect(dutchPointsSchema.parse(input)).toBe(expected);
    },
  );

  it.each(["--1", "-101", "101", "1.5", "abc", "1e2", "0x1F", "", "+5"])(
    "rejects %j",
    (input) => {
      expect(dutchPointsSchema.safeParse(input).success).toBe(false);
    },
  );

  it("rejects a missing value", () => {
    expect(dutchPointsSchema.safeParse(null).success).toBe(false);
  });
});
