"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireGroup } from "@/lib/auth/dal";
import { buildShares } from "@/lib/domain/expenses";
import { createClient } from "@/lib/supabase/server";
import {
  commentSchema,
  createExpenseSchema,
  createSettlementSchema,
  createTripSchema,
  deleteRefSchema,
  euroAmount,
  parseSplitValue,
  updateExpenseSchema,
  updateTripSchema,
} from "@/lib/validation/expenses";
import type { ActionState } from "./result";

const base = (groupId: string) => `/g/${groupId}/ausgaben`;
const SPLIT_ERRORS = {
  no_participants: "Bitte wähle mindestens eine Person aus.",
  invalid_value: "Bitte prüfe die Werte der Aufteilung.",
  exact_mismatch: "Die Einzelbeträge ergeben nicht den Gesamtbetrag.",
  percent_mismatch: "Die Prozentwerte müssen zusammen genau 100 % ergeben.",
  zero_weights: "Mindestens ein Anteil muss größer als 0 sein.",
} as const;
const optional = (v: FormDataEntryValue | null) => (v ? String(v) : null);

export async function createTripAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = createTripSchema.safeParse({
    groupId: formData.get("groupId"),
    name: formData.get("name") ?? "",
    memberIds: formData.getAll("memberIds").map(String),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  await requireGroup(parsed.data.groupId);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_trip", {
    p_group_id: parsed.data.groupId,
    p_name: parsed.data.name,
    p_member_ids: parsed.data.memberIds,
  });
  if (error || !data) return { error: "Der Urlaub konnte nicht angelegt werden." };

  revalidatePath(base(parsed.data.groupId));
  redirect(`${base(parsed.data.groupId)}/urlaub/${data}`);
}

type ExpenseFields = {
  paidBy: string;
  amountCents: number;
  description: string;
  expenseDate: string;
  participantIds: string[];
  splitMode: "equal" | "exact" | "percent" | "shares";
  category: string;
  note: string;
};

function rawExpenseFields(formData: FormData) {
  return {
    paidBy: formData.get("paidBy"),
    amountCents: formData.get("amount") ?? "",
    description: formData.get("description") ?? "",
    expenseDate: formData.get("expenseDate") ?? "",
    participantIds: formData.getAll("participantIds").map(String),
    splitMode: formData.get("splitMode") ?? "equal",
    category: formData.get("category") ?? "allgemein",
    note: formData.get("note") ?? "",
  };
}

/**
 * Computes the shares (pure, deterministic) from the validated fields. The
 * database re-checks that they add up and rejects anything else.
 */
function buildExpenseShares(d: ExpenseFields, formData: FormData) {
  const entries = d.participantIds.map((id) => ({
    id,
    value: parseSplitValue(d.splitMode, String(formData.get(`value_${id}`) ?? "")),
  }));
  if (entries.some((e) => e.value === null)) return { error: "Bitte prüfe die Werte der Aufteilung." };
  const built = buildShares(
    d.splitMode,
    d.amountCents,
    entries.map((e) => ({ id: e.id, value: e.value as number })),
  );
  if ("error" in built) return { error: SPLIT_ERRORS[built.error] };
  const ids = Object.keys(built.shares);
  return { ids, amounts: ids.map((id) => built.shares[id]) };
}

const rpcError = (code?: string, fallback = "Die Ausgabe konnte nicht gespeichert werden.") =>
  code === "22023"
    ? "Die Auswahl der Personen ist ungültig."
    : code === "42501"
      ? "Dazu fehlt dir die Berechtigung."
      : fallback;

export async function createExpenseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = createExpenseSchema.safeParse({
    groupId: formData.get("groupId"),
    tripId: optional(formData.get("tripId")),
    ...rawExpenseFields(formData),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  await requireGroup(d.groupId);
  const shares = buildExpenseShares(d, formData);
  if ("error" in shares) return { error: shares.error };

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_expense", {
    p_group_id: d.groupId,
    p_trip_id: d.tripId,
    p_paid_by: d.paidBy,
    p_amount_cents: d.amountCents,
    p_description: d.description,
    p_expense_date: d.expenseDate,
    p_user_ids: shares.ids,
    p_amounts: shares.amounts,
    p_category: d.category,
    p_note: d.note === "" ? null : d.note,
  });
  if (error) return { error: rpcError(error.code) };

  revalidatePath(base(d.groupId), "layout");
  return undefined;
}

export async function updateExpenseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = updateExpenseSchema.safeParse({
    groupId: formData.get("groupId"),
    expenseId: formData.get("expenseId"),
    ...rawExpenseFields(formData),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  await requireGroup(d.groupId);
  const shares = buildExpenseShares(d, formData);
  if ("error" in shares) return { error: shares.error };

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_expense", {
    p_expense_id: d.expenseId,
    p_paid_by: d.paidBy,
    p_amount_cents: d.amountCents,
    p_description: d.description,
    p_expense_date: d.expenseDate,
    p_user_ids: shares.ids,
    p_amounts: shares.amounts,
    p_category: d.category,
    p_note: d.note === "" ? null : d.note,
  });
  if (error) return { error: rpcError(error.code) };

  revalidatePath(base(d.groupId), "layout");
  redirect(base(d.groupId));
}

