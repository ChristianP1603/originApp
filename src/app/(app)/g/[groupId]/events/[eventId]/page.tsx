import { canManageEvents } from "@/lib/auth/roles";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, ExternalLink, MapPin, Pencil, Trash2 } from "lucide-react";
import { isUuid, requireGroup } from "@/lib/auth/dal";
import { loadEvent } from "@/lib/data/events";
import { loadCoverUrls, loadPhotos } from "@/lib/data/photos";
import { PhotoGrid } from "@/components/photos/photo-grid";
import { PhotoUpload } from "@/components/photos/photo-upload";
import {
  formatDateRange,
  formatWhen,
  formatDay,
  groupProgramByDay,
  rankPollOptions,
  summarizeRsvps,
  type Response,
} from "@/lib/domain/events";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  confirmDateAction,
  deleteCommentAction,
  deleteDateOptionAction,
  deleteEventAction,
  deleteProgramItemAction,
  setRsvpAction,
  voteDateAction,
} from "@/lib/actions/events";
import { cn } from "@/lib/utils";
import { ChoiceButtons as ChoiceButtonsClient } from "./choice-buttons";
import { CommentForm, DateOptionForm, ProgramItemForm } from "./event-forms";

export const metadata: Metadata = { title: "Event" };

const RESPONSE_LABEL: Record<Response, string> = {
  yes: "Dabei",
  maybe: "Vielleicht",
  no: "Absage",
};
const RESPONSES: Response[] = ["yes", "maybe", "no"];
const RESPONSE_OPTIONS = RESPONSES.map((r) => ({ value: r, label: RESPONSE_LABEL[r] }));

const timeFormat = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Berlin",
});

