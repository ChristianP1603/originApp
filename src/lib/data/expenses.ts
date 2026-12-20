import "server-only";
import {
  computeBalances,
  pairwiseDebts,
  type Debt,
  suggestTransfers,
  type ExpenseInput,
  type SettlementInput,
  type Transfer,
} from "@/lib/domain/expenses";
import { createClient } from "@/lib/supabase/server";

export type ExpenseRow = {
  id: string;
  tripId: string | null;
  paidBy: string;
  amountCents: number;
  description: string;
  expenseDate: string;
  category: string;
  note: string | null;
  createdBy: string;
  needsReview: boolean;
  shares: Record<string, number>;
};

export type SettlementRow = SettlementInput & { id: string; tripId: string | null; createdBy: string; createdAt: string };

export type TripRow = { id: string; name: string; createdBy: string; memberIds: string[] };

export type ExpenseOverview = {
  /** Number of comments per expense id. */
  commentCounts: Record<string, number>;
  members: { id: string; name: string }[];
  trips: TripRow[];
  expenses: ExpenseRow[];
  settlements: SettlementRow[];
  balances: Record<string, number>;
  transfers: Transfer[];
  /** Direct debts between two people (not simplified). */
  debts: Debt[];
};

/**
 * Loads everything for the group (tripId null) or for a single trip. Balances
 * are computed from expenses and settlements, never stored.
 */
export async function loadExpenseOverview(groupId: string, tripId: string | null): Promise<ExpenseOverview> {
  const supabase = await createClient();
  const [members, trips, tripMembers, expenses, shares, settlements, comments] = await Promise.all([
    supabase
      .from("group_members")
      .select("user_id, profiles!inner(display_name)")
      .eq("group_id", groupId)
      .order("joined_at", { ascending: true }),
    supabase.from("trips").select("id, name, created_by").eq("group_id", groupId).order("created_at", { ascending: false }),
    supabase.from("trip_members").select("trip_id, user_id").eq("group_id", groupId),
    supabase
      .from("expenses")
      .select("id, trip_id, paid_by, amount_cents, description, expense_date, category, note, created_by, needs_review")
      .eq("group_id", groupId)
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.from("expense_shares").select("expense_id, user_id, share_cents").eq("group_id", groupId),
    supabase
      .from("settlements")
      .select("id, trip_id, from_user, to_user, amount_cents, created_by, created_at")
      .eq("group_id", groupId)
      .order("created_at", { ascending: false }),
    supabase.from("expense_comments").select("expense_id").eq("group_id", groupId),
  ]);

  const commentCounts: Record<string, number> = {};
  for (const c of comments.data ?? []) commentCounts[c.expense_id] = (commentCounts[c.expense_id] ?? 0) + 1;

  const sharesByExpense = new Map<string, Record<string, number>>();
  for (const s of shares.data ?? []) {
    const map = sharesByExpense.get(s.expense_id) ?? {};
    map[s.user_id] = s.share_cents;
    sharesByExpense.set(s.expense_id, map);
  }

  const allExpenses: ExpenseRow[] = (expenses.data ?? []).map((e) => ({
    id: e.id,
    tripId: e.trip_id,
    paidBy: e.paid_by,
    amountCents: e.amount_cents,
    description: e.description,
    expenseDate: e.expense_date,
    category: e.category,
    note: e.note,
    createdBy: e.created_by,
    needsReview: e.needs_review,
    shares: sharesByExpense.get(e.id) ?? {},
  }));
  const allSettlements: SettlementRow[] = (settlements.data ?? []).map((s) => ({
    id: s.id,
    tripId: s.trip_id,
    fromUser: s.from_user,
    toUser: s.to_user,
    amountCents: s.amount_cents,
    createdBy: s.created_by,
    createdAt: s.created_at,
  }));

  const scopedExpenses = tripId ? allExpenses.filter((e) => e.tripId === tripId) : allExpenses;
  const scopedSettlements = tripId ? allSettlements.filter((s) => s.tripId === tripId) : allSettlements;

  const balances = computeBalances(scopedExpenses as ExpenseInput[], scopedSettlements);

  return {
    commentCounts,
    members: (members.data ?? []).map((m) => ({ id: m.user_id, name: m.profiles.display_name })),
    trips: (trips.data ?? []).map((t) => ({
      id: t.id,
      name: t.name,
      createdBy: t.created_by,
      memberIds: (tripMembers.data ?? []).filter((m) => m.trip_id === t.id).map((m) => m.user_id),
    })),
    expenses: scopedExpenses,
    settlements: scopedSettlements,
    balances,
    transfers: suggestTransfers(balances),
    debts: pairwiseDebts(scopedExpenses as ExpenseInput[], scopedSettlements),
  };
}
