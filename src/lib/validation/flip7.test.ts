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

  it.each(["--1", "-101", "1.5", "501", "abc", "1e3x"])("rejects %j", (input) => {
    expect(flip7PointsSchema.safeParse(input).success).toBe(false);
  });
});

describe("createFlip7GameSchema", () => {
  const groupId = id(100);

  it("accepts members and guests together", () => {
    const r = createFlip7GameSchema.safeParse({
      groupId,
      memberIds: [id(1)],
      guestNames: ["  Oma Gerda "],
    });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.guestNames).toEqual(["Oma Gerda"]);
  });

  it("needs at least two players in total", () => {
    expect(
      createFlip7GameSchema.safeParse({ groupId, memberIds: [id(1)], guestNames: [] })
        .success,
    ).toBe(false);
    expect(
      createFlip7GameSchema.safeParse({ groupId, memberIds: [], guestNames: ["A", "B"] })
        .success,
    ).toBe(true);
  });

  it("rejects duplicate members and duplicate guest names (case-insensitive)", () => {
    expect(
      createFlip7GameSchema.safeParse({
        groupId,
        memberIds: [id(1), id(1)],
        guestNames: [],
      }).success,
    ).toBe(false);
    expect(
      createFlip7GameSchema.safeParse({
        groupId,
        memberIds: [id(1)],
        guestNames: ["Oma", "oma"],
      }).success,
    ).toBe(false);
  });

  it("rejects blank or too long guest names", () => {
    expect(
      createFlip7GameSchema.safeParse({ groupId, memberIds: [id(1)], guestNames: ["  "] })
        .success,
    ).toBe(false);
    expect(
      createFlip7GameSchema.safeParse({
        groupId,
        memberIds: [id(1)],
        guestNames: ["x".repeat(41)],
      }).success,
    ).toBe(false);
  });

  it("rejects more than twelve players in total", () => {
    const memberIds = Array.from({ length: 10 }, (_, i) => id(i + 1));
    expect(
      createFlip7GameSchema.safeParse({ groupId, memberIds, guestNames: ["A", "B", "C"] })
        .success,
    ).toBe(false);
  });
});
