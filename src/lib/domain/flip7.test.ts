import { describe, expect, it } from "vitest";
import {
  computeStandings,
  computeTotals,
  evaluateGame,
  isValidRoundPoints,
  validateRound,
} from "./flip7";

const P = ["a", "b", "c"];

describe("computeTotals", () => {
  it("returns zero for every player without rounds", () => {
    expect(computeTotals(P, [])).toEqual({ a: 0, b: 0, c: 0 });
  });

  it("sums rounds per player", () => {
    const totals = computeTotals(P, [
      { scores: { a: 10, b: 0, c: 25 } },
      { scores: { a: 5, b: 30, c: 0 } },
    ]);
    expect(totals).toEqual({ a: 15, b: 30, c: 25 });
  });

  it("treats a missing score as zero and ignores unknown players", () => {
    const totals = computeTotals(["a", "b"], [{ scores: { a: 7, x: 99 } }]);
    expect(totals).toEqual({ a: 7, b: 0 });
  });
});

describe("computeStandings", () => {
  it("sorts by total and ranks ties equally", () => {
    const standings = computeStandings(P, [{ scores: { a: 20, b: 50, c: 50 } }]);
    expect(standings).toEqual([
      { playerId: "b", total: 50, rank: 1 },
      { playerId: "c", total: 50, rank: 1 },
      { playerId: "a", total: 20, rank: 3 },
    ]);
  });

  it("keeps player order for equal totals", () => {
    const standings = computeStandings(["x", "y"], []);
    expect(standings.map((s) => s.playerId)).toEqual(["x", "y"]);
    expect(standings.every((s) => s.rank === 1)).toBe(true);
  });

  it("returns an empty list without players", () => {
    expect(computeStandings([], [])).toEqual([]);
  });
});

describe("evaluateGame", () => {
  it("is running below the target", () => {
    const result = evaluateGame(P, [{ scores: { a: 199, b: 10, c: 0 } }]);
    expect(result.status).toBe("running");
  });

  it("finishes exactly at the target", () => {
    const result = evaluateGame(P, [{ scores: { a: 200, b: 10, c: 0 } }]);
    expect(result).toMatchObject({ status: "finished", winnerIds: ["a"] });
  });

  it("lets the highest total win even if another player also passed 200", () => {
    const result = evaluateGame(P, [
      { scores: { a: 150, b: 190, c: 0 } },
      { scores: { a: 60, b: 20, c: 0 } },
    ]);
    // a = 210, b = 210 -> shared win
    expect(result).toMatchObject({ status: "finished", winnerIds: ["a", "b"] });
  });

  it("picks the highest of several players above the target", () => {
    const result = evaluateGame(P, [
      { scores: { a: 205, b: 230, c: 100 } },
    ]);
    expect(result).toMatchObject({ status: "finished", winnerIds: ["b"] });
  });

  it("shares the win between all tied leaders", () => {
    const result = evaluateGame(P, [{ scores: { a: 210, b: 210, c: 210 } }]);
    expect(result).toMatchObject({
      status: "finished",
      winnerIds: ["a", "b", "c"],
    });
  });

  it("does not finish a tie below the target", () => {
    const result = evaluateGame(P, [{ scores: { a: 100, b: 100, c: 0 } }]);
    expect(result.status).toBe("running");
  });

  it("supports a custom target score", () => {
    const result = evaluateGame(P, [{ scores: { a: 50, b: 10, c: 0 } }], 50);
    expect(result.status).toBe("finished");
  });

  it("is running without players", () => {
    expect(evaluateGame([], []).status).toBe("running");
  });
});

describe("isValidRoundPoints", () => {
  it.each([-100, -15, 0, 1, 63, 500])("accepts %d", (n) => {
    expect(isValidRoundPoints(n)).toBe(true);
  });

  it.each([-101, -1.5, 1.5, 501, Number.NaN, Infinity])("rejects %d", (n) => {
    expect(isValidRoundPoints(n)).toBe(false);
  });
});

describe("negative round totals (Brutal mode)", () => {
  it("lets totals drop below zero and ranks them last", () => {
    const rounds = [{ scores: { a: -10, b: 5, c: 0 } }];
    const standings = computeStandings(["a", "b", "c"], rounds);
    expect(standings.map((s) => [s.playerId, s.total, s.rank])).toEqual([
      ["b", 5, 1],
      ["c", 0, 2],
      ["a", -10, 3],
    ]);
  });

  it("subtracts a negative round from the running total", () => {
    const rounds = [{ scores: { a: 190, b: 50 } }, { scores: { a: -20, b: 30 } }];
    expect(computeTotals(["a", "b"], rounds)).toEqual({ a: 170, b: 80 });
    expect(evaluateGame(["a", "b"], rounds).status).toBe("running");
  });

  it("accepts negative scores in validateRound", () => {
    expect(validateRound(["a"], { a: -15 })).toEqual({ ok: true, scores: { a: -15 } });
  });
});

describe("validateRound", () => {
  it("accepts one valid score per player", () => {
    expect(validateRound(P, { a: 1, b: 0, c: 30 })).toEqual({
      ok: true,
      scores: { a: 1, b: 0, c: 30 },
    });
  });

  it("rejects a missing player", () => {
    expect(validateRound(P, { a: 1, b: 2 })).toEqual({
      ok: false,
      error: "missing_player",
    });
  });

  it("rejects an unknown player", () => {
    expect(validateRound(["a"], { a: 1, z: 2 })).toEqual({
      ok: false,
      error: "unknown_player",
    });
  });

  it("rejects invalid points", () => {
    expect(validateRound(["a"], { a: -101 })).toEqual({
      ok: false,
      error: "invalid_points",
    });
  });
});
