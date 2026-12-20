/**
 * Expense splitting and balances (Splitwise style). Pure functions, integer
 * cents only. Balances are never stored; they are always computed from the
 * expenses and settlements.
 */

export type Shares = Record<string, number>;

/**
 * Splits `amountCents` as evenly as possible. The remainder cents go one by
 * one to the participants that come first in ascending id order, so the
 * result is deterministic and the shares always add up to the amount.
 */
export function splitEqual(
  amountCents: number,
  participantIds: readonly string[],
): Shares {
  return splitByWeights(
    amountCents,
    Object.fromEntries(participantIds.map((id) => [id, 1])),
  );
}

/**
 * Splits `amountCents` proportionally to integer weights using the largest
 * remainder method. Ties are broken by ascending id. Weights of 0 get 0.
 */
export function splitByWeights(
  amountCents: number,
  weights: Readonly<Record<string, number>>,
): Shares {
  assertCents(amountCents);
  const ids = Object.keys(weights).sort();
  if (ids.length === 0) throw new Error("at least one participant required");

  let totalWeight = 0;
  for (const id of ids) {
    const w = weights[id];
    if (!Number.isInteger(w) || w < 0) throw new Error("invalid weight");
    totalWeight += w;
  }
  if (totalWeight === 0) throw new Error("total weight must be positive");

  // Integer arithmetic only: floor(amount * w / total) via BigInt so that
  // large amounts cannot overflow.
  // Null prototype so ids like "__proto__" are plain keys.
  const base: Shares = Object.create(null);
  const remainders: { id: string; rem: bigint }[] = [];
  let assigned = 0;
  for (const id of ids) {
    const product = BigInt(amountCents) * BigInt(weights[id]);
    const floor = product / BigInt(totalWeight);
    base[id] = Number(floor);
    assigned += base[id];
    remainders.push({ id, rem: product % BigInt(totalWeight) });
  }

  let leftover = amountCents - assigned;
  remainders.sort((a, b) =>
    a.rem === b.rem ? (a.id < b.id ? -1 : 1) : a.rem > b.rem ? -1 : 1,
  );
  for (let i = 0; leftover > 0; i++, leftover--) {
    base[remainders[i % remainders.length].id] += 1;
  }
  return base;
}

/** Checks that explicit amounts add up to the total. */
export function validateExactSplit(
  amountCents: number,
  shares: Readonly<Shares>,
): boolean {
  const entries = Object.values(shares);
  if (entries.length === 0) return false;
  if (!entries.every((s) => Number.isInteger(s) && s >= 0)) return false;
  return entries.reduce((a, b) => a + b, 0) === amountCents;
}

export type ExpenseInput = {
  paidBy: string;
  amountCents: number;
  /** User id -> share of the amount in cents (sums to amountCents). */
  shares: Readonly<Shares>;
};

export type SettlementInput = {
  fromUser: string;
  toUser: string;
  amountCents: number;
};

/**
 * Net balance per user in cents. Positive: the user is owed money.
 * Negative: the user owes money. All balances sum to zero.
 */
export function computeBalances(
  expenses: readonly ExpenseInput[],
  settlements: readonly SettlementInput[],
): Record<string, number> {
  const balances: Record<string, number> = Object.create(null);
  const add = (id: string, delta: number) => {
    balances[id] = (balances[id] ?? 0) + delta;
  };

  for (const e of expenses) {
    add(e.paidBy, e.amountCents);
    for (const [id, share] of Object.entries(e.shares)) add(id, -share);
  }
  // Paying someone back increases the payer's balance and decreases the
  // receiver's.
  for (const s of settlements) {
    add(s.fromUser, s.amountCents);
    add(s.toUser, -s.amountCents);
  }
  return balances;
}

export type Transfer = { from: string; to: string; amountCents: number };

/**
 * Suggests a small set of payments that settles all balances: the biggest
 * debtor pays the biggest creditor until everything is zero. Ties are broken
 * by ascending id, so the result is deterministic.
 */
export function suggestTransfers(
  balances: Readonly<Record<string, number>>,
): Transfer[] {
  const debtors = Object.entries(balances)
    .filter(([, b]) => b < 0)
    .map(([id, b]) => ({ id, left: -b }));
  const creditors = Object.entries(balances)
    .filter(([, b]) => b > 0)
    .map(([id, b]) => ({ id, left: b }));

  const order = (a: { id: string; left: number }, b: { id: string; left: number }) =>
    b.left - a.left || (a.id < b.id ? -1 : 1);

  const transfers: Transfer[] = [];
  while (debtors.length > 0 && creditors.length > 0) {
    debtors.sort(order);
    creditors.sort(order);
    const d = debtors[0];
    const c = creditors[0];
    const amount = Math.min(d.left, c.left);
    transfers.push({ from: d.id, to: c.id, amountCents: amount });
    d.left -= amount;
    c.left -= amount;
    if (d.left === 0) debtors.shift();
    if (c.left === 0) creditors.shift();
  }
  return transfers;
}

function assertCents(n: number) {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error("invalid amount");
}
