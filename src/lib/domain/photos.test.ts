import { describe, expect, it } from "vitest";
import { parsePhotoPath, photoPath, rankBestPhotos, scaledSize, thumbPath } from "./photos";

const g = "11111111-1111-4111-8111-111111111111";
const e = "22222222-2222-4222-8222-222222222222";
const p = "33333333-3333-4333-8333-333333333333";

describe("scaledSize", () => {
  it("keeps small images as they are", () => {
    expect(scaledSize(800, 600, 1600)).toEqual({ width: 800, height: 600 });
    expect(scaledSize(1600, 1200, 1600)).toEqual({ width: 1600, height: 1200 });
  });
  it("scales the longer edge down and keeps the aspect ratio", () => {
    expect(scaledSize(4032, 3024, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(scaledSize(3024, 4032, 1600)).toEqual({ width: 1200, height: 1600 });
  });
  it("never returns a zero edge for extreme ratios", () => {
    expect(scaledSize(10000, 1, 1600)).toEqual({ width: 1600, height: 1 });
  });
  it("handles empty sizes", () => {
    expect(scaledSize(0, 100, 1600)).toEqual({ width: 0, height: 0 });
  });
});

describe("photo paths", () => {
  it("builds and parses a path", () => {
    const path = photoPath(g, e, p);
    expect(path).toBe(`${g}/${e}/${p}.jpg`);
    expect(parsePhotoPath(path)).toEqual({ groupId: g, eventId: e, photoId: p });
  });
  it("derives the thumbnail path", () => {
    expect(thumbPath(`${g}/${e}/${p}.jpg`)).toBe(`${g}/${e}/${p}_t.jpg`);
  });
  it("rejects paths that could escape the folder or have other shapes", () => {
    expect(parsePhotoPath(`${g}/${e}/../${p}.jpg`)).toBeNull();
    expect(parsePhotoPath(`${g}/${e}/${p}.png`)).toBeNull();
    expect(parsePhotoPath(`${g}/${e}/${p}_t.jpg`)).toBeNull();
    expect(parsePhotoPath(`x/${e}/${p}.jpg`)).toBeNull();
    expect(parsePhotoPath(`${g}/${e}/${p}.jpg/extra`)).toBeNull();
  });
});

describe("rankBestPhotos", () => {
  const photos = [
    { id: "a", createdAt: "2026-12-01T10:00:00Z", likeCount: 2 },
    { id: "b", createdAt: "2026-12-02T10:00:00Z", likeCount: 1 },
    { id: "c", createdAt: "2026-12-03T10:00:00Z", likeCount: 1 },
    { id: "d", createdAt: "2026-12-04T10:00:00Z", likeCount: 0 },
  ];
  it("orders by likes, then newest, and drops photos without likes", () => {
    expect(rankBestPhotos(photos, 10).map((x) => x.id)).toEqual(["a", "c", "b"]);
  });
  it("respects the limit", () => {
    expect(rankBestPhotos(photos, 1).map((x) => x.id)).toEqual(["a"]);
    expect(rankBestPhotos(photos, 0)).toEqual([]);
  });
  it("does not change the input order", () => {
    const copy = [...photos];
    rankBestPhotos(photos, 10);
    expect(photos).toEqual(copy);
  });
  it("returns nothing without likes", () => {
    expect(rankBestPhotos(photos.map((p) => ({ ...p, likeCount: 0 })), 10)).toEqual([]);
  });
});
