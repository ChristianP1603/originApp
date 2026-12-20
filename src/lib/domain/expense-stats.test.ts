import { describe, expect, it } from "vitest";
import {
  csvCell,
  toCsv,
  totalOf,
  totalsByCategory,
  totalsByPerson,
  totalsByTrip,
  totalsByYear,
  type StatExpense,
} from "./expense-stats";

const e = (o: Partial<StatExpense>): StatExpense => ({
  tripId: null, paidBy: "a", amountCents: 100, expenseDate: "2026-01-01", category: "essen", shares: { a: 100 }, ...o,
});

describe("expense stats", () => {
  const list = [
    e({ amountCents: 1000, tripId: "t1", expenseDate: "2025-08-01", category: "unterkunft", shares: { a: 500, b: 500 } }),
    e({ amountCents: 300, tripId: "t1", expenseDate: "2025-08-02", category: "essen", paidBy: "b", shares: { a: 150, b: 150 } }),
    e({ amountCents: 50, expenseDate: "2026-03-05", category: "essen", shares: { a: 50 } }),
  ];
  it("empty input", () => {
    expect(totalOf([])).toEqual({ cents: 0, count: 0 });
    expect(totalsByYear([])).toEqual([]);
    expect(totalsByTrip([])).toEqual([]);
    expect(totalsByCategory([])).toEqual([]);
    expect(totalsByPerson([])).toEqual([]);
  });
  it("groups by year (newest first), trip and category", () => {
    expect(totalsByYear(list)).toEqual([
      { year: "2026", cents: 50, count: 1 },
      { year: "2025", cents: 1300, count: 2 },
    ]);
    expect(totalsByTrip(list)).toEqual([
      { tripId: "t1", cents: 1300, count: 2 },
      { tripId: null, cents: 50, count: 1 },
    ]);
    expect(totalsByCategory(list)[0]).toEqual({ category: "unterkunft", cents: 1000, count: 1 });
  });
  it("every grouping adds up to the total", () => {
    const total = totalOf(list);
    for (const g of [totalsByYear(list), totalsByTrip(list), totalsByCategory(list)]) {
      expect(g.reduce((a, r) => a + r.cents, 0)).toBe(total.cents);
      expect(g.reduce((a, r) => a + r.count, 0)).toBe(total.count);
    }
  });
  it("per person: paid and shares each add up to the total", () => {
    const people = totalsByPerson(list);
    expect(people.reduce((a, p) => a + p.paidCents, 0)).toBe(1350);
    expect(people.reduce((a, p) => a + p.shareCents, 0)).toBe(1350);
    expect(people.find((p) => p.userId === "a")).toEqual({ userId: "a", paidCents: 1050, shareCents: 700 });
  });
});

describe("csv", () => {
  it("escapes separators, quotes and newlines", () => {
    expect(csvCell("plain")).toBe("plain");
    expect(csvCell("a;b")).toBe('"a;b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("two\nlines")).toBe('"two\nlines"');
  });
  it("neutralises formula injection", () => {
    for (const bad of ["=1+1", "+1", "-1", "@SUM(A1)", "\tcmd"]) expect(csvCell(bad).startsWith("'") || csvCell(bad).startsWith('"\'')).toBe(true);
    expect(csvCell("=HYPERLINK(\"x\")")).toBe('"\'=HYPERLINK(""x"")"');
  });
  it("builds rows with BOM and CRLF", () => {
    expect(toCsv([["a", "b"], ["1", "x;y"]])).toBe('\uFEFFa;b\r\n1;"x;y"\r\n');
  });
});
