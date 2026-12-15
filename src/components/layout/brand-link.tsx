"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft } from "lucide-react";

/**
 * Site name in the header. Inside a group the group name is shown right below,
 * so the site name is replaced by a plain link back to the group list.
 */
export function BrandLink() {
  const inGroup = usePathname().startsWith("/g/");
  return inGroup ? (
    <Link href="/gruppen" className="flex items-center gap-1 text-sm font-medium">
      <ChevronLeft className="size-4" />
      Gruppen
    </Link>
  ) : (
    <Link href="/gruppen" className="font-semibold">
      Originals
    </Link>
  );
}
