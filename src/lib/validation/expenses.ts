import { z } from "zod";
import { MAX_AMOUNT_CENTS, parseEuroToCents, parsePercentToBasisPoints } from "@/lib/domain/money";

export const EXPENSE_CATEGORIES = [
  "allgemein",
  "essen",
  "unterkunft",
  "transport",
  "freizeit",
  "einkauf",
  "sonstiges",
] as const;

export const CATEGORY_LABEL: Record<(typeof EXPENSE_CATEGORIES)[number], string> = {
  allgemein: "Allgemein",
  essen: "Essen und Trinken",
  unterkunft: "Unterkunft",
  transport: "Transport",
  freizeit: "Freizeit",
  einkauf: "Einkauf",
  sonstiges: "Sonstiges",
};

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Bitte gib ein gültiges Datum an." })
  .refine((v) => {
    const d = new Date(`${v}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
  }, { error: "Bitte gib ein gültiges Datum an." });

/** Euro input such as "12,50"; zero, negative and oversized amounts are rejected. */
export const euroAmount = z
  .string()
  .transform((v, ctx) => {
    const cents = parseEuroToCents(v);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: "Bitte gib einen gültigen Betrag ein (z. B. 12,50)." });
      return z.NEVER;
    }
    if (cents <= 0) {
      ctx.addIssue({ code: "custom", message: "Der Betrag muss größer als 0 sein." });
      return z.NEVER;
    }
    return cents;
  });

const uuidList = z
  .array(z.uuid({ error: "Ungültige Auswahl." }))
  .min(1, { error: "Bitte wähle mindestens eine Person aus." })
  .max(50, { error: "Es sind höchstens 50 Personen möglich." })
  .transform((ids) => [...new Set(ids)]);

export const createTripSchema = z.object({
  groupId: z.uuid(),
  name: z
    .string()
    .trim()
    .min(1, { error: "Bitte gib einen Namen ein." })
    .max(80, { error: "Der Name darf höchstens 80 Zeichen lang sein." }),
  memberIds: uuidList,
});

export const createExpenseSchema = z.object({
  groupId: z.uuid(),
  tripId: z.uuid().nullable(),
  paidBy: z.uuid({ error: "Bitte wähle aus, wer bezahlt hat." }),
  amountCents: euroAmount,
  description: z
    .string()
    .trim()
    .min(1, { error: "Bitte gib eine Beschreibung ein." })
    .max(120, { error: "Die Beschreibung darf höchstens 120 Zeichen lang sein." }),
  expenseDate: isoDate,
  participantIds: uuidList,
  splitMode: z.enum(["equal", "exact", "percent", "shares"]),
  category: z.enum(EXPENSE_CATEGORIES),
  note: z
    .string()
    .max(500, { error: "Die Notiz darf höchstens 500 Zeichen lang sein." })
    .transform((v) => v.replace(/\r\n/g, "\n").trim()),
});

/** Parses one per-person input of the chosen split mode; null if invalid. */
export function parseSplitValue(mode: "equal" | "exact" | "percent" | "shares", raw: string): number | null {
  if (mode === "equal") return 0;
  if (mode === "exact") return raw.trim() === "" ? 0 : parseEuroToCents(raw);
  if (mode === "percent") return raw.trim() === "" ? 0 : parsePercentToBasisPoints(raw);
  if (!/^\d{1,4}$/.test(raw.trim())) return null;
  return Number(raw.trim());
}

const centsField = z
  .string()
  .regex(/^\d{1,9}$/, { error: "Ungültiger Betrag." })
  .transform(Number)
  .refine((n) => n > 0 && n <= MAX_AMOUNT_CENTS, { error: "Der Betrag muss größer als 0 sein." });

export const createSettlementSchema = z
  .object({
    groupId: z.uuid(),
    tripId: z.uuid().nullable(),
    fromUser: z.uuid(),
    toUser: z.uuid(),
    amountCents: centsField,
  })
  .refine((v) => v.fromUser !== v.toUser, { error: "Zahler und Empfänger müssen verschieden sein." });

export const deleteRefSchema = z.object({
  groupId: z.uuid(),
  id: z.uuid(),
});

export const updateExpenseSchema = createExpenseSchema.omit({ tripId: true }).extend({
  expenseId: z.uuid(),
});

export const updateTripSchema = createTripSchema.extend({ tripId: z.uuid() });

export const commentSchema = z.object({
  groupId: z.uuid(),
  expenseId: z.uuid(),
  body: z
    .string()
    .transform((v) => v.replace(/\r\n/g, "\n").trim())
    .pipe(
      z
        .string()
        .min(1, { error: "Bitte gib einen Kommentar ein." })
        .max(500, { error: "Der Kommentar darf höchstens 500 Zeichen lang sein." }),
    ),
});
