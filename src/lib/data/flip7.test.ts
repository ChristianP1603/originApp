import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

import { buildGame } from "./flip7";

const players = [
  { id: "a", name: "Anna", isGuest: false },
  { id: "b", name: "Oma", isGuest: true },
];

describe("buildGame", () => {
  it("groups scores into ordered rounds and evaluates the game", () => {
    const game = buildGame({
      id: "g",
      groupId: "grp",
      targetScore: 200,
      createdAt: "2026-12-15T00:00:00Z",
      players,
      scores: [
        { round_number: 2, player_id: "a", points: 170 },
        { round_number: 1, player_id: "a", points: 30 },
        { round_number: 1, player_id: "b", points: 40 },
        { round_number: 2, player_id: "b", points: 10 },
      ],
    });

    expect(game.rounds).toEqual([
      { scores: { a: 30, b: 40 } },
      { scores: { a: 170, b: 10 } },
    ]);
    expect(game.result).toMatchObject({ status: "finished", winnerIds: ["a"] });
  });

  it("is running without scores", () => {
    const game = buildGame({
      id: "g",
      groupId: "grp",
      targetScore: 200,
      createdAt: "2026-12-15T00:00:00Z",
      players,
      scores: [],
    });
    expect(game.rounds).toEqual([]);
    expect(game.result.status).toBe("running");
  });
});
