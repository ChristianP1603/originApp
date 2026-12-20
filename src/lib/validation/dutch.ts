import { z } from "zod";
import { DUTCH_MAX_ROUND_POINTS, DUTCH_MIN_ROUND_POINTS } from "@/lib/domain/dutch";
import { createFlip7GameSchema, flip7GameRefSchema } from "./flip7";

/** Same player rules as Flip 7: 2 to 12 players, members and named guests. */
export const createDutchGameSchema = createFlip7GameSchema;
export const dutchGameRefSchema = flip7GameRefSchema;

/**
 * Points of one round as typed into a form field: a whole number, negative
 * values allowed. No decimals, exponent ("1e2") or hex ("0x1F"); a missing
 * value (null) is an error instead of silently becoming 0.
 */
export const dutchPointsSchema = z
  .string({ error: "Bitte gib gültige Punkte ein." })
  .trim()
  .regex(/^-?\d{1,3}$/, { error: "Bitte gib gültige Punkte (ganze Zahl) ein." })
  .transform(Number)
  .refine((n) => n <= DUTCH_MAX_ROUND_POINTS, {
    error: `Höchstens ${DUTCH_MAX_ROUND_POINTS} Punkte pro Runde.`,
  })
  .refine((n) => n >= DUTCH_MIN_ROUND_POINTS, {
    error: `Mindestens ${DUTCH_MIN_ROUND_POINTS} Punkte pro Runde.`,
  });
