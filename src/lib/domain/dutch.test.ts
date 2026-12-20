import { describe, expect, it } from "vitest";
import {
  computeStandings,
  computeTotals,
  evaluateGame,
  isValidRoundPoints,
  validateRound,
} from "./dutch";

const P = ["a", "b", "c"];

describe("computeTotals", () => {
  it("returns zero for every player without rounds", () => {
    expect(computeTotals(P, [])).toEqual({ a: 0, b: 0, c: 0 });
  });

  it("sums rounds per player, including negative round totals", () => {
    const totals = computeTotals(P, [
      { scores: { a: 10, b: -8, c: 25 } },
      { scores: { a: 5, b: 3, c: -30 } },
    ]);
    expect(totals).toEqual({ a: 15, b: -5, c: -5 });
  });

  it("treats a missing score as zero and ignores unknown players", () => {
    expect(computeTotals(["a", "b"], [{ scores: { a: 7, x: 99 } }])).toEqual({ a: 7, b: 0 });
  });
});

describe("computeStandings", () => {
  it("ranks the lowest total first", () => {
    const s = computeStandings(P, [{ scores: { a: 12, b: 3, c: 7 } }]);
    expect(s.map((x) => x.playerId)).toEqual(["b", "c", "a"]);
    expect(s.map((x) => x.rank)).toEqual([1, 2, 3]);
  });

  it("ranks negative totals before zero", () => {
    const s = computeStandings(P, [{ scores: { a: 0, b: -8, c: 4 } }]);
    expect(s[0]).toEqual({ playerId: "b", total: -8, rank: 1 });
  });

  it("gives tied players the same rank and keeps player order", () => {
    const s = computeStandings(P, [{ scores: { a: 5, b: 5, c: 9 } }]);
    expect(s.map((x) => [x.playerId, x.rank])).toEqual([["a", 1], ["b", 1], ["c", 3]]);
  });
});

describe("evaluateGame", () => {
  it("keeps running below the target", () => {
    const r = evaluateGame(P, [{ scores: { a: 49, b: 10, c: -3 } }]);
    expect(r.status).toBe("running");
  });

  it("finishes exactly at the target and the lowest total wins", () => {
    const r = evaluateGame(P, [{ scores: { a: 50, b: 10, c: 22 } }]);
    expect(r.status).toBe("finished");
    if (r.status === "finished") expect(r.winnerIds).toEqual(["b"]);
  });

  it("lets the lowest total win even if the leader in points is far above", () => {
    const r = evaluateGame(P, [
      { scores: { a: 30, b: 20, c: -5 } },
      { scores: { a: 25, b: 31, c: 4 } },
    ]);
    expect(r.status).toBe("finished");
    if (r.status === "finished") {
      expect(r.winnerIds).toEqual(["c"]);
      expect(r.standings[0].total).toBe(-1);
    }
  });

  it("shares the win on a tie for the lowest total", () => {
    const r = evaluateGame(P, [{ scores: { a: 4, b: 4, c: 60 } }]);
    expect(r.status).toBe("finished");
    if (r.status === "finished") expect(r.winnerIds).toEqual(["a", "b"]);
  });

  it("respects a custom target score", () => {
    expect(evaluateGame(P, [{ scores: { a: 30, b: 1, c: 2 } }], 30).status).toBe("finished");
  });

  it("is running with no rounds and with no players", () => {
    expect(evaluateGame(P, []).status).toBe("running");
    expect(evaluateGame([], []).status).toBe("running");
  });
});

describe("isValidRoundPoints", () => {
  it.each([0, -8, 37, -100, 100])("accepts %d", (n) => {
    expect(isValidRoundPoints(n)).toBe(true);
  });
  it.each([101, -101, 1.5, Number.NaN, Infinity])("rejects %d", (n) => {
    expect(isValidRoundPoints(n)).toBe(false);
  });
});

describe("validateRound", () => {
  it("accepts one valid score per player", () => {
    expect(validateRound(P, { a: 1, b: -8, c: 0 })).toEqual({
      ok: true,
      scores: { a: 1, b: -8, c: 0 },
    });
  });
  it("rejects missing, unknown and invalid scores", () => {
    expect(validateRound(P, { a: 1, b: 2 })).toEqual({ ok: false, error: "missing_player" });
    expect(validateRound(P, { a: 1, b: 2, c: 3, d: 4 })).toEqual({ ok: false, error: "unknown_player" });
    expect(validateRound(P, { a: 1, b: 2, c: 500 })).toEqual({ ok: false, error: "invalid_points" });
  });
});
