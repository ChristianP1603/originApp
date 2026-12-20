import { Camera, ChevronDown, PencilLine } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { ExpenseForm } from "./expense-form";

type Person = { id: string; name: string };

/**
 * Entry point for a new expense. Manual entry works today; the receipt photo
 * entry is a visible but disabled placeholder for a planned feature (no
 * upload or OCR yet).
 */
export function NewExpense({
  groupId,
  tripId,
  people,
  currentUserId,
  today,
}: {
  groupId: string;
  tripId: string | null;
  people: Person[];
  currentUserId: string;
  today: string;
}) {
  return (
    <Card className="gap-0 py-0">
      <div className="flex flex-col gap-2 p-4 sm:flex-row">
        <button
          type="button"
          disabled
          aria-disabled="true"
          className="flex flex-1 items-center gap-3 rounded-lg border border-dashed p-3 text-left opacity-70"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted">
            <Camera className="size-5" aria-hidden />
          </span>
          <span className="flex flex-col">
            <span className="text-sm font-medium">Beleg fotografieren</span>
            <span className="text-xs text-muted-foreground">
              Bald verfügbar: Foto der Rechnung genügt
            </span>
          </span>
        </button>
      </div>
      <details className="group border-t">
        <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <PencilLine className="size-5" aria-hidden />
          </span>
          <span className="flex flex-1 flex-col">
            <span className="text-sm font-medium">Ausgabe manuell erfassen</span>
            <span className="text-xs text-muted-foreground">Betrag, Bezahler und Aufteilung eingeben</span>
          </span>
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <CardContent className="px-4 pb-4">
          <ExpenseForm groupId={groupId} tripId={tripId} people={people} currentUserId={currentUserId} today={today} />
        </CardContent>
      </details>
    </Card>
  );
}
