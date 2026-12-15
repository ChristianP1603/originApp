import { describe, expect, it } from "vitest";
import {
  attendanceCounts,
  computeFlip7Stats,
  debtors,
  leaderboard,
  totalPaidByUser,
  type Flip7StatsGame,
} from "./stats";

const anna = { id: "p1", key: "u-anna", name: "Anna", isGuest: false };
const ben = { id: "p2", key: "u-ben", name: "Ben", isGuest: false };
const oma = { id: "p3", key: "guest:oma", name: "Oma", isGuest: true };

describe("computeFlip7Stats", () => {
  const game1: Flip7StatsGame = {
    players: [anna, ben],
    rounds: [{ scores: { p1: 120, p2: 40 } }, { scores: { p1: 90, p2: 70 } }],
    winnerIds: ["p1"],
    finished: true,
  };
  // Player ids differ per game; the key identifies the person.
  const game2: Flip7StatsGame = {
    players: [
      { ...anna, id: "q1" },
      { ...ben, id: "q2" },
      { ...oma, id: "q3" },
    ],
    rounds: [{ scores: { q1: 100, q2: 210, q3: 10 } }],
    winnerIds: ["q2"],
    finished: true,
  };

  it("counts games, wins and win rate per person across games", () => {
    const stats = computeFlip7Stats([game1, game2]);
    const byKey = Object.fromEntries(stats.map((s) => [s.key, s]));
    expect(byKey["u-anna"]).toMatchObject({ games: 2, wins: 1, winRate: 0.5 });
    expect(byKey["u-ben"]).toMatchObject({ games: 2, wins: 1, winRate: 0.5 });
    expect(byKey["guest:oma"]).toMatchObject({ games: 1, wins: 0, isGuest: true });
  });

  it("computes points, average per round and best round", () => {
    const anna1 = computeFlip7Stats([game1, game2]).find((s) => s.key === "u-anna")!;
    expect(anna1.rounds).toBe(3);
    expect(anna1.totalPoints).toBe(310);
    expect(anna1.averagePerRound).toBe(103.3);
    expect(anna1.bestRound).toBe(120);
  });

  it("counts every tied winner", () => {
    const tie: Flip7StatsGame = {
      players: [anna, ben],
      rounds: [{ scores: { p1: 200, p2: 200 } }],
      winnerIds: ["p1", "p2"],
      finished: true,
    };
    const stats = computeFlip7Stats([tie]);
    expect(stats.map((s) => s.wins)).toEqual([1, 1]);
  });

  it("ignores running games", () => {
    const running: Flip7StatsGame = { ...game1, winnerIds: [], finished: false };
    expect(computeFlip7Stats([running])).toEqual([]);
  });

  it("sorts by wins, then win rate, then name", () => {
    const stats = computeFlip7Stats([game1, game2]);
    expect(stats.map((s) => s.name)).toEqual(["Anna", "Ben", "Oma"]);
  });

  it("returns an empty list without games", () => {
    expect(computeFlip7Stats([])).toEqual([]);
  });
});

describe("leaderboard", () => {
  it("sorts descending, drops zeros, breaks ties by name and limits", () => {
    const board = leaderboard(
      [
        { key: "b", name: "Ben", value: 3 },
        { key: "a", name: "Anna", value: 3 },
        { key: "c", name: "Carla", value: 0 },
        { key: "d", name: "Dan", value: 5 },
      ],
      2,
    );
    expect(board.map((e) => e.name)).toEqual(["Dan", "Anna"]);
  });
});

describe("expense statistics", () => {
  it("sums what each user paid", () => {
    expect(
      totalPaidByUser([
        { paidBy: "a", amountCents: 1000 },
        { paidBy: "b", amountCents: 250 },
        { paidBy: "a", amountCents: 1 },
      ]),
    ).toEqual({ a: 1001, b: 250 });
  });

  it("lists debtors with the biggest debt first", () => {
    expect(debtors({ a: 500, b: -200, c: -700, d: 0, e: -200 })).toEqual([
      { userId: "c", debtCents: 700 },
      { userId: "b", debtCents: 200 },
      { userId: "e", debtCents: 200 },
    ]);
  });
});

describe("attendanceCounts", () => {
  it("counts only yes answers", () => {
    expect(
      attendanceCounts([
        { userId: "a", response: "yes" },
        { userId: "a", response: "yes" },
        { userId: "b", response: "maybe" },
        { userId: "c", response: "no" },
      ]),
    ).toEqual({ a: 2 });
  });
});
