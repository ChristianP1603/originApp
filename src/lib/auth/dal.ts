import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = {
  id: string;
  displayName: string;
  avatarUrl: string | null;
};

/**
 * Returns the signed-in user or redirects to the login page.
 * Memoised per request, so layouts and pages can call it freely.
 */
const getUserId = cache(async (): Promise<string> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) redirect("/login");
  return userId;
});

export const getCurrentUser = cache(async (): Promise<CurrentUser> => {
  const userId = await getUserId();
  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url")
    .eq("id", userId)
    .single();

  if (!profile) redirect("/login");

  return {
    id: profile.id,
    displayName: profile.display_name,
    avatarUrl: profile.avatar_url,
  };
});

export type { GroupRole } from "./roles";
import type { GroupRole } from "./roles";

export type GroupContext = {
  group: { id: string; name: string };
  role: GroupRole;
  user: CurrentUser;
};

/**
 * Loads a group the current user belongs to, or 404s. RLS already hides
 * groups of which the user is not a member; this makes the result explicit.
 */
export const requireGroup = cache(
  async (groupId: string): Promise<GroupContext> => {
    const userId = await getUserId();
    if (!isUuid(groupId)) notFound();

    // Profile and membership do not depend on each other: one round trip.
    const supabase = await createClient();
    const [user, { data }] = await Promise.all([
      getCurrentUser(),
      supabase
        .from("group_members")
        .select("role, groups!inner(id, name)")
        .eq("group_id", groupId)
        .eq("user_id", userId)
        .maybeSingle(),
    ]);

    if (!data) notFound();

    return {
      group: { id: data.groups.id, name: data.groups.name },
      role: data.role,
      user,
    };
  },
);

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}
