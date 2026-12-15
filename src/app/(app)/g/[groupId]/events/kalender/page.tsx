import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { ArrowLeft } from "lucide-react";
import { requireGroup } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { rotateCalendarTokenAction } from "@/lib/actions/calendar";
import { CopyField } from "./copy-field";

export const metadata: Metadata = { title: "Kalender abonnieren" };

export default async function CalendarSubscriptionPage({
  params,
}: PageProps<"/g/[groupId]/events/kalender">) {
  const { groupId } = await params;
  const { group } = await requireGroup(groupId);

  const supabase = await createClient();
  const { data: token } = await supabase.rpc("get_calendar_token");

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const httpsUrl = token ? `https://${host}/kalender/${token}` : "";
  const webcalUrl = token ? `webcal://${host}/kalender/${token}` : "";

  return (
    <div className="flex flex-col gap-4">
      <Link
        href={`/g/${group.id}/events`}
        className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Alle Events
      </Link>
      <h1 className="text-2xl font-semibold">Kalender abonnieren</h1>

      {!token ? (
        <p role="alert" className="text-sm text-destructive">
          Der Kalenderlink konnte nicht erstellt werden.
        </p>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Dein persönlicher Link</CardTitle>
              <CardDescription>
                Enthält alle bestätigten Events deiner Gruppen. Events, bei denen du abgesagt hast,
                erscheinen nicht. Änderungen kommen automatisch an, Apple Kalender prüft
                abonnierte Kalender regelmäßig, meist stündlich.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <Button asChild>
                <a href={webcalUrl}>In Kalender öffnen</a>
              </Button>
              <CopyField value={httpsUrl} />
              <p className="text-xs text-muted-foreground">
                Wer diesen Link kennt, sieht deine Events. Gib ihn nicht weiter. Falls das doch
                passiert ist, erneuere ihn unten, der alte Link funktioniert dann nicht mehr.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>So geht es am iPhone</CardTitle>
            </CardHeader>
            <CardContent className="text-sm">
              <ol className="list-decimal space-y-1 pl-5">
                <li>Oben auf „In Kalender öffnen“ tippen und das Abonnement bestätigen.</li>
                <li>
                  Alternativ: Einstellungen, Kalender, Accounts, Account hinzufügen, Andere,
                  Kalenderabo hinzufügen, und den kopierten Link einfügen.
                </li>
                <li>Am Mac: Kalender, Ablage, Neues Kalenderabonnement, Link einfügen.</li>
              </ol>
            </CardContent>
          </Card>

          <form action={rotateCalendarTokenAction}>
            <input type="hidden" name="groupId" value={group.id} />
            <Button type="submit" variant="outline">
              Link erneuern
            </Button>
          </form>
        </>
      )}
    </div>
  );
}
