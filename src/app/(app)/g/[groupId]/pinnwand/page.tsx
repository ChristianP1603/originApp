import type { Metadata } from "next";
import { Lock, LockOpen, Pin, PinOff, Trash2 } from "lucide-react";
import { requireGroup } from "@/lib/auth/dal";
import { canManageEvents } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { splitLinks } from "@/lib/domain/linkify";
import { tallyPoll } from "@/lib/domain/polls";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  deletePollAction,
  deletePostAction,
  setPollClosedAction,
  togglePinAction,
} from "@/lib/actions/pinboard";
import Link from "next/link";
import { NewMenu } from "./new-menu";
import { PollOptions } from "./poll-options";

export const metadata: Metadata = { title: "Pinnwand" };

const dateFormat = new Intl.DateTimeFormat("de-AT", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Vienna",
});

function LinkedText({ text }: { text: string }) {
  return (
    <p className="whitespace-pre-wrap break-words text-sm">
      {splitLinks(text).map((s, i) =>
        s.type === "link" ? (
          <a
            key={i}
            href={s.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline underline-offset-4"
          >
            {s.value}
          </a>
        ) : (
          <span key={i}>{s.value}</span>
        ),
      )}
    </p>
  );
}

export default async function PinboardPage({ params, searchParams }: PageProps<"/g/[groupId]/pinnwand">) {
  const { groupId } = await params;
  const { alle } = await searchParams;
  const showAll = alle === "1";
  const { group, role, user } = await requireGroup(groupId);
  const canPost = canManageEvents(role);

  const supabase = await createClient();
  const { data: posts } = await supabase
    .from("pinboard_posts")
    .select("id, title, body, pinned, created_at, profiles(display_name)")
    .eq("group_id", group.id)
    .order("pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);

  const [{ data: pollRows }, { data: voteRows }] = await Promise.all([
    supabase
      .from("polls")
      .select("id, question, multiple, closed, created_at, poll_options(id, label, position)")
      .eq("group_id", group.id)
      .order("closed", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("poll_votes")
      .select("poll_id, option_id, user_id, profiles(display_name)")
      .eq("group_id", group.id),
  ]);

  const recentLimit = new Date().getTime() - 30 * 24 * 60 * 60 * 1000;
  const allPosts = posts ?? [];
  const visiblePosts = showAll
    ? allPosts
    : allPosts.filter((p) => p.pinned || new Date(p.created_at).getTime() >= recentLimit);
  const visiblePollRows = (pollRows ?? []).filter((p) => showAll || !p.closed);
  const hiddenCount =
    allPosts.length - visiblePosts.length + (pollRows ?? []).length - visiblePollRows.length;

  const polls = visiblePollRows.map((poll) => {
    const optionRows = [...poll.poll_options].sort((a, b) => a.position - b.position);
    const pollVotes = (voteRows ?? []).filter((v) => v.poll_id === poll.id);
    const votes = pollVotes.map((v) => ({ optionId: v.option_id, userId: v.user_id }));
    const tally = tallyPoll(
      optionRows.map((o) => o.id),
      votes,
    );
    return {
      id: poll.id,
      question: poll.question,
      multiple: poll.multiple,
      closed: poll.closed,
      voters: tally.voters,
      mine: votes.filter((v) => v.userId === user.id).map((v) => v.optionId),
      options: optionRows.map((o, i) => ({
        id: o.id,
        label: o.label,
        count: tally.options[i].count,
        leading: tally.options[i].leading,
        voters: pollVotes
          .filter((v) => v.option_id === o.id)
          .map((v) => v.profiles?.display_name ?? "Ehemaliges Mitglied"),
      })),
    };
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Pinnwand</h1>
        {canPost && <NewMenu groupId={group.id} />}
      </div>

      {polls.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Umfragen</h2>
          {polls.map((poll) => (
            <Card key={poll.id} className={poll.closed ? "opacity-80" : undefined}>
              <CardHeader className="gap-1">
                <CardTitle className="break-words">{poll.question}</CardTitle>
                <p className="text-xs text-muted-foreground">
                  {poll.closed ? "Beendet" : poll.multiple ? "Mehrfachauswahl" : "Eine Antwort"} ·{" "}
                  {poll.voters} {poll.voters === 1 ? "Stimme" : "Stimmen"}
                </p>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <PollOptions
                  groupId={group.id}
                  multiple={poll.multiple}
                  closed={poll.closed}
                  options={poll.options}
                  voters={poll.voters}
                  mine={poll.mine}
                />
                {canPost && (
                  <div className="flex gap-2">
                    <form action={setPollClosedAction}>
                      <input type="hidden" name="groupId" value={group.id} />
                      <input type="hidden" name="pollId" value={poll.id} />
                      <input type="hidden" name="closed" value={String(!poll.closed)} />
                      <Button type="submit" variant="outline" size="sm">
                        {poll.closed ? <LockOpen /> : <Lock />}
                        {poll.closed ? "Wieder öffnen" : "Beenden"}
                      </Button>
                    </form>
                    <form action={deletePollAction}>
                      <input type="hidden" name="groupId" value={group.id} />
                      <input type="hidden" name="pollId" value={poll.id} />
                      <Button type="submit" variant="outline" size="sm">
                        <Trash2 />
                        Löschen
                      </Button>
                    </form>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </section>
      )}

      <h2 className="text-lg font-semibold">Beiträge</h2>

      {visiblePosts.length === 0 && (
        <p className="text-sm text-muted-foreground">Keine aktuellen Beiträge.</p>
      )}

      <ul className="flex flex-col gap-3">
        {visiblePosts.map((p) => (
          <li key={p.id}>
            <Card className={p.pinned ? "border-primary/50" : undefined}>
              <CardHeader className="gap-1">
                <CardTitle className="flex items-start justify-between gap-2">
                  <span className="min-w-0 break-words">{p.title}</span>
                  {p.pinned && <Pin className="mt-1 size-4 shrink-0 text-primary" aria-label="Angepinnt" />}
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  {p.profiles?.display_name ?? "Ehemaliges Mitglied"} · {dateFormat.format(new Date(p.created_at))}
                </p>
              </CardHeader>
              {(p.body || canPost) && (
                <CardContent className="flex flex-col gap-3">
                  {p.body && <LinkedText text={p.body} />}
                  {canPost && (
                    <div className="flex gap-2">
                      <form action={togglePinAction}>
                        <input type="hidden" name="groupId" value={group.id} />
                        <input type="hidden" name="postId" value={p.id} />
                        <input type="hidden" name="pinned" value={String(!p.pinned)} />
                        <Button type="submit" variant="outline" size="sm">
                          {p.pinned ? <PinOff /> : <Pin />}
                          {p.pinned ? "Lösen" : "Anpinnen"}
                        </Button>
                      </form>
                      <form action={deletePostAction}>
                        <input type="hidden" name="groupId" value={group.id} />
                        <input type="hidden" name="postId" value={p.id} />
                        <Button type="submit" variant="outline" size="sm">
                          <Trash2 />
                          Löschen
                        </Button>
                      </form>
                    </div>
                  )}
                </CardContent>
              )}
            </Card>
          </li>
        ))}
      </ul>

      {showAll ? (
        <Link href="?" className="text-sm text-primary underline underline-offset-4">
          Nur aktuelle Einträge anzeigen
        </Link>
      ) : (
        hiddenCount > 0 && (
          <Link href="?alle=1" className="text-sm text-primary underline underline-offset-4">
            Ältere und beendete Einträge anzeigen ({hiddenCount})
          </Link>
        )
      )}
    </div>
  );
}
