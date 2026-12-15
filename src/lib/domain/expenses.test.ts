import { describe, expect, it } from "vitest";
import {
  computeBalances,
  splitByWeights,
  splitEqual,
  suggestTransfers,
  validateExactSplit,
} from "./expenses";

const sum = (s: Record<string, number>) =>
  Object.values(s).reduce((a, b) => a + b, 0);

describe("splitEqual", () => {
  it("splits evenly without remainder", () => {
    expect(splitEqual(900, ["a", "b", "c"])).toEqual({ a: 300, b: 300, c: 300 });
  });

  it("gives the remainder to the first ids in ascending order", () => {
    expect(splitEqual(100, ["c", "a", "b"])).toEqual({ a: 34, b: 33, c: 33 });
    expect(splitEqual(101, ["c", "a", "b"])).toEqual({ a: 34, b: 34, c: 33 });
  });

  it("is independent of the input order", () => {
    expect(splitEqual(1000, ["z", "y", "x"])).toEqual(
      splitEqual(1000, ["x", "y", "z"]),
    );
  });

  it("handles 0 and 1 cent", () => {
    expect(splitEqual(0, ["a", "b"])).toEqual({ a: 0, b: 0 });
    expect(splitEqual(1, ["a", "b", "c"])).toEqual({ a: 1, b: 0, c: 0 });
  });

  it("handles a single participant", () => {
    expect(splitEqual(1234, ["a"])).toEqual({ a: 1234 });
  });

  it("always sums to the amount", () => {
    for (let amount = 0; amount <= 500; amount++) {
      for (let n = 1; n <= 9; n++) {
        const ids = Array.from({ length: n }, (_, i) => `u${i}`);
        const shares = splitEqual(amount, ids);
        expect(sum(shares)).toBe(amount);
        const values = Object.values(shares);
        expect(Math.max(...values) - Math.min(...values)).toBeLessThanOrEqual(1);
      }
    }
  });

  it("throws without participants or with invalid amounts", () => {
    expect(() => splitEqual(100, [])).toThrow();
    expect(() => splitEqual(-1, ["a"])).toThrow();
    expect(() => splitEqual(1.5, ["a"])).toThrow();
  });
});

describe("splitByWeights", () => {
  it("splits proportionally", () => {
    expect(splitByWeights(1000, { a: 1, b: 3 })).toEqual({ a: 250, b: 750 });
  });

  it("uses the largest remainder method", () => {
    // 100 * 1/3 = 33.33.., 100 * 2/3 = 66.66.. -> the extra cent goes to b
    expect(splitByWeights(100, { a: 1, b: 2 })).toEqual({ a: 33, b: 67 });
  });

  it("breaks ties by ascending id", () => {
    expect(splitByWeights(1, { b: 1, a: 1 })).toEqual({ a: 1, b: 0 });
  });

  it("gives zero weights nothing", () => {
    expect(splitByWeights(100, { a: 0, b: 1 })).toEqual({ a: 0, b: 100 });
  });

  it("rejects invalid weights", () => {
    expect(() => splitByWeights(100, { a: 0, b: 0 })).toThrow();
    expect(() => splitByWeights(100, { a: -1, b: 2 })).toThrow();
    expect(() => splitByWeights(100, { a: 1.5, b: 2 })).toThrow();
  });

  it("always sums to the amount", () => {
    const weights = { a: 3, b: 5, c: 7, d: 11 };
    for (let amount = 0; amount <= 2000; amount += 7) {
      expect(sum(splitByWeights(amount, weights))).toBe(amount);
    }
  });

  it("does not overflow for large amounts", () => {
    const shares = splitByWeights(100_000_000, { a: 999, b: 1001, c: 1 });
    expect(sum(shares)).toBe(100_000_000);
  });
});

