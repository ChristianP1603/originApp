import { describe, expect, it } from "vitest";
import {
  createGroupSchema,
  createInviteSchema,
  inviteTokenSchema,
} from "./groups";

describe("createGroupSchema", () => {
  it("trims the name", () => {
    expect(createGroupSchema.parse({ name: "  Originals " }).name).toBe(
      "Originals",
    );
  });

  it.each(["", "   ", "x".repeat(81)])("rejects %j", (name) => {
    expect(createGroupSchema.safeParse({ name }).success).toBe(false);
  });

  it("accepts exactly 80 characters", () => {
    expect(createGroupSchema.safeParse({ name: "x".repeat(80) }).success).toBe(
      true,
    );
  });
});

describe("inviteTokenSchema", () => {
  it("accepts 48 lowercase hex characters", () => {
    expect(inviteTokenSchema.safeParse("a".repeat(48)).success).toBe(true);
  });

  it.each(["", "A".repeat(48), "a".repeat(47), "g".repeat(48), "../etc"])(
    "rejects %j",
    (token) => {
      expect(inviteTokenSchema.safeParse(token).success).toBe(false);
    },
  );
});

describe("createInviteSchema", () => {
  const groupId = "6b1d1f8e-3b0a-4a62-9f3e-1c2d3e4f5a6b";

  it("defaults to 7 days", () => {
    expect(createInviteSchema.parse({ groupId }).validDays).toBe(7);
  });

  it.each([0, 31, 1.5, -1])("rejects %d days", (validDays) => {
    expect(createInviteSchema.safeParse({ groupId, validDays }).success).toBe(
      false,
    );
  });
});
