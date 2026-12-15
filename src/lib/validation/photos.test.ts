import { describe, expect, it } from "vitest";
import { coverSchema, likeSchema, registerPhotoSchema } from "./photos";

const g = "11111111-1111-4111-8111-111111111111";
const e = "22222222-2222-4222-8222-222222222222";
const p = "33333333-3333-4333-8333-333333333333";

describe("registerPhotoSchema", () => {
  it("accepts a path in the folder of the group and event", () => {
    expect(registerPhotoSchema.safeParse({ groupId: g, eventId: e, path: `${g}/${e}/${p}.jpg` }).success).toBe(true);
  });
  it("rejects paths of another group or event and odd shapes", () => {
    const other = "44444444-4444-4444-8444-444444444444";
    expect(registerPhotoSchema.safeParse({ groupId: g, eventId: e, path: `${other}/${e}/${p}.jpg` }).success).toBe(false);
    expect(registerPhotoSchema.safeParse({ groupId: g, eventId: e, path: `${g}/${other}/${p}.jpg` }).success).toBe(false);
    expect(registerPhotoSchema.safeParse({ groupId: g, eventId: e, path: `${g}/${e}/../${p}.jpg` }).success).toBe(false);
    expect(registerPhotoSchema.safeParse({ groupId: g, eventId: e, path: "x" }).success).toBe(false);
  });
});

describe("likeSchema and coverSchema", () => {
  it("parses the like flag", () => {
    expect(likeSchema.parse({ groupId: g, photoId: p, liked: "true" }).liked).toBe(true);
    expect(likeSchema.safeParse({ groupId: g, photoId: p, liked: "x" }).success).toBe(false);
  });
  it("allows removing the cover photo with an empty value", () => {
    expect(coverSchema.parse({ groupId: g, eventId: e, photoId: "" }).photoId).toBeNull();
    expect(coverSchema.parse({ groupId: g, eventId: e, photoId: p }).photoId).toBe(p);
    expect(coverSchema.safeParse({ groupId: g, eventId: e, photoId: "nope" }).success).toBe(false);
  });
});
