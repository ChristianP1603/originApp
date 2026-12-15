import { z } from "zod";
import { isValidDateRange, parseIsoDate } from "@/lib/domain/events";

const isoDate = z
  .string()
  .refine((v) => parseIsoDate(v) !== null, { error: "Bitte gib ein gültiges Datum ein." });

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, { error: message })
    .transform((v) => (v === "" ? null : v));

/** Only http(s) links; blocks javascript:, data: and similar schemes. */
const optionalUrl = z
  .string()
  .trim()
  .max(2048, { error: "Der Link ist zu lang." })
  .transform((v) => (v === "" ? null : v))
  .refine(
    (v) => {
      if (v === null) return true;
      try {
        const u = new URL(v);
        return u.protocol === "https:" || u.protocol === "http:";
      } catch {
        return false;
      }
    },
    { error: "Bitte gib einen gültigen Link mit http:// oder https:// an." },
  );

export const eventFormSchema = z
  .object({
    groupId: z.uuid(),
    title: z
      .string()
      .trim()
      .min(1, { error: "Bitte gib einen Titel ein." })
      .max(120, { error: "Der Titel darf höchstens 120 Zeichen lang sein." }),
    description: z
      .string()
      .max(5000, { error: "Die Beschreibung darf höchstens 5000 Zeichen lang sein." })
      .transform((v) => v.replace(/\r\n/g, "\n").trim()),
    locationText: optionalText(200, "Der Ort darf höchstens 200 Zeichen lang sein."),
    locationUrl: optionalUrl,
    // "fixed": dates are known. "poll": the date is decided by a vote.
    dateMode: z.enum(["fixed", "poll"]),
    startDate: z.string(),
    endDate: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.dateMode === "fixed") {
      if (!isValidDateRange(v.startDate, v.endDate || v.startDate)) {
        ctx.addIssue({
          code: "custom",
          path: ["startDate"],
          message: "Das Enddatum darf nicht vor dem Startdatum liegen.",
        });
      }
    }
  })
  .transform((v) => ({
    ...v,
    startDate: v.dateMode === "fixed" ? v.startDate : null,
    endDate: v.dateMode === "fixed" ? v.endDate || v.startDate : null,
    status: (v.dateMode === "fixed" ? "confirmed" : "planning") as
      | "confirmed"
      | "planning",
  }));

export const dateOptionSchema = z
  .object({
    groupId: z.uuid(),
    eventId: z.uuid(),
    startDate: isoDate,
    endDate: z.string(),
  })
  .superRefine((v, ctx) => {
    if (!isValidDateRange(v.startDate, v.endDate || v.startDate)) {
      ctx.addIssue({
        code: "custom",
        path: ["startDate"],
        message: "Das Enddatum darf nicht vor dem Startdatum liegen.",
      });
    }
  })
  .transform((v) => ({ ...v, endDate: v.endDate || v.startDate }));

export const programItemSchema = z.object({
  groupId: z.uuid(),
  eventId: z.uuid(),
  day: isoDate,
  title: z
    .string()
    .trim()
    .min(1, { error: "Bitte gib einen Titel ein." })
    .max(200, { error: "Der Titel darf höchstens 200 Zeichen lang sein." }),
  description: z
    .string()
    .trim()
    .max(2000, { error: "Die Beschreibung darf höchstens 2000 Zeichen lang sein." }),
  isAlternative: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
});

export const responseSchema = z.enum(["yes", "maybe", "no"]);

export const rsvpSchema = z.object({
  groupId: z.uuid(),
  eventId: z.uuid(),
  response: responseSchema,
});

export const voteSchema = z.object({
  groupId: z.uuid(),
  eventId: z.uuid(),
  optionId: z.uuid(),
  response: responseSchema,
});

export const commentSchema = z.object({
  groupId: z.uuid(),
  eventId: z.uuid(),
  body: z
    .string()
    .trim()
    .min(1, { error: "Bitte schreibe etwas." })
    .max(2000, { error: "Der Kommentar darf höchstens 2000 Zeichen lang sein." }),
});

export const eventRefSchema = z.object({ groupId: z.uuid(), eventId: z.uuid() });
export const idRefSchema = z.object({
  groupId: z.uuid(),
  eventId: z.uuid(),
  id: z.uuid(),
});