describe("validateExactSplit", () => {
  it("accepts shares that add up", () => {
    expect(validateExactSplit(1000, { a: 400, b: 600 })).toBe(true);
    expect(validateExactSplit(0, { a: 0 })).toBe(true);
  });

  it("rejects wrong sums, negatives, fractions and empty input", () => {
    expect(validateExactSplit(1000, { a: 400, b: 599 })).toBe(false);
    expect(validateExactSplit(1000, { a: 1100, b: -100 })).toBe(false);
    expect(validateExactSplit(1000, { a: 500.5, b: 499.5 })).toBe(false);
    expect(validateExactSplit(0, {})).toBe(false);
  });
});

describe("computeBalances", () => {
  it("returns an empty object without data", () => {
    expect(computeBalances([], [])).toEqual({});
  });

  it("credits the payer and debits participants", () => {
    const balances = computeBalances(
      [{ paidBy: "a", amountCents: 3000, shares: { a: 1000, b: 1000, c: 1000 } }],
      [],
    );
    expect(balances).toEqual({ a: 2000, b: -1000, c: -1000 });
  });

  it("sums several expenses", () => {
    const balances = computeBalances(
      [
        { paidBy: "a", amountCents: 1000, shares: { a: 500, b: 500 } },
        { paidBy: "b", amountCents: 600, shares: { a: 300, b: 300 } },
      ],
      [],
    );
    expect(balances).toEqual({ a: 200, b: -200 });
  });

  it("applies settlements", () => {
    const balances = computeBalances(
      [{ paidBy: "a", amountCents: 1000, shares: { a: 500, b: 500 } }],
      [{ fromUser: "b", toUser: "a", amountCents: 500 }],
    );
    expect(balances).toEqual({ a: 0, b: 0 });
  });

  it("handles an expense the payer is not part of", () => {
    const balances = computeBalances(
      [{ paidBy: "a", amountCents: 1000, shares: { b: 1000 } }],
      [],
    );
    expect(balances).toEqual({ a: 1000, b: -1000 });
  });

  it("always sums to zero", () => {
    const balances = computeBalances(
      [
        { paidBy: "a", amountCents: 1001, shares: splitEqual(1001, ["a", "b", "c"]) },
        { paidBy: "c", amountCents: 7, shares: splitEqual(7, ["a", "b", "c"]) },
      ],
      [{ fromUser: "b", toUser: "c", amountCents: 100 }],
    );
    expect(sum(balances)).toBe(0);
  });
});

describe("suggestTransfers", () => {
  const apply = (balances: Record<string, number>) => {
    const result = { ...balances };
    for (const t of suggestTransfers(balances)) {
      result[t.from] += t.amountCents;
      result[t.to] -= t.amountCents;
    }
    return result;
  };

  it("returns nothing when everything is settled", () => {
    expect(suggestTransfers({ a: 0, b: 0 })).toEqual([]);
    expect(suggestTransfers({})).toEqual([]);
  });

  it("settles a simple debt", () => {
    expect(suggestTransfers({ a: 500, b: -500 })).toEqual([
      { from: "b", to: "a", amountCents: 500 },
    ]);
  });

  it("settles everything with at most n-1 payments", () => {
    const balances = { a: 700, b: -200, c: -300, d: 100, e: -300 };
    const transfers = suggestTransfers(balances);
    expect(transfers.length).toBeLessThanOrEqual(4);
    const after = apply(balances);
    expect(Object.values(after).every((v) => v === 0)).toBe(true);
  });

  it("is deterministic for equal amounts", () => {
    const transfers = suggestTransfers({ a: -100, b: -100, c: 100, d: 100 });
    expect(transfers).toEqual([
      { from: "a", to: "c", amountCents: 100 },
      { from: "b", to: "d", amountCents: 100 },
    ]);
  });

  it("never produces zero or negative payments", () => {
    const transfers = suggestTransfers({ a: 1, b: 1, c: -2 });
    expect(transfers.every((t) => t.amountCents > 0)).toBe(true);
  });
});
