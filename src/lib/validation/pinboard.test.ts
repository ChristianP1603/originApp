import { describe, expect, it } from "vitest";
import { pinboardPostSchema, pinboardRefSchema } from "./pinboard";

const groupId = "11111111-1111-4111-8111-111111111111";

describe("pinboardPostSchema", () => {
  it("trims the title and normalises line breaks", () => {
    const r = pinboardPostSchema.parse({ groupId, title: "  Skitrip ", body: "a\r\nb \n" });
    expect(r).toEqual({ groupId, title: "Skitrip", body: "a\nb" });
  });
  it("allows an empty text", () => {
    expect(pinboardPostSchema.parse({ groupId, title: "Hallo", body: "" }).body).toBe("");
  });
  it("rejects a blank or too long title and a too long text", () => {
    expect(pinboardPostSchema.safeParse({ groupId, title: "   ", body: "" }).success).toBe(false);
    expect(pinboardPostSchema.safeParse({ groupId, title: "x".repeat(121), body: "" }).success).toBe(false);
    expect(pinboardPostSchema.safeParse({ groupId, title: "x", body: "y".repeat(5001) }).success).toBe(false);
  });
  it("rejects an invalid group id", () => {
    expect(pinboardPostSchema.safeParse({ groupId: "nope", title: "x", body: "" }).success).toBe(false);
  });
});

describe("pinboardRefSchema", () => {
  it("needs two uuids", () => {
    expect(pinboardRefSchema.safeParse({ groupId, postId: groupId }).success).toBe(true);
    expect(pinboardRefSchema.safeParse({ groupId, postId: "x" }).success).toBe(false);
  });
});
