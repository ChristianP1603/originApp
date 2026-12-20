import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import type { ExpenseRow } from "@/lib/data/expenses";

/**
 * Lists expenses with a custom split that a new member could not be added to
 * automatically. The hint disappears once such an expense has been edited.
 */
export function ReviewNotice({ groupId, expenses }: { groupId: string; expenses: readonly ExpenseRow[] }) {
  const flagged = expenses.filter((e) => e.needsReview);
  if (flagged.length === 0) return null;
  return (
    <div role="status" className="flex items-start gap-3 rounded-lg border border-amber-500/50 bg-card p-3 text-sm">
      <ClipboardCheck className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />
      <div className="flex-1">
        <p className="font-medium">Ausgaben prüfen</p>
        <p className="text-muted-foreground">
          Bei diesen Ausgaben mit eigener Aufteilung ist eine neue Person nicht eingerechnet. Bitte
          anpassen, falls sie beteiligt ist.
        </p>
        <ul className="mt-2 flex flex-col gap-1">
          {flagged.map((e) => (
            <li key={e.id}>
              <Link
                href={`/g/${groupId}/ausgaben/bearbeiten/${e.id}`}
                className="font-medium underline underline-offset-2"
              >
                {e.description}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
