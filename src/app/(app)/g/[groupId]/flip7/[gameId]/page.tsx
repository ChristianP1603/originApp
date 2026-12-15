import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Trophy, Undo2 } from "lucide-react";
import { requireGroup } from "@/lib/auth/dal";
import { loadFlip7Game } from "@/lib/data/flip7";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { deleteFlip7GameAction, undoFlip7RoundAction } from "@/lib/actions/flip7";
import { isUuid } from "@/lib/auth/dal";
import { RoundForm } from "./round-form";

export const metadata: Metadata = { title: "Flip 7 Spiel" };

export default async function Flip7GamePage({
  params,
}: PageProps<"/g/[groupId]/flip7/[gameId]">) {
  const { groupId, gameId } = await params;
  if (!isUuid(gameId)) notFound();

  const { group } = await requireGroup(groupId);
  const game = await loadFlip7Game(group.id, gameId);
  if (!game) notFound();

  const finished = game.result.status === "finished";
  const winnerIds = game.result.status === "finished" ? game.result.winnerIds : [];
  const names = new Map(game.players.map((p) => [p.id, p.name]));
  const totals = new Map(game.result.standings.map((s) => [s.playerId, s.total]));

  return (
    <div className="flex flex-col gap-5">
      <Link
        href={`/g/${group.id}/flip7`}
        className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Alle Spiele
      </Link>

      {finished && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-lg border bg-card p-4"
        >
          <Trophy className="size-5 shrink-0" />
          <div>
            <p className="font-semibold">
              {winnerIds.length > 1 ? "Geteilter Sieg" : "Sieg"}:{" "}
              {winnerIds.map((id) => names.get(id)).join(" und ")}
            </p>
            <p className="text-sm text-muted-foreground">
              Mit {totals.get(winnerIds[0])} Punkten.
            </p>
          </div>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Punktestand</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-max text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 pr-3 font-medium">Runde</th>
                {game.players.map((p) => (
                  <th key={p.id} className="px-2 py-2 text-right font-medium">
                    {p.name}
                    {p.isGuest && (
                      <span className="block text-xs font-normal">Gast</span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {game.rounds.map((round, i) => (
                <tr key={i} className="border-b">
                  <td className="py-2 pr-3 text-muted-foreground">{i + 1}</td>
                  {game.players.map((p) => (
                    <td key={p.id} className="px-2 py-2 text-right">
                      {round.scores[p.id] ?? 0}
                    </td>
                  ))}
                </tr>
              ))}
              {game.rounds.length === 0 && (
                <tr>
                  <td
                    colSpan={game.players.length + 1}
                    className="py-3 text-muted-foreground"
                  >
                    Noch keine Runde eingetragen.
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot className="tabular-nums">
              <tr className="font-semibold">
                <td className="py-2 pr-3">Summe</td>
                {game.players.map((p) => (
                  <td
                    key={p.id}
                    className={
                      "px-2 py-2 text-right" +
                      (winnerIds.includes(p.id) ? " underline" : "")
                    }
                  >
                    {totals.get(p.id) ?? 0}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
          <p className="mt-2 text-xs text-muted-foreground">
            Ziel: {game.targetScore} Punkte
          </p>
        </CardContent>
      </Card>

      {!finished && (
        <Card>
          <CardHeader>
            <CardTitle>Runde {game.rounds.length + 1} eintragen</CardTitle>
          </CardHeader>
          <CardContent>
            <RoundForm
              key={game.rounds.length}
              groupId={group.id}
              gameId={game.id}
              players={game.players}
            />
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        {game.rounds.length > 0 && (
          <form action={undoFlip7RoundAction}>
            <input type="hidden" name="groupId" value={group.id} />
            <input type="hidden" name="gameId" value={game.id} />
            <Button type="submit" variant="outline">
              <Undo2 />
              Letzte Runde löschen
            </Button>
          </form>
        )}
        <form action={deleteFlip7GameAction}>
          <input type="hidden" name="groupId" value={group.id} />
          <input type="hidden" name="gameId" value={game.id} />
          <Button type="submit" variant="outline">
            Spiel löschen
          </Button>
        </form>
      </div>
    </div>
  );
}
