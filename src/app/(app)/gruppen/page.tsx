import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/dal";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CreateGroupForm } from "./create-group-form";

export const metadata: Metadata = { title: "Gruppen" };

export default async function GroupsPage() {
  const user = await getCurrentUser();
  const supabase = await createClient();

  const { data: memberships } = await supabase
    .from("group_members")
    .select("role, groups!inner(id, name)")
    .eq("user_id", user.id)
    .order("joined_at", { ascending: true });

  const groups = memberships ?? [];

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4">
      <h1 className="text-2xl font-semibold">Deine Gruppen</h1>

      {groups.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Du bist noch in keiner Gruppe. Erstelle eine neue Gruppe oder öffne
          einen Einladungslink.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {groups.map((m) => (
            <li key={m.groups.id}>
              <Link
                href={`/g/${m.groups.id}`}
                className="flex items-center justify-between rounded-lg border bg-card px-4 py-3 transition-colors hover:bg-accent"
              >
                <span className="font-medium">{m.groups.name}</span>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Neue Gruppe erstellen</CardTitle>
          <CardDescription>
            Du wirst automatisch Besitzer der Gruppe und kannst anschließend
            Einladungslinks erzeugen.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CreateGroupForm />
        </CardContent>
      </Card>
    </main>
  );
}
