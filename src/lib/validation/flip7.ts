import { z } from "zod";
import { FLIP7_MAX_ROUND_POINTS } from "@/lib/domain/flip7";

export const createFlip7GameSchema = z.object({
  groupId: z.uuid(),
  playerIds: z
    .array(z.uuid())
    .min(2, { error: "Wähle mindestens zwei Spieler." })
    .max(12, { error: "Es sind höchstens 12 Spieler möglich." })
    .refine((ids) => new Set(ids).size === ids.length, {
      error: "Ein Spieler wurde doppelt gewählt.",
    }),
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
