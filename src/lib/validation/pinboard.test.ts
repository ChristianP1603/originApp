import { describe, expect, it } from "vitest";
import { createPollSchema, pinboardPostSchema, pinboardRefSchema, pollVoteSchema } from "./pinboard";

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

describe("createPollSchema", () => {
  const base = { groupId, question: " Wohin im Sommer? ", options: "Kroatien\nItalien\n\nKroatien", multiple: "on" };
  it("parses question, options and multiple choice", () => {
    const r = createPollSchema.parse(base);
    expect(r).toEqual({ groupId, question: "Wohin im Sommer?", options: ["Kroatien", "Italien"], multiple: true });
  });
  it("defaults to single choice", () => {
    expect(createPollSchema.parse({ ...base, multiple: undefined }).multiple).toBe(false);
  });
  it("needs 2 to 10 distinct options", () => {
    expect(createPollSchema.safeParse({ ...base, options: "Nur eine" }).success).toBe(false);
    expect(createPollSchema.safeParse({ ...base, options: "A\na" }).success).toBe(false);
    const eleven = Array.from({ length: 11 }, (_, i) => `O${i}`).join("\n");
    expect(createPollSchema.safeParse({ ...base, options: eleven }).success).toBe(false);
  });
  it("rejects a blank question and over-long options", () => {
    expect(createPollSchema.safeParse({ ...base, question: " " }).success).toBe(false);
    expect(createPollSchema.safeParse({ ...base, options: `A\n${"x".repeat(101)}` }).success).toBe(false);
  });
});

describe("pollVoteSchema", () => {
  it("parses the selection flag", () => {
    expect(pollVoteSchema.parse({ groupId, optionId: groupId, selected: "true" }).selected).toBe(true);
    expect(pollVoteSchema.parse({ groupId, optionId: groupId, selected: "false" }).selected).toBe(false);
    expect(pollVoteSchema.safeParse({ groupId, optionId: groupId, selected: "maybe" }).success).toBe(false);
  });
});
