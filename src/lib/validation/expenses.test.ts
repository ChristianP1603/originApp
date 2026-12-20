import { describe, expect, it } from "vitest";
import { parsePercentToBasisPoints } from "@/lib/domain/money";
import {
  createExpenseSchema,
  createSettlementSchema,
  createTripSchema,
  parseSplitValue,
} from "./expenses";

const U1 = "11111111-1111-4111-8111-111111111111";
const U2 = "22222222-2222-4222-8222-222222222222";
const G = "33333333-3333-4333-8333-333333333333";

const valid = {
  groupId: G, tripId: null, paidBy: U1, amountCents: "12,50", description: "Pizza",
  expenseDate: "2026-12-20", participantIds: [U1, U2], splitMode: "equal", category: "essen", note: "",
};

describe("createExpenseSchema", () => {
  it("accepts a valid expense and converts to cents", () => {
    const r = createExpenseSchema.safeParse(valid);
    expect(r.success && r.data.amountCents).toBe(1250);
  });
  it.each(["0", "0,00", "-5", "abc", "", "1e3", "1000000,01"])("rejects amount %j", (a) => {
    expect(createExpenseSchema.safeParse({ ...valid, amountCents: a }).success).toBe(false);
  });
  it("rejects bad dates, ids, category, mode, empty participants, long text", () => {
    for (const bad of [
      { expenseDate: "2026-02-30" }, { expenseDate: "20.12.2026" }, { paidBy: "x" },
      { groupId: "x" }, { tripId: "x" }, { category: "bar" }, { splitMode: "weird" },
      { participantIds: [] }, { participantIds: ["x"] }, { description: "   " },
      { description: "a".repeat(121) }, { note: "a".repeat(501) },
    ])
      expect(createExpenseSchema.safeParse({ ...valid, ...bad }).success, JSON.stringify(bad)).toBe(false);
  });
  it("deduplicates participants", () => {
    const r = createExpenseSchema.safeParse({ ...valid, participantIds: [U1, U1, U2] });
    expect(r.success && r.data.participantIds).toEqual([U1, U2]);
  });
});

describe("createSettlementSchema", () => {
  const ok = { groupId: G, tripId: null, fromUser: U1, toUser: U2, amountCents: "500" };
  it("accepts valid", () => expect(createSettlementSchema.safeParse(ok).success).toBe(true));
  it.each(["0", "-1", "1.5", "abc", "", "1000000000"])("rejects amount %j", (a) =>
    expect(createSettlementSchema.safeParse({ ...ok, amountCents: a }).success).toBe(false));
  it("rejects same payer and receiver", () =>
    expect(createSettlementSchema.safeParse({ ...ok, toUser: U1 }).success).toBe(false));
});

describe("createTripSchema", () => {
  it("requires name and members", () => {
    expect(createTripSchema.safeParse({ groupId: G, name: "Italien", memberIds: [U1] }).success).toBe(true);
    expect(createTripSchema.safeParse({ groupId: G, name: " ", memberIds: [U1] }).success).toBe(false);
    expect(createTripSchema.safeParse({ groupId: G, name: "x", memberIds: [] }).success).toBe(false);
  });
});

describe("split values", () => {
  it("parses per mode", () => {
    expect(parseSplitValue("exact", "12,50")).toBe(1250);
    expect(parseSplitValue("exact", "")).toBe(0);
    expect(parseSplitValue("exact", "-1")).toBeNull();
    expect(parseSplitValue("percent", "33,33")).toBe(3333);
    expect(parseSplitValue("percent", "101")).toBeNull();
    expect(parseSplitValue("percent", "-5")).toBeNull();
    expect(parseSplitValue("shares", "3")).toBe(3);
    expect(parseSplitValue("shares", "1,5")).toBeNull();
    expect(parseSplitValue("shares", "")).toBeNull();
    expect(parsePercentToBasisPoints("100")).toBe(10000);
    expect(parsePercentToBasisPoints("100,01")).toBeNull();
  });
});

import { updateExpenseSchema, updateTripSchema } from "./expenses";

describe("update schemas", () => {
  const base = {
    groupId: G, expenseId: U1, paidBy: U1, amountCents: "5,00", description: "x",
    expenseDate: "2026-12-20", participantIds: [U1], splitMode: "exact", category: "essen", note: "",
  };
  it("accepts a valid update and rejects zero amounts and bad ids", () => {
    expect(updateExpenseSchema.safeParse(base).success).toBe(true);
    expect(updateExpenseSchema.safeParse({ ...base, amountCents: "0" }).success).toBe(false);
    expect(updateExpenseSchema.safeParse({ ...base, expenseId: "x" }).success).toBe(false);
  });
  it("trip update needs id, name and members", () => {
    expect(updateTripSchema.safeParse({ groupId: G, tripId: U1, name: "A", memberIds: [U1] }).success).toBe(true);
    expect(updateTripSchema.safeParse({ groupId: G, tripId: "x", name: "A", memberIds: [U1] }).success).toBe(false);
    expect(updateTripSchema.safeParse({ groupId: G, tripId: U1, name: "A", memberIds: [] }).success).toBe(false);
  });
});

import { commentSchema } from "./expenses";

describe("commentSchema", () => {
  it("trims and limits", () => {
    const r = commentSchema.safeParse({ groupId: G, expenseId: U1, body: "  hi  " });
    expect(r.success && r.data.body).toBe("hi");
    expect(commentSchema.safeParse({ groupId: G, expenseId: U1, body: "   " }).success).toBe(false);
    expect(commentSchema.safeParse({ groupId: G, expenseId: U1, body: "a".repeat(501) }).success).toBe(false);
    expect(commentSchema.safeParse({ groupId: G, expenseId: "x", body: "hi" }).success).toBe(false);
  });
});
