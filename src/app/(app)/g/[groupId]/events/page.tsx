import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/layout/module-placeholder";

export const metadata: Metadata = { title: "Events" };

export default function Page() {
  return (
    <ModulePlaceholder
      title="Events"
      description="Planung, Terminabstimmung, Zu- und Absagen, Beschreibungen, Fotos und Kommentare."
    />
  );
}
