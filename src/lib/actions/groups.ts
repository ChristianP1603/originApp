"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser, requireGroup } from "@/lib/auth/dal";
import { canAdministerGroup } from "@/lib/auth/roles";
import {
  createGroupSchema,
  createInviteSchema,
  inviteTokenSchema,
  removeMemberSchema,
  renameGroupSchema,
  revokeInviteSchema,
  setMemberRoleSchema,
} from "@/lib/validation/groups";
import type { ActionState } from "./result";

export async function createGroupAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await getCurrentUser();
  const parsed = createGroupSchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_group", {
    p_name: parsed.data.name,
  });
  if (error || !data) return { error: "Die Gruppe konnte nicht erstellt werden." };

  redirect(`/g/${data}`);
}

export async function acceptInviteAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await getCurrentUser();
  const parsed = inviteTokenSchema.safeParse(formData.get("token"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_invite", {
    p_token: parsed.data,
  });
  if (error || !data) {
    return { error: "Die Einladung ist ungültig oder abgelaufen." };
  }

  redirect(`/g/${data}`);
}

export async function createInviteAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await getCurrentUser();
  const parsed = createInviteSchema.safeParse({
    groupId: formData.get("groupId"),
    validDays: formData.get("validDays") ?? undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const expiresAt = new Date(
    Date.now() + parsed.data.validDays * 24 * 60 * 60 * 1000,
  );

  const supabase = await createClient();
  // RLS only allows owners and admins of the group to insert.
  const { error } = await supabase.from("group_invites").insert({
    group_id: parsed.data.groupId,
    created_by: user.id,
    expires_at: expiresAt.toISOString(),
  });
  if (error) return { error: "Der Einladungslink konnte nicht erstellt werden." };

  revalidatePath(`/g/${parsed.data.groupId}/einstellungen`);
  return undefined;
}

export async function revokeInviteAction(formData: FormData): Promise<void> {
  await getCurrentUser();
  const parsed = revokeInviteSchema.safeParse({
    groupId: formData.get("groupId"),
    inviteId: formData.get("inviteId"),
  });
  if (!parsed.success) return;

  const supabase = await createClient();
  await supabase
    .from("group_invites")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", parsed.data.inviteId)
    .eq("group_id", parsed.data.groupId);

  revalidatePath(`/g/${parsed.data.groupId}/einstellungen`);
}

export async function removeMemberAction(formData: FormData): Promise<void> {
  await getCurrentUser();
  const parsed = removeMemberSchema.safeParse({
    groupId: formData.get("groupId"),
    userId: formData.get("userId"),
  });
  if (!parsed.success) return;

  const supabase = await createClient();
  // RLS: admins may remove plain members, anyone may remove themselves
  // (except the owner).
  await supabase
    .from("group_members")
    .delete()
    .eq("group_id", parsed.data.groupId)
    .eq("user_id", parsed.data.userId);

  revalidatePath(`/g/${parsed.data.groupId}/einstellungen`);
}

export async function setMemberRoleAction(formData: FormData): Promise<void> {
  await getCurrentUser();
  const parsed = setMemberRoleSchema.safeParse({
    groupId: formData.get("groupId"),
    userId: formData.get("userId"),
    role: formData.get("role"),
  });
  if (!parsed.success) return;

  const supabase = await createClient();
  // The RPC checks that the caller is the owner of the group.
  const { error } = await supabase.rpc("set_member_role", {
    p_group_id: parsed.data.groupId,
    p_user_id: parsed.data.userId,
    p_role: parsed.data.role,
  });
  if (error) console.error("set_member_role failed", error.code);

  revalidatePath(`/g/${parsed.data.groupId}`, "layout");
}

export async function leaveGroupAction(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  const parsed = removeMemberSchema.safeParse({
    groupId: formData.get("groupId"),
    userId: user.id,
  });
  if (!parsed.success) return;

  const supabase = await createClient();
  await supabase
    .from("group_members")
    .delete()
    .eq("group_id", parsed.data.groupId)
    .eq("user_id", user.id);

  redirect("/gruppen");
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function renameGroupAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = renameGroupSchema.safeParse({
    groupId: formData.get("groupId"),
    name: formData.get("name") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { role } = await requireGroup(parsed.data.groupId);
  if (!canAdministerGroup(role)) return { error: "Nur Besitzer und Admins können die Gruppe umbenennen." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("groups")
    .update({ name: parsed.data.name })
    .eq("id", parsed.data.groupId)
    .select("id");
  if (error || !data || data.length === 0) return { error: "Die Gruppe konnte nicht umbenannt werden." };

  revalidatePath(`/g/${parsed.data.groupId}`, "layout");
  revalidatePath("/gruppen");
  return undefined;
}
