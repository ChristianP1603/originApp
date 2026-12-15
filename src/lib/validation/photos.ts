import { z } from "zod";
import { parsePhotoPath } from "@/lib/domain/photos";

/** The storage path must lie in the folder of this group and event. */
export const registerPhotoSchema = z
  .object({
    groupId: z.uuid(),
    eventId: z.uuid(),
    path: z.string().max(200),
  })
  .refine(
    (v) => {
      const p = parsePhotoPath(v.path);
      return p !== null && p.groupId === v.groupId.toLowerCase() && p.eventId === v.eventId.toLowerCase();
    },
    { error: "Ungültiger Dateipfad.", path: ["path"] },
  );

export const photoRefSchema = z.object({
  groupId: z.uuid(),
  photoId: z.uuid(),
});

export const likeSchema = z.object({
  groupId: z.uuid(),
  photoId: z.uuid(),
  liked: z.enum(["true", "false"]).transform((v) => v === "true"),
});

export const coverSchema = z.object({
  groupId: z.uuid(),
  eventId: z.uuid(),
  // Empty value removes the cover photo.
  photoId: z.union([z.uuid(), z.literal("")]).transform((v) => (v === "" ? null : v)),
});
