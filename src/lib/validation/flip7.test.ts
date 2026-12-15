import { describe, expect, it } from "vitest";
import { createFlip7GameSchema, flip7PointsSchema } from "./flip7";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("flip7PointsSchema", () => {
  it.each([["0", 0], ["25", 25], [" 63 ", 63], ["500", 500]])(
    "accepts %j",
    (input, expected) => {
      expect(flip7PointsSchema.parse(input)).toBe(expected);
    },
  );

  it.each(["-1", "1.5", "501", "abc", "1e3x"])("rejects %j", (input) => {
    expect(flip7PointsSchema.safeParse(input).success).toBe(false);
  });
});

describe("createFlip7GameSchema", () => {
  it("accepts two to twelve distinct players", () => {
    const r = createFlip7GameSchema.safeParse({
      groupId: id(100),
      playerIds: [id(1), id(2)],
    });
    expect(r.success).toBe(true);
  });

  it("rejects one player and duplicates", () => {
    expect(
      createFlip7GameSchema.safeParse({ groupId: id(100), playerIds: [id(1)] })
        .success,
    ).toBe(false);
    expect(
      createFlip7GameSchema.safeParse({
        groupId: id(100),
        playerIds: [id(1), id(1)],
      }).success,
    ).toBe(false);
  });

  it("rejects more than twelve players", () => {
    const playerIds = Array.from({ length: 13 }, (_, i) => id(i + 1));
    expect(
      createFlip7GameSchema.safeParse({ groupId: id(100), playerIds }).success,
    ).toBe(false);
  });
});
