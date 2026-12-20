import { describe, expect, it } from "vitest";
import {
  computeBalances, splitByWeights, splitEqual, suggestTransfers, validateExactSplit,
  type ExpenseInput, type SettlementInput,
} from "./expenses";
import { MAX_AMOUNT_CENTS, formatCents, parseEuroToCents, centsToInputValue } from "./money";

function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}
const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);

// Three independent runs with different seeds and sizes.
describe.each([[1, 5], [2, 12], [3, 30]])("run %i (%i users)", (seed, nUsers) => {
  const r = rng(seed * 7919);
  const ri = (n: number) => Math.floor(r() * n);
  const users = Array.from({ length: nUsers }, (_, i) => `user-${String(i).padStart(2, "0")}`);

  it("random expenses+settlements: balances sum to 0, transfers settle exactly", () => {
    for (let round = 0; round < 300; round++) {
      const expenses: ExpenseInput[] = [];
      const settlements: SettlementInput[] = [];
      for (let k = 0; k < 1 + ri(25); k++) {
        const amount = ri(4) === 0 ? ri(5) : ri(2_000_000);
        const part = users.filter(() => r() < 0.6);
        if (part.length === 0) part.push(users[ri(nUsers)]);
        let shares;
        if (r() < 0.5) shares = splitEqual(amount, part);
        else shares = splitByWeights(amount, Object.fromEntries(part.map((u, i) => [u, i === 0 ? 1 + ri(5) : ri(6)])));
        expect(sum(shares)).toBe(amount);
        expect(Object.values(shares).every((v) => Number.isInteger(v) && v >= 0)).toBe(true);
        expect(validateExactSplit(amount, shares)).toBe(true);
        expenses.push({ paidBy: users[ri(nUsers)], amountCents: amount, shares });
      }
      for (let k = 0; k < ri(6); k++) {
        const a = users[ri(nUsers)]; const b = users[ri(nUsers)];
        settlements.push({ fromUser: a, toUser: b, amountCents: ri(100000) });
      }
      const bal = computeBalances(expenses, settlements);
      expect(sum(bal)).toBe(0);
      const tr = suggestTransfers(bal);
      expect(tr.length).toBeLessThanOrEqual(Math.max(0, Object.keys(bal).length - 1));
      // apply transfers as settlements -> everything must be 0
      const after = computeBalances(expenses, [...settlements, ...tr.map((t) => ({ fromUser: t.from, toUser: t.to, amountCents: t.amountCents }))]);
      for (const v of Object.values(after)) expect(v).toBe(0);
      for (const t of tr) { expect(t.amountCents).toBeGreaterThan(0); expect(t.from).not.toBe(t.to); }
      // determinism
      expect(suggestTransfers(bal)).toEqual(tr);
      const rev = Object.fromEntries(Object.entries(bal).reverse());
      expect(suggestTransfers(rev)).toEqual(tr);
    }
  });

  it("weights: proportional within 1 cent, order independent", () => {
    for (let i = 0; i < 500; i++) {
      const amount = ri(10_000_000);
      const w: Record<string, number> = {};
      users.forEach((u) => { w[u] = ri(8); });
      w[users[0]] = 1 + ri(8);
      const total = Object.values(w).reduce((a, b) => a + b, 0);
      const s = splitByWeights(amount, w);
      expect(sum(s)).toBe(amount);
      for (const u of users) {
        const exact = (amount * w[u]) / total;
        expect(Math.abs(s[u] - exact)).toBeLessThan(1);
        if (w[u] === 0) expect(s[u]).toBe(0);
      }
      const rev = Object.fromEntries(Object.entries(w).reverse());
      expect(splitByWeights(amount, rev)).toEqual(s);
    }
  });
});

