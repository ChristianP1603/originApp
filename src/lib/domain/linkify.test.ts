import { describe, expect, it } from "vitest";
import { splitLinks } from "./linkify";

describe("splitLinks", () => {
  it("returns plain text unchanged", () => {
    expect(splitLinks("Hallo zusammen")).toEqual([{ type: "text", value: "Hallo zusammen" }]);
  });
  it("finds a link in the middle of a text", () => {
    expect(splitLinks("Unterkunft: https://www.booking.com/Share-RSvFT0 bitte ansehen")).toEqual([
      { type: "text", value: "Unterkunft: " },
      { type: "link", href: "https://www.booking.com/Share-RSvFT0", value: "https://www.booking.com/Share-RSvFT0" },
      { type: "text", value: " bitte ansehen" },
    ]);
  });
  it("does not include trailing punctuation", () => {
    const segments = splitLinks("Siehe https://example.com/a, danach (https://example.com/b).");
    const hrefs = segments.filter((s) => s.type === "link").map((s) => (s as { href: string }).href);
    expect(hrefs).toEqual(["https://example.com/a", "https://example.com/b"]);
  });
  it("ignores other schemes", () => {
    expect(splitLinks("javascript:alert(1) und ftp://x.de")).toEqual([
      { type: "text", value: "javascript:alert(1) und ftp://x.de" },
    ]);
  });
  it("handles a link at the start and end", () => {
    const s = splitLinks("https://a.de und https://b.de");
    expect(s.map((x) => x.type)).toEqual(["link", "text", "link"]);
  });
  it("returns nothing for empty text", () => {
    expect(splitLinks("")).toEqual([]);
  });
});
