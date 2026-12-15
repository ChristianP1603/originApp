import { describe, expect, it } from "vitest";
import { isPublicPath, safeNextPath } from "./paths";

describe("safeNextPath", () => {
  it("keeps same-origin relative paths with query", () => {
    expect(safeNextPath("/g/abc/flip7?x=1")).toBe("/g/abc/flip7?x=1");
  });

  it.each([
    [null],
    [undefined],
    [""],
    ["https://evil.example"],
    ["//evil.example"],
    ["/\\evil.example"],
    ["\\\\evil.example"],
    ["javascript:alert(1)"],
    ["/foo\\bar"],
    ["/foo\nbar"],
    ["/\tevil.example"],
    ["relative/path"],
    ["/" + "a".repeat(600)],
  ])("falls back to the default for %j", (input) => {
    expect(safeNextPath(input)).toBe("/gruppen");
  });

  it("does not redirect back to the login page", () => {
    expect(safeNextPath("/login")).toBe("/gruppen");
    expect(safeNextPath("/auth/callback?code=1")).toBe("/gruppen");
  });

  it("normalises dot segments without leaving the origin", () => {
    expect(safeNextPath("/a/../../b")).toBe("/b");
  });
});

describe("isPublicPath", () => {
  it("matches exact paths and sub paths only", () => {
    expect(isPublicPath("/login")).toBe(true);
    expect(isPublicPath("/auth/callback")).toBe(true);
    expect(isPublicPath("/kalender/abc")).toBe(true);
    expect(isPublicPath("/kalenderx")).toBe(false);
    expect(isPublicPath("/loginx")).toBe(false);
    expect(isPublicPath("/gruppen")).toBe(false);
    expect(isPublicPath("/")).toBe(false);
  });
});
