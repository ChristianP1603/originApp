import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/layout/module-placeholder";

export const metadata: Metadata = { title: "Flip 7" };

export default function Page() {
  return (
    <ModulePlaceholder
      title="Flip 7"
      description="Punkte für das Kartenspiel Flip 7 mitschreiben."
    />
  );
}
