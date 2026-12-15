import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function AuthCodeErrorPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-4 text-center">
      <h1 className="text-xl font-semibold">Anmeldung fehlgeschlagen</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        Der Anmeldelink ist ungültig oder abgelaufen. Bitte versuche es erneut.
      </p>
      <Button asChild>
        <Link href="/login">Zur Anmeldung</Link>
      </Button>
    </main>
  );
}
