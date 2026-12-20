"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireGroup } from "@/lib/auth/dal";
import { buildShares } from "@/lib/domain/expenses";
import { createClient } from "@/lib/supabase/server";
import {
  createExpenseSchema,
  createSettlementSchema,
  createTripSchema,
  deleteRefSchema,
  parseSplitValue,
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

export async function createExpenseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = createExpenseSchema.safeParse({
    groupId: formData.get("groupId"),
    tripId: optional(formData.get("tripId")),
    paidBy: formData.get("paidBy"),
    amountCents: formData.get("amount") ?? "",
    description: formData.get("description") ?? "",
    expenseDate: formData.get("expenseDate") ?? "",
    participantIds: formData.getAll("participantIds").map(String),
    splitMode: formData.get("splitMode") ?? "equal",
    category: formData.get("category") ?? "allgemein",
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  await requireGroup(d.groupId);

  const entries = d.participantIds.map((id) => ({
    id,
    value: parseSplitValue(d.splitMode, String(formData.get(`value_${id}`) ?? "")),
  }));
  if (entries.some((e) => e.value === null)) return { error: "Bitte prüfe die Werte der Aufteilung." };

  // Shares are computed here (pure, deterministic) and re-checked by the
  // database, which rejects anything that does not add up.
  const built = buildShares(
    d.splitMode,
    d.amountCents,
    entries.map((e) => ({ id: e.id, value: e.value as number })),
  );
  if ("error" in built) return { error: SPLIT_ERRORS[built.error] };
  const shares = built.shares;
  const ids = Object.keys(shares);

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_expense", {
    p_group_id: d.groupId,
    p_trip_id: d.tripId,
    p_paid_by: d.paidBy,
    p_amount_cents: d.amountCents,
    p_description: d.description,
    p_expense_date: d.expenseDate,
    p_user_ids: ids,
    p_amounts: ids.map((id) => shares[id]),
    p_category: d.category,
    p_note: d.note === "" ? null : d.note,
  });
  if (error) {
    return {
      error:
        error.code === "22023"
          ? "Die Auswahl der Personen ist ungültig."
          : "Die Ausgabe konnte nicht gespeichert werden.",
    };
  }

  revalidatePath(base(d.groupId), "layout");
  return undefined;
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
