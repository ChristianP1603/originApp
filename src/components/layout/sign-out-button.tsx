import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/lib/actions/groups";

export function SignOutButton() {
  return (
    <form action={signOutAction}>
      <Button type="submit" variant="ghost" size="sm" className="text-inherit hover:bg-white/15 hover:text-inherit dark:hover:bg-accent">
        <LogOut />
        Abmelden
      </Button>
    </form>
  );
}