describe("zero / negative / invalid inputs", () => {
  it("split rejects negative, NaN, Infinity, float, unsafe", () => {
    for (const bad of [-1, -100, NaN, Infinity, -Infinity, 0.5, 1e300, Number.MAX_SAFE_INTEGER + 2])
      expect(() => splitEqual(bad, ["a"]), String(bad)).toThrow();
  });
  it("split zero amount gives all-zero shares", () => {
    expect(splitEqual(0, ["a", "b", "c"])).toEqual({ a: 0, b: 0, c: 0 });
    expect(splitByWeights(0, { a: 2, b: 0 })).toEqual({ a: 0, b: 0 });
  });
  it("weights reject negative/float/NaN/all-zero/empty", () => {
    expect(() => splitByWeights(100, { a: -1, b: 2 })).toThrow();
    expect(() => splitByWeights(100, { a: 1.5 })).toThrow();
    expect(() => splitByWeights(100, { a: NaN })).toThrow();
    expect(() => splitByWeights(100, { a: 0, b: 0 })).toThrow();
    expect(() => splitByWeights(100, {})).toThrow();
  });
  it("max amount with many people stays exact", () => {
    const ids = Array.from({ length: 997 }, (_, i) => `u${i}`);
    expect(sum(splitEqual(MAX_AMOUNT_CENTS, ids))).toBe(MAX_AMOUNT_CENTS);
    expect(sum(splitEqual(Number.MAX_SAFE_INTEGER, ids))).toBe(Number.MAX_SAFE_INTEGER);
  });
  it("duplicate participant ids in splitEqual do not double-count", () => {
    expect(sum(splitEqual(100, ["a", "a", "b"]))).toBe(100);
  });
  it("validateExactSplit rejects negative/float/empty/mismatch", () => {
    expect(validateExactSplit(100, { a: 150, b: -50 })).toBe(false);
    expect(validateExactSplit(100, { a: 50.5, b: 49.5 })).toBe(false);
    expect(validateExactSplit(100, {})).toBe(false);
    expect(validateExactSplit(100, { a: 99 })).toBe(false);
    expect(validateExactSplit(0, { a: 0 })).toBe(true);
    expect(validateExactSplit(100, { a: NaN })).toBe(false);
  });
  it("suggestTransfers: empty, all zero, single, non-zero-sum terminates", () => {
    expect(suggestTransfers({})).toEqual([]);
    expect(suggestTransfers({ a: 0, b: 0 })).toEqual([]);
    expect(suggestTransfers({ a: 5 })).toEqual([]);
    expect(suggestTransfers({ a: 5, b: -3 })).toEqual([{ from: "b", to: "a", amountCents: 3 }]);
  });
  it("computeBalances empty and self-settlement", () => {
    expect(computeBalances([], [])).toEqual({});
    expect(computeBalances([], [{ fromUser: "a", toUser: "a", amountCents: 500 }])).toEqual({ a: 0 });
  });
  it("payer not in shares / payer pays for others only", () => {
    expect(computeBalances([{ paidBy: "a", amountCents: 100, shares: { b: 100 } }], [])).toEqual({ a: 100, b: -100 });
  });
  it("prototype-ish ids", () => {
    const s = splitEqual(100, ["__proto__", "constructor", "a"]);
    expect(sum(s)).toBe(100);
  });
});

describe("money parsing/formatting", () => {
  const ok: [string, number][] = [["0", 0], ["0,00", 0], ["12", 1200], ["12,5", 1250], ["12.50", 1250], ["1.234,56", 123456], ["1.234", 123400], [" 7,05 € ", 705], ["0,01", 1], ["00012", 1200], ["1.5", 150]];
  it.each(ok)("parses %s", (i, c) => expect(parseEuroToCents(i)).toBe(c));
  const bad = ["", " ", "-5", "-0,01", "+5", "abc", "1e3", "NaN", "Infinity", "0x10", "1,234", "1,2,3", "12,345", "1..2", ",5", "5,", ".5", "1.23.4", "12.3456", "1 2 3a", "５", "1,000.00", "9999999999", "--1"];
  it.each(bad)("rejects %j", (i) => expect(parseEuroToCents(i)).toBeNull());
  it("parse -> format roundtrip", () => {
    for (let c = 0; c < 200000; c += 37) {
      expect(parseEuroToCents(centsToInputValue(c))).toBe(c);
      expect(parseEuroToCents(formatCents(c))).toBe(c);
    }
  });
  it("parsed amounts respect MAX_AMOUNT_CENTS (rejects above the maximum)", () => {
    const v = parseEuroToCents("9999999,99");
    expect(v).toBeNull();
    expect(parseEuroToCents("1000000")).toBe(MAX_AMOUNT_CENTS);
    expect(parseEuroToCents("1000000,01")).toBeNull();
  });
  it("format negatives and rejects floats", () => {
    expect(formatCents(-5)).toBe("-0,05 €");
    expect(formatCents(0)).toBe("0,00 €");
    expect(() => formatCents(0.5)).toThrow();
    expect(() => formatCents(NaN)).toThrow();
  });
});
