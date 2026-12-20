import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil, Trash2, Undo2 } from "lucide-react";
import { isUuid, requireGroup } from "@/lib/auth/dal";
import { loadDutchGame } from "@/lib/data/dutch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { deleteDutchGameAction, undoDutchRoundAction } from "@/lib/actions/dutch";
import { cn } from "@/lib/utils";
import { RoundForm } from "./round-form";

export const metadata: Metadata = { title: "Dutch Spiel" };

export default async function DutchGamePage({
  params,
  searchParams,
}: PageProps<"/g/[groupId]/dutch/[gameId]">) {
  const { groupId, gameId } = await params;
  const query = await searchParams;
  if (!isUuid(gameId)) notFound();

  const { group } = await requireGroup(groupId);
  const game = await loadDutchGame(group.id, gameId);
  if (!game) notFound();

  const finished = game.result.status === "finished";
  const winnerIds = game.result.status === "finished" ? game.result.winnerIds : [];
  const colorOf = new Map(game.players.map((p, i) => [p.id, `var(--p${i % 8})`]));
  const playerOf = new Map(game.players.map((p) => [p.id, p]));
  const standings = game.result.standings;
  const lastRound = game.rounds[game.rounds.length - 1];
  const correcting = query.korrigieren === "1" && !!lastRound;

  const totals: Record<string, number> = Object.fromEntries(
    standings.map((s) => [s.playerId, s.total]),
  );
  // While correcting, the entry form shows the totals without the last round.
  const totalsBeforeLast = Object.fromEntries(
    game.players.map((p) => [p.id, (totals[p.id] ?? 0) - (lastRound?.scores[p.id] ?? 0)]),
  );
  const showForm = !finished || correcting;

  return (
    <div className="flex flex-col gap-5">
      <Link
        href={`/g/${group.id}/dutch`}
        className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Alle Spiele
      </Link>

      {finished && !correcting && (
        <div role="status" className="rounded-lg border bg-card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Spiel beendet
          </p>
          <p className="text-lg font-semibold">
            {winnerIds.map((id) => playerOf.get(id)?.name).join(" und ")}{" "}
            {winnerIds.length > 1 ? "gewinnen" : "gewinnt"}
          </p>
          <p className="text-sm text-muted-foreground">
            {totals[winnerIds[0]]} Punkte nach {game.rounds.length}{" "}
            {game.rounds.length === 1 ? "Runde" : "Runden"}
            {winnerIds.length > 1 ? ", geteilter Sieg" : ""}.
          </p>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Punktestand</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {/* Players are listed top to bottom, rounds run from left to right. */}
          <table className="w-full min-w-max border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="text-muted-foreground">
                <th className="sticky left-0 z-10 bg-card py-2 pr-3 text-left font-medium">
                  Spieler
                </th>
                {game.rounds.map((_, i) => (
                  <th key={i} className="px-2 py-2 text-right font-medium tabular-nums">
                    {i + 1}
                  </th>
                ))}
                <th className="sticky right-0 z-10 bg-card py-2 pl-3 text-right font-semibold text-foreground">
                  Summe
                </th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {standings.map((s) => {
                const p = playerOf.get(s.playerId)!;
                const isWinner = winnerIds.includes(s.playerId);
                return (
                  <tr key={s.playerId}>
                    <td className="sticky left-0 z-10 border-t bg-card py-2 pr-3">
                      <span className="flex items-center gap-2">
                        <span
                          aria-hidden
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: colorOf.get(s.playerId) }}
                        />
                        <span className="text-muted-foreground">{s.rank}.</span>
                        <span className={cn("max-w-32 truncate", isWinner && "font-semibold")}>
                          {p.name}
                        </span>
                        {p.isGuest && <span className="text-xs text-muted-foreground">Gast</span>}
                      </span>
                    </td>
                    {game.rounds.map((round, i) => (
                      <td key={i} className="border-t px-2 py-2 text-right">
                        {round.scores[s.playerId] ?? 0}
                      </td>
                    ))}
                    <td
                      className={cn(
                        "sticky right-0 z-10 border-t bg-card py-2 pl-3 text-right font-semibold",
                        isWinner && "underline",
                      )}
                    >
                      {s.total}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {game.rounds.length === 0 && (
            <p className="mt-3 text-sm text-muted-foreground">Noch keine Runde eingetragen.</p>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Ende bei {game.targetScore} Punkten. Die niedrigste Summe gewinnt.
          </p>
        </CardContent>
      </Card>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>
              {correcting
                ? `Runde ${game.rounds.length} korrigieren`
                : `Runde ${game.rounds.length + 1} eintragen`}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <RoundForm
              key={`${game.rounds.length}-${correcting}`}
              groupId={group.id}
              gameId={game.id}
              replaceLast={correcting}
              players={game.players.map((p, i) => ({
                id: p.id,
                name: p.name,
                color: `var(--p${i % 8})`,
                total: correcting ? totalsBeforeLast[p.id] : (totals[p.id] ?? 0),
                initial: correcting ? lastRound.scores[p.id] : undefined,
              }))}
            />
            {correcting && (
              <Button asChild variant="ghost" className="mt-2">
                <Link href={`/g/${group.id}/dutch/${game.id}`}>Abbrechen</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        {game.rounds.length > 0 && !correcting && (
          <>
            <Button asChild variant="outline">
              <Link href={`/g/${group.id}/dutch/${game.id}?korrigieren=1`}>
                <Pencil />
                Runde {game.rounds.length} korrigieren
              </Link>
            </Button>
            <form action={undoDutchRoundAction}>
              <input type="hidden" name="groupId" value={group.id} />
              <input type="hidden" name="gameId" value={game.id} />
              <Button type="submit" variant="outline">
                <Undo2 />
                Letzte Runde löschen
              </Button>
            </form>
          </>
        )}
        <form action={deleteDutchGameAction}>
          <input type="hidden" name="groupId" value={group.id} />
          <input type="hidden" name="gameId" value={game.id} />
          <Button type="submit" variant="outline">
            <Trash2 />
            Spiel löschen
          </Button>
        </form>
      </div>
    </div>
  );
}
