import { z } from "zod";
import { parseOptionLines } from "@/lib/domain/polls";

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

export const createPollSchema = z
  .object({
    groupId: z.uuid(),
    question: z
      .string()
      .trim()
      .min(1, { error: "Bitte gib eine Frage ein." })
      .max(200, { error: "Die Frage darf höchstens 200 Zeichen lang sein." }),
    // One option per line.
    options: z.string().max(2000, { error: "Die Antworten sind zu lang." }),
    multiple: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
  })
  .transform((v, ctx) => {
    const options = parseOptionLines(v.options);
    if (options.length < 2 || options.length > 10) {
      ctx.addIssue({ code: "custom", path: ["options"], message: "Bitte gib 2 bis 10 Antworten an, eine pro Zeile." });
      return z.NEVER;
    }
    if (options.some((o) => o.length > 100)) {
      ctx.addIssue({ code: "custom", path: ["options"], message: "Eine Antwort darf höchstens 100 Zeichen lang sein." });
      return z.NEVER;
    }
    return { groupId: v.groupId, question: v.question, multiple: v.multiple, options };
  });

export const pollRefSchema = z.object({
  groupId: z.uuid(),
  pollId: z.uuid(),
});

export const pollVoteSchema = z.object({
  groupId: z.uuid(),
  optionId: z.uuid(),
  selected: z.enum(["true", "false"]).transform((v) => v === "true"),
});
