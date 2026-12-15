import { z } from "zod";

export const pinboardPostSchema = z.object({
  groupId: z.uuid(),
  title: z
    .string()
    .trim()
    .min(1, { error: "Bitte gib eine Überschrift ein." })
    .max(120, { error: "Die Überschrift darf höchstens 120 Zeichen lang sein." }),
  body: z
    .string()
    .max(5000, { error: "Der Text darf höchstens 5000 Zeichen lang sein." })
    .transform((v) => v.replace(/\r\n/g, "\n").trim()),
});

export const pinboardRefSchema = z.object({
  groupId: z.uuid(),
  postId: z.uuid(),
});
