import { z } from "zod";
import { FLIP7_MAX_ROUND_POINTS } from "@/lib/domain/flip7";

export const MAX_GUEST_NAME_LENGTH = 40;

const guestNameSchema = z
  .string()
  .trim()
  .min(1, { error: "Gastnamen dürfen nicht leer sein." })
  .max(MAX_GUEST_NAME_LENGTH, {
    error: `Gastnamen dürfen höchstens ${MAX_GUEST_NAME_LENGTH} Zeichen lang sein.`,
  });

export const createFlip7GameSchema = z
  .object({
    groupId: z.uuid(),
    memberIds: z.array(z.uuid()),
    guestNames: z.array(guestNameSchema),
  })
  .superRefine((value, ctx) => {
    const total = value.memberIds.length + value.guestNames.length;
    if (total < 2) {
      ctx.addIssue({ code: "custom", message: "Wähle mindestens zwei Spieler." });
    }
    if (total > 12) {
      ctx.addIssue({ code: "custom", message: "Es sind höchstens 12 Spieler möglich." });
    }
    if (new Set(value.memberIds).size !== value.memberIds.length) {
      ctx.addIssue({ code: "custom", message: "Ein Spieler wurde doppelt gewählt." });
    }
    const names = value.guestNames.map((n) => n.toLowerCase());
    if (new Set(names).size !== names.length) {
      ctx.addIssue({ code: "custom", message: "Gastnamen müssen eindeutig sein." });
    }
  });

export const flip7PointsSchema = z.coerce
  .number({ error: "Bitte gib gültige Punkte ein." })
  .int({ error: "Punkte müssen ganze Zahlen sein." })
  .min(0, { error: "Punkte dürfen nicht negativ sein." })
  .max(FLIP7_MAX_ROUND_POINTS, {
    error: `Höchstens ${FLIP7_MAX_ROUND_POINTS} Punkte pro Runde.`,
  });

export const flip7GameRefSchema = z.object({
  groupId: z.uuid(),
  gameId: z.uuid(),
});
