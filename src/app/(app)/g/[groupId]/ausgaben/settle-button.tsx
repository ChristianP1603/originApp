"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { createSettlementAction } from "@/lib/actions/expenses";

/** Two-step button so a payment is not recorded by an accidental tap. */
export function SettleButton({
  groupId,
  tripId,
  from,
  to,
  amountCents,
  amountLabel,
}: {
  groupId: string;
  tripId: string | null;
  from: string;
  to: string;
  amountCents: number;
  amountLabel: string;
}) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <Button type="button" size="sm" variant="outline" onClick={() => setConfirming(true)}>
        Schulden beglichen
      </Button>
    );
  }
  return (
    <form action={createSettlementAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="groupId" value={groupId} />
      {tripId && <input type="hidden" name="tripId" value={tripId} />}
      <input type="hidden" name="fromUser" value={from} />
      <input type="hidden" name="toUser" value={to} />
      <input type="hidden" name="amountCents" value={amountCents} />
      <Button type="submit" size="sm">
        {amountLabel} als bezahlt buchen
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={() => setConfirming(false)}>
        Abbrechen
      </Button>
    </form>
  );
}
