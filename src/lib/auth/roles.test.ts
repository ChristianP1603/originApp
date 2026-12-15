import { describe, expect, it } from "vitest";
import { canAdministerGroup, canAssignRoles, canManageEvents } from "./roles";

describe("roles", () => {
  it("lets owner, orga and admin manage events but not members", () => {
    expect(canManageEvents("owner")).toBe(true);
    expect(canManageEvents("orga")).toBe(true);
    expect(canManageEvents("admin")).toBe(true);
    expect(canManageEvents("member")).toBe(false);
  });
  it("keeps invites and member removal with owner/admin", () => {
    expect(canAdministerGroup("owner")).toBe(true);
    expect(canAdministerGroup("admin")).toBe(true);
    expect(canAdministerGroup("orga")).toBe(false);
    expect(canAdministerGroup("member")).toBe(false);
  });
  it("lets only the owner assign roles", () => {
    expect(canAssignRoles("owner")).toBe(true);
    for (const r of ["admin", "orga", "member"] as const) expect(canAssignRoles(r)).toBe(false);
  });
});
