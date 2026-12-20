import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requireGroup } from "@/lib/auth/dal";
import { formatCents } from "@/lib/domain/money";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Aktivität" };

const dateTime = new Intl.DateTimeFormat("de-AT", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Vienna",
});

const TEXT: Record<string, string> = {
  expense_created: "hat die Ausgabe hinzugefügt",
  expense_updated: "hat die Ausgabe geändert",
  expense_deleted: "hat die Ausgabe gelöscht",
  settlement_created: "hat eine Ausgleichszahlung erfasst",
  settlement_deleted: "hat eine Ausgleichszahlung gelöscht",
  trip_created: "hat den Urlaub angelegt",
  trip_updated: "hat den Urlaub geändert",
  trip_deleted: "hat den Urlaub gelöscht",
  comment_created: "hat kommentiert",
};

export default async function ActivityPage({ params }: PageProps<"/g/[groupId]/ausgaben/aktivitaet">) {
  const { groupId } = await params;
  const { group } = await requireGroup(groupId);
  const supabase = await createClient();

  const [{ data: rows }, { data: members }] = await Promise.all([
    supabase
      .from("expense_activity")
      .select("id, actor_id, kind, summary, amount_cents, created_at")
      .eq("group_id", group.id)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("group_members").select("user_id, profiles!inner(display_name)").eq("group_id", group.id),
  ]);
  const names = new Map((members ?? []).map((m) => [m.user_id, m.profiles.display_name]));

  return (
    <div className="flex flex-col gap-4">
      <Link href={`/g/${group.id}/ausgaben`} className="flex w-fit items-center gap-1 text-sm text-muted-foreground">
        <ChevronLeft className="size-4" /> Ausgaben
      </Link>
      <Card>
        <CardHeader>
          <CardTitle>Aktivität</CardTitle>
        </CardHeader>
        <CardContent>
          {(rows ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">Noch keine Aktivität.</p>
          ) : (
            <ul className="flex flex-col divide-y rounded-md border">
              {(rows ?? []).map((r) => (
                <li key={r.id} className="flex flex-col gap-1 p-3 text-sm">
                  <p>
                    <span className="font-medium">{r.actor_id ? (names.get(r.actor_id) ?? "Unbekannt") : "Unbekannt"}</span>{" "}
                    {TEXT[r.kind] ?? r.kind}
                  </p>
                  <p className="text-muted-foreground">
                    {r.summary}
                    {r.amount_cents !== null ? ` · ${formatCents(r.amount_cents)}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">{dateTime.format(new Date(r.created_at))}</p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
