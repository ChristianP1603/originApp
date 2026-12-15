import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/dal";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b border-primary/20 bg-primary text-primary-foreground">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-3 px-4">
          <Link href="/gruppen" className="font-semibold">
            Originals
          </Link>
          <div className="flex items-center gap-2">
            <span className="hidden max-w-32 truncate text-sm opacity-80 sm:inline">
              {user.displayName}
            </span>
            <ThemeToggle />
            <SignOutButton />
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}
