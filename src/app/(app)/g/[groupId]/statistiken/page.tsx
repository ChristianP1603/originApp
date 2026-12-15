import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/layout/module-placeholder";

export const metadata: Metadata = { title: "Statistiken" };

export default function Page() {
  return (
    <ModulePlaceholder
      title="Statistiken"
      description="Auswertungen, zum Beispiel die meisten Siege bei Flip 7 oder die höchsten Schulden."
    />
  );
}
