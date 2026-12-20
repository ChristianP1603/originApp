import Link from "next/link";
import { Bell } from "lucide-react";
import { summarizeFor, type Debt } from "@/lib/domain/expenses";
import { formatCents } from "@/lib/domain/money";

/** In-app payment reminder: shown to people who still owe money. */
export function OpenDebtsNotice({
  groupId,
  debts,
  userId,
  names,
  link = true,
}: {
  groupId: string;
  debts: readonly Debt[];
  userId: string;
  names: Map<string, string>;
  link?: boolean;
}) {
  const { iOwe, totalIOwe } = summarizeFor(debts, userId);
  if (iOwe.length === 0) return null;
  const who = iOwe.map((d) => `${names.get(d.to) ?? "Unbekannt"} (${formatCents(d.amountCents)})`).join(", ");
  return (
    <div role="status" className="flex items-start gap-3 rounded-lg border border-destructive/40 bg-card p-3 text-sm">
      <Bell className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
      <p className="flex-1">
        <span className="font-medium">Offene Schulden: {formatCents(totalIOwe)}.</span> Du schuldest {who}.
      </p>
      {link && (
        <Link href={`/g/${groupId}/ausgaben`} className="shrink-0 font-medium underline underline-offset-2">
          Zu den Ausgaben
        </Link>
      )}
    </div>
  );
}
