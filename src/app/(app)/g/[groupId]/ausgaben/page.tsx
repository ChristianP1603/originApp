import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/layout/module-placeholder";

export const metadata: Metadata = { title: "Ausgaben" };

export default function Page() {
  return (
    <ModulePlaceholder
      title="Ausgaben"
      description="Gemeinsame Ausgaben erfassen, aufteilen und Salden ausgleichen."
    />
  );
}
