"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { BarChart3, CalendarDays, Images, Layers, Pin, Settings, Spade, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { segment: "pinnwand", label: "Pinnwand", icon: Pin },
  { segment: "events", label: "Events", icon: CalendarDays },
  { segment: "fotos", label: "Fotos", icon: Images },
  { segment: "ausgaben", label: "Ausgaben", icon: Wallet },
  { segment: "flip7", label: "Flip 7", icon: Spade },
  { segment: "dutch", label: "Dutch", icon: Layers },
  { segment: "statistiken", label: "Statistiken", icon: BarChart3 },
  { segment: "einstellungen", label: "Gruppe", icon: Settings },
] as const;

/** Bottom tab bar on phones, top tab bar from the sm breakpoint upwards. */
export function GroupNav({ groupId }: { groupId: string }) {
  const active = useSelectedLayoutSegment();

  return (
    <nav
      aria-label="Module"
      className="fixed inset-x-0 bottom-0 z-10 border-t bg-card pb-[env(safe-area-inset-bottom)] sm:static sm:border-t-0 sm:border-b sm:pb-0"
    >
      <ul className="mx-auto flex w-full max-w-3xl overflow-x-auto">
        {ITEMS.map(({ segment, label, icon: Icon }) => {
          const isActive = active === segment;
          return (
            <li key={segment} className="min-w-[4.25rem] flex-1">
              <Link
                href={`/g/${groupId}/${segment}`}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-1 px-0.5 py-2 text-[10px] font-medium transition-colors sm:flex-row sm:justify-center sm:gap-2 sm:py-3 sm:text-sm",
                  isActive
                    ? "text-primary sm:border-b-2 sm:border-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-5 sm:size-4" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
