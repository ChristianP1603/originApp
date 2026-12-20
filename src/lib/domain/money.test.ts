import { describe, expect, it } from "vitest";
import { centsToInputValue, formatCents, parseEuroToCents } from "./money";

describe("parseEuroToCents", () => {
  it.each([
    ["0", 0],
    ["12", 1200],
    ["12,5", 1250],
    ["12,50", 1250],
    ["12.50", 1250],
    ["0,07", 7],
    ["1.234,56", 123456],
    ["1.234", 123400],
    [" 7,00 € ", 700],
    ["999999,99", 99999999],
  ])("parses %j as %d cents", (input, cents) => {
    expect(parseEuroToCents(input)).toBe(cents);
  });

  it.each(["", " ", "abc", "-5", "1,234", "12,345", "1..2", "1,2,3", "€", "1e3", "12.5.0", "5 5", "1 0 0", "1 234,56", "€ 5"])(
    "rejects %j",
    (input) => {
      expect(parseEuroToCents(input)).toBeNull();
    },
  );

  it("avoids float rounding problems", () => {
    expect(parseEuroToCents("0,29")).toBe(29);
    expect(parseEuroToCents("1,15")).toBe(115);
    expect(parseEuroToCents("19,99")).toBe(1999);
  });
});

describe("formatCents", () => {
  it.each([
    [0, "0,00 €"],
    [5, "0,05 €"],
    [1250, "12,50 €"],
    [123456, "1.234,56 €"],
    [100000000, "1.000.000,00 €"],
    [-1250, "-12,50 €"],
  ])("formats %d as %s", (cents, text) => {
    expect(formatCents(cents)).toBe(text);
  });

  it("rejects non-integers", () => {
    expect(() => formatCents(1.5)).toThrow();
  });
});

describe("centsToInputValue", () => {
  it("round-trips through parseEuroToCents", () => {
    for (const cents of [0, 1, 99, 100, 123456, 99999999]) {
      expect(parseEuroToCents(centsToInputValue(cents))).toBe(cents);
    }
  });
});
