import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { requireGroup } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { listDutchGames, listRecentGuestNames } from "@/lib/data/dutch";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { NewGameForm } from "./new-game-form";

export const metadata: Metadata = { title: "Dutch" };

const dateFormat = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "medium",
  timeZone: "Europe/Berlin",
});

export default async function DutchPage({
  params,
}: PageProps<"/g/[groupId]/dutch">) {
  const { groupId } = await params;
  const { group, user } = await requireGroup(groupId);
  const supabase = await createClient();

  const { data: members } = await supabase
    .from("group_members")
    .select("user_id, profiles!inner(display_name)")
    .eq("group_id", group.id)
    .order("joined_at", { ascending: true });

  const [games, recentGuests] = await Promise.all([
    listDutchGames(group.id),
    listRecentGuestNames(group.id),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Dutch</h1>

      <Card>
        <CardHeader>
          <CardTitle>Neues Spiel</CardTitle>
          <CardDescription>
            Wähle die Mitspieler. Das Spiel endet nach der Runde, in der jemand
            50 Punkte erreicht. Es gewinnt, wer die wenigsten Punkte hat.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <NewGameForm
            groupId={group.id}
            currentUserId={user.id}
            recentGuests={recentGuests}
            members={(members ?? []).map((m) => ({
              id: m.user_id,
              name: m.profiles.display_name,
            }))}
          />
        </CardContent>
      </Card>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Spiele</h2>
        {games.length === 0 ? (
          <p className="text-sm text-muted-foreground">Noch keine Spiele.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {games.map((g) => (
              <li key={g.id}>
                <Link
                  href={`/g/${group.id}/dutch/${g.id}`}
                  className="flex items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 transition-colors hover:bg-accent"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {g.playerNames.join(", ")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {dateFormat.format(new Date(g.createdAt))} · {g.roundCount}{" "}
                      {g.roundCount === 1 ? "Runde" : "Runden"} ·{" "}
                      {g.finished
                        ? `Sieg: ${g.winnerNames.join(" und ")}`
                        : "läuft"}
                    </p>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
