import type { Metadata } from "next";
import { Pin, PinOff, Trash2 } from "lucide-react";
import { requireGroup } from "@/lib/auth/dal";
import { canManageEvents } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { splitLinks } from "@/lib/domain/linkify";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { deletePostAction, togglePinAction } from "@/lib/actions/pinboard";
import { PostForm } from "./post-form";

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

export default async function PinboardPage({ params }: PageProps<"/g/[groupId]/pinnwand">) {
  const { groupId } = await params;
  const { group, role } = await requireGroup(groupId);
  const canPost = canManageEvents(role);

  const supabase = await createClient();
  const { data: posts } = await supabase
    .from("pinboard_posts")
    .select("id, title, body, pinned, created_at, profiles(display_name)")
    .eq("group_id", group.id)
    .order("pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Pinnwand</h1>

      {canPost && (
        <Card>
          <CardHeader>
            <CardTitle>Neuer Beitrag</CardTitle>
          </CardHeader>
          <CardContent>
            <PostForm groupId={group.id} />
          </CardContent>
        </Card>
      )}

      {(posts ?? []).length === 0 && (
        <p className="text-sm text-muted-foreground">Noch keine Beiträge.</p>
      )}

      <ul className="flex flex-col gap-3">
        {(posts ?? []).map((p) => (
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
    </div>
  );
}