export default async function EventPage({
  params,
}: PageProps<"/g/[groupId]/events/[eventId]">) {
  const { groupId, eventId } = await params;
  if (!isUuid(eventId)) notFound();

  const { group, role, user } = await requireGroup(groupId);
  const event = await loadEvent(group.id, eventId);
  if (!event) notFound();

  const canManage = canManageEvents(role);
  const [photos, coverUrls] = await Promise.all([
    loadPhotos(group.id, user.id, { eventId: event.id }),
    loadCoverUrls([{ id: event.id, coverPhotoId: event.coverPhotoId }]),
  ]);
  const coverSrc = coverUrls.get(event.id) ?? event.coverImage;
  const names = new Map(event.members.map((m) => [m.id, m.name]));
  const nameOf = (id: string) => names.get(id) ?? "Ehemaliges Mitglied";

  const rsvp = summarizeRsvps(event.rsvps);
  const myRsvp = event.rsvps.find((r) => r.userId === user.id)?.response;
  const program = groupProgramByDay(event.program);
  const ranked = new Map(rankPollOptions(event.pollOptions).map((r) => [r.id, r]));
  const hidden = { groupId: group.id, eventId: event.id };
  const pending = event.members.filter((m) => !event.rsvps.some((r) => r.userId === m.id));

  return (
    <div className="flex flex-col gap-5">
      <Link
        href={`/g/${group.id}/events`}
        className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Alle Events
      </Link>

      {coverSrc && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={coverSrc}
          alt=""
          className="aspect-[2/1] w-full rounded-xl border object-cover"
        />
      )}

      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">{event.title}</h1>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <CalendarDays className="size-4 shrink-0" />
          {event.startDate && event.endDate
            ? formatWhen(event.startDate, event.endDate, event.startTime, event.endTime)
            : "Termin wird abgestimmt"}
        </p>
        {(event.locationText || event.locationUrl) && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="size-4 shrink-0" />
            <span className="min-w-0 truncate">{event.locationText ?? event.locationUrl}</span>
            {event.locationUrl && (
              <a
                href={event.locationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex shrink-0 items-center gap-1 underline underline-offset-4"
              >
                Link öffnen
                <ExternalLink className="size-3.5" />
              </a>
            )}
          </p>
        )}
        {event.description && (
          <p className="whitespace-pre-wrap break-words text-sm">{event.description}</p>
        )}
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Teilnahme</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <ChoiceButtonsClient
            action={setRsvpAction}
            hidden={hidden}
            current={myRsvp}
            options={RESPONSE_OPTIONS}
          />
          <dl className="flex flex-col gap-1 text-sm">
            {RESPONSES.map((r) => (
              <div key={r} className="flex gap-2">
                <dt className="w-24 shrink-0 text-muted-foreground">
                  {RESPONSE_LABEL[r]} ({rsvp.counts[r]})
                </dt>
                <dd className="min-w-0">{rsvp[r].map(nameOf).join(", ") || "-"}</dd>
              </div>
            ))}
            <div className="flex gap-2">
              <dt className="w-24 shrink-0 text-muted-foreground">Offen ({pending.length})</dt>
              <dd className="min-w-0">{pending.map((m) => m.name).join(", ") || "-"}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Fotos</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <PhotoUpload groupId={group.id} eventId={event.id} />
          {photos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Noch keine Fotos.</p>
          ) : (
            <PhotoGrid
              groupId={group.id}
              userId={user.id}
              canModerate={canManage}
              coverPhotoId={event.coverPhotoId}
              photos={photos}
            />
          )}
        </CardContent>
      </Card>

      {event.status === "planning" && (
        <Card>
          <CardHeader>
            <CardTitle>Terminabstimmung</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {event.pollOptions.length === 0 && (
              <p className="text-sm text-muted-foreground">Noch keine Terminvorschläge.</p>
            )}
            {[...event.pollOptions]
              .sort((a, b) => (a.startDate < b.startDate ? -1 : 1))
              .map((o) => {
                const r = ranked.get(o.id);
                const mine = o.votes.find((v) => v.userId === user.id)?.response;
                return (
                  <div
                    key={o.id}
                    className={cn("flex flex-col gap-2 rounded-md border p-3", r?.leading && "border-primary")}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium">{formatDateRange(o.startDate, o.endDate)}</p>
                      <p className="text-xs text-muted-foreground">
                        {r?.yes ?? 0} Ja · {r?.maybe ?? 0} Vielleicht · {r?.no ?? 0} Nein
                        {r?.leading ? " · vorne" : ""}
                      </p>
                    </div>
                    <ChoiceButtonsClient
                      action={voteDateAction}
                      hidden={{ ...hidden, optionId: o.id }}
                      current={mine}
                      options={RESPONSE_OPTIONS}
                    />
                    {canManage && (
                      <div className="flex gap-2">
                        <form action={confirmDateAction}>
                          <input type="hidden" name="groupId" value={group.id} />
                          <input type="hidden" name="eventId" value={event.id} />
                          <input type="hidden" name="id" value={o.id} />
                          <Button type="submit" size="sm">
                            Termin festlegen
                          </Button>
                        </form>
                        <form action={deleteDateOptionAction}>
                          <input type="hidden" name="groupId" value={group.id} />
                          <input type="hidden" name="eventId" value={event.id} />
                          <input type="hidden" name="id" value={o.id} />
                          <Button type="submit" size="sm" variant="outline">
                            Entfernen
                          </Button>
                        </form>
                      </div>
                    )}
                  </div>
                );
              })}
            {canManage && <DateOptionForm groupId={group.id} eventId={event.id} />}
          </CardContent>
        </Card>
      )}

      {(program.length > 0 || canManage) && (
        <Card>
          <CardHeader>
            <CardTitle>Programm</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {program.length === 0 && (
              <p className="text-sm text-muted-foreground">Noch kein Programm.</p>
            )}
            {program.map((day) => (
              <section key={day.day} className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold">{formatDay(day.day)}</h3>
                <ul className="flex flex-col gap-2">
                  {day.items.map((item) => (
                    <li key={item.id} className="flex items-start justify-between gap-2 text-sm">
                      <div className="min-w-0">
                        <p className="break-words">
                          {item.isAlternative && (
                            <span className="mr-2 text-xs text-muted-foreground">Alternative</span>
                          )}
                          {item.title}
                        </p>
                        {item.description && (
                          <p className="whitespace-pre-wrap break-words text-muted-foreground">
                            {item.description}
                          </p>
                        )}
                      </div>
                      {canManage && (
                        <form action={deleteProgramItemAction}>
                          <input type="hidden" name="groupId" value={group.id} />
                          <input type="hidden" name="eventId" value={event.id} />
                          <input type="hidden" name="id" value={item.id} />
                          <Button type="submit" size="icon" variant="ghost" aria-label="Programmpunkt löschen">
                            <Trash2 />
                          </Button>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {canManage && (
              <ProgramItemForm
                groupId={group.id}
                eventId={event.id}
                defaultDay={event.startDate ?? ""}
              />
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Wünsche und Kommentare</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {event.comments.length === 0 && (
            <p className="text-sm text-muted-foreground">Noch keine Kommentare.</p>
          )}
          <ul className="flex flex-col gap-3">
            {event.comments.map((c) => (
              <li key={c.id} className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">
                    {nameOf(c.userId)} · {timeFormat.format(new Date(c.createdAt))}
                  </p>
                  <p className="whitespace-pre-wrap break-words text-sm">{c.body}</p>
                </div>
                {(c.userId === user.id || canManageEvents(role)) && (
                  <form action={deleteCommentAction}>
                    <input type="hidden" name="groupId" value={group.id} />
                    <input type="hidden" name="eventId" value={event.id} />
                    <input type="hidden" name="id" value={c.id} />
                    <Button type="submit" size="icon" variant="ghost" aria-label="Kommentar löschen">
                      <Trash2 />
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
          <CommentForm groupId={group.id} eventId={event.id} />
        </CardContent>
      </Card>

      {canManage && (
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href={`/g/${group.id}/events/${event.id}/bearbeiten`}>
              <Pencil />
              Bearbeiten
            </Link>
          </Button>
          <form action={deleteEventAction}>
            <input type="hidden" name="groupId" value={group.id} />
            <input type="hidden" name="eventId" value={event.id} />
            <Button type="submit" variant="outline">
              <Trash2 />
              Event löschen
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
