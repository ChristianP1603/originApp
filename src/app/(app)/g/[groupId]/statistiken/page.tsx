import type { Metadata } from "next";
import { requireGroup } from "@/lib/auth/dal";
import { loadGroupStats } from "@/lib/data/stats";
import { leaderboard, type LeaderboardEntry } from "@/lib/domain/stats";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Statistiken" };

const percent = new Intl.NumberFormat("de-DE", { style: "percent", maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });

function Board({
  title,
  entries,
  format = (v) => String(v),
}: {
  title: string;
  entries: LeaderboardEntry[];
  format?: (value: number) => string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-sm font-semibold">{title}</h3>
      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">Noch keine Daten.</p>
      ) : (
        <ol className="flex flex-col divide-y rounded-md border text-sm">
          {entries.map((e, i) => (
            <li key={e.key} className="flex items-center justify-between gap-3 px-3 py-2">
              <span className="min-w-0 truncate">
                <span className="mr-2 text-muted-foreground tabular-nums">{i + 1}.</span>
                {e.name}
              </span>
              <span className="shrink-0 font-medium tabular-nums">{format(e.value)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export default async function StatsPage({ params }: PageProps<"/g/[groupId]/statistiken">) {
  const { groupId } = await params;
  const { group } = await requireGroup(groupId);
  const stats = await loadGroupStats(group.id);

  const players = stats.flip7.players;
  const entries = (pick: (p: (typeof players)[number]) => number): LeaderboardEntry[] =>
    players.map((p) => ({
      key: p.key,
      name: p.isGuest ? `${p.name} (Gast)` : p.name,
      value: pick(p),
    }));

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-2xl font-semibold">Statistiken</h1>

      <Card>
        <CardHeader>
          <CardTitle>Flip 7</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Ausgewertet werden beendete Spiele ({stats.flip7.finishedGames}). Bei einem geteilten Sieg
            zählt der Sieg für alle Beteiligten.
          </p>
          <Board title="Meiste Siege" entries={leaderboard(entries((p) => p.wins))} />
          <Board
            title="Beste Siegquote (ab 3 Spielen)"
            entries={leaderboard(
              entries((p) => (p.games >= 3 ? p.winRate : 0)),
            )}
            format={(v) => percent.format(v)}
          />
          <Board title="Meiste Spiele" entries={leaderboard(entries((p) => p.games))} />
          <Board
            title="Höchste Runde"
            entries={leaderboard(entries((p) => p.bestRound))}
            format={(v) => `${v} Punkte`}
          />
          <Board
            title="Bester Durchschnitt pro Runde"
            entries={leaderboard(entries((p) => p.averagePerRound))}
            format={(v) => `${decimal.format(v)} Punkte`}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Events</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">{stats.events.total} Events insgesamt.</p>
          <Board title="Meiste Zusagen" entries={stats.events.mostAttended} />
          <Board title="Meiste organisierte Events" entries={stats.events.mostOrganised} />
        </CardContent>
      </Card>

      <p className="text-sm text-muted-foreground">
        Statistiken zu Ausgaben und Schulden folgen mit dem Ausgaben-Modul.
      </p>
    </div>
  );
}