export async function updateTripAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = updateTripSchema.safeParse({
    groupId: formData.get("groupId"),
    tripId: formData.get("tripId"),
    name: formData.get("name") ?? "",
    memberIds: formData.getAll("memberIds").map(String),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  await requireGroup(d.groupId);
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_trip", {
    p_trip_id: d.tripId,
    p_name: d.name,
    p_member_ids: d.memberIds,
  });
  if (error) {
    return {
      error:
        error.code === "22023"
          ? "Eine Person kann nicht entfernt werden, solange sie in Ausgaben oder Zahlungen des Urlaubs vorkommt."
          : rpcError(error.code, "Der Urlaub konnte nicht gespeichert werden."),
    };
  }

  revalidatePath(base(d.groupId), "layout");
  redirect(`${base(d.groupId)}/urlaub/${d.tripId}`);
}

export async function createSettlementAction(formData: FormData): Promise<void> {
  const parsed = createSettlementSchema.safeParse({
    groupId: formData.get("groupId"),
    tripId: optional(formData.get("tripId")),
    fromUser: formData.get("fromUser"),
    toUser: formData.get("toUser"),
    amountCents: formData.get("amountCents"),
  });
  if (!parsed.success) return;
  const d = parsed.data;

  await requireGroup(d.groupId);
  const supabase = await createClient();
  await supabase.rpc("create_settlement", {
    p_group_id: d.groupId,
    p_trip_id: d.tripId,
    p_from_user: d.fromUser,
    p_to_user: d.toUser,
    p_amount_cents: d.amountCents,
  });
  revalidatePath(base(d.groupId), "layout");
}

/**
 * Manual payment entry for the signed-in person: either "I paid X" or
 * "I received money from X". Other people's payments need an organiser and
 * use the per-suggestion button instead.
 */
export async function recordSettlementAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const amount = euroAmount.safeParse(String(formData.get("amount") ?? ""));
  if (!amount.success) return { error: amount.error.issues[0].message };
  const direction = formData.get("direction") === "received" ? "received" : "paid";
  const other = String(formData.get("otherUser") ?? "");
  const groupId = String(formData.get("groupId") ?? "");

  const { user } = await requireGroup(groupId);
  const parsed = createSettlementSchema.safeParse({
    groupId,
    tripId: optional(formData.get("tripId")),
    fromUser: direction === "paid" ? user.id : other,
    toUser: direction === "paid" ? other : user.id,
    amountCents: String(amount.data),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_settlement", {
    p_group_id: d.groupId,
    p_trip_id: d.tripId,
    p_from_user: d.fromUser,
    p_to_user: d.toUser,
    p_amount_cents: d.amountCents,
  });
  if (error) return { error: "Die Zahlung konnte nicht gespeichert werden." };
  revalidatePath(base(d.groupId), "layout");
  return { ok: true };
}

async function deleteRow(
  table: "expenses" | "settlements" | "trips",
  formData: FormData,
): Promise<string | null> {
  const ref = deleteRefSchema.safeParse({
    groupId: formData.get("groupId"),
    id: formData.get("id"),
  });
  if (!ref.success) return null;
  await requireGroup(ref.data.groupId);
  const supabase = await createClient();
  // RLS only lets the creator or an organiser delete.
  await supabase.from(table).delete().eq("id", ref.data.id).eq("group_id", ref.data.groupId);
  revalidatePath(base(ref.data.groupId), "layout");
  return ref.data.groupId;
}

export async function deleteExpenseAction(formData: FormData): Promise<void> {
  await deleteRow("expenses", formData);
}

export async function deleteSettlementAction(formData: FormData): Promise<void> {
  await deleteRow("settlements", formData);
}

export async function deleteTripAction(formData: FormData): Promise<void> {
  const groupId = await deleteRow("trips", formData);
  if (groupId) redirect(base(groupId));
}

export async function addCommentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = commentSchema.safeParse({
    groupId: formData.get("groupId"),
    expenseId: formData.get("expenseId"),
    body: formData.get("body") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  await requireGroup(parsed.data.groupId);
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_expense_comment", {
    p_expense_id: parsed.data.expenseId,
    p_body: parsed.data.body,
  });
  if (error) return { error: "Der Kommentar konnte nicht gespeichert werden." };

  revalidatePath(base(parsed.data.groupId), "layout");
  return undefined;
}

export async function deleteCommentAction(formData: FormData): Promise<void> {
  const ref = deleteRefSchema.safeParse({
    groupId: formData.get("groupId"),
    id: formData.get("id"),
  });
  if (!ref.success) return;
  await requireGroup(ref.data.groupId);
  const supabase = await createClient();
  // RLS only lets the author or an organiser delete.
  await supabase.from("expense_comments").delete().eq("id", ref.data.id).eq("group_id", ref.data.groupId);
  revalidatePath(base(ref.data.groupId), "layout");
}
