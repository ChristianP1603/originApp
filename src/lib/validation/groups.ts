import { z } from "zod";

export const groupIdSchema = z.uuid({ error: "Ungültige Gruppe." });

export const createGroupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: "Bitte gib einen Namen ein." })
    .max(80, { error: "Der Name darf höchstens 80 Zeichen lang sein." }),
});

export const renameGroupSchema = createGroupSchema.extend({
  groupId: groupIdSchema,
});

export const inviteTokenSchema = z
  .string()
  .regex(/^[0-9a-f]{48}$/, { error: "Ungültiger Einladungslink." });

export const createInviteSchema = z.object({
  groupId: groupIdSchema,
  validDays: z.coerce.number().int().min(1).max(30).default(7),
});

export const revokeInviteSchema = z.object({
  groupId: groupIdSchema,
  inviteId: z.uuid(),
});

export const setMemberRoleSchema = z.object({
  groupId: groupIdSchema,
  userId: z.uuid(),
  role: z.enum(["member", "orga"]),
});

export const removeMemberSchema = z.object({
  groupId: groupIdSchema,
  userId: z.uuid(),
});
