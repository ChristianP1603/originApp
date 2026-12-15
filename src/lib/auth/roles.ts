export type GroupRole = "owner" | "admin" | "member" | "orga";

export const ROLE_LABEL: Record<GroupRole, string> = {
  owner: "Besitzer",
  admin: "Admin",
  orga: "Orga",
  member: "Mitglied",
};

/** Event management: create, edit, delete, program, date polls, moderation. */
export function canManageEvents(role: GroupRole): boolean {
  return role === "owner" || role === "orga" || role === "admin";
}

/** Invites and removal of plain members. */
export function canAdministerGroup(role: GroupRole): boolean {
  return role === "owner" || role === "admin";
}

/** Only the owner assigns roles. */
export function canAssignRoles(role: GroupRole): boolean {
  return role === "owner";
}
