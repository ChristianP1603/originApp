import type { Metadata } from "next";
import { requireGroup } from "@/lib/auth/dal";
import { ROLE_LABEL, canAdministerGroup, canAssignRoles } from "@/lib/auth/roles";
import { loadExpenseOverview } from "@/lib/data/expenses";
import { formatCents } from "@/lib/domain/money";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  removeMemberAction,
  revokeInviteAction,
  setMemberRoleAction,
} from "@/lib/actions/groups";
import { InviteCreator } from "./invite-creator";
import { InviteLink } from "./invite-link";
import { RenameGroup } from "./rename-group";

export const metadata: Metadata = { title: "Gruppe" };


const dateFormat = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Berlin",
});

export default async function GroupSettingsPage({
  params,
}: PageProps<"/g/[groupId]/einstellungen">) {
  const { groupId } = await params;
  const { group, role, user } = await requireGroup(groupId);
  const isAdmin = canAdministerGroup(role);
  const canAssign = canAssignRoles(role);

  const supabase = await createClient();
  const { balances } = isAdmin
    ? await loadExpenseOverview(groupId, null)
    : { balances: {} as Record<string, number> };

  const { data: members } = await supabase
    .from("group_members")
    .select("user_id, role, joined_at, profiles!inner(display_name)")
    .eq("group_id", group.id)
    .order("joined_at", { ascending: true });

  // RLS returns invites to admins only; plain members get an empty list.
  const { data: invites } = isAdmin
    ? await supabase
        .from("group_invites")
        .select("id, token, expires_at")
        .eq("group_id", group.id)
        .is("revoked_at", null)
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
    : { data: [] };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{group.name}</h1>

      {isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>Gruppe bearbeiten</CardTitle>
          </CardHeader>
          <CardContent>
            <RenameGroup groupId={group.id} name={group.name} />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Mitglieder</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {(members ?? []).map((m) => (
              <li key={m.user_id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {m.profiles.display_name}
                    {m.user_id === user.id && " (du)"}
                  </p>
                  <p className="text-xs text-muted-foreground">{ROLE_LABEL[m.role]}</p>
                  {isAdmin && (balances[m.user_id] ?? 0) !== 0 && (
                    <p className="text-xs text-destructive">
                      Offener Saldo: {formatCents(balances[m.user_id])}. Beim Entfernen bleiben seine
                      Ausgaben erhalten.
                    </p>
                  )}
                </div>
                {canAssign && (m.role === "member" || m.role === "orga") && (
                  <form action={setMemberRoleAction}>
                    <input type="hidden" name="groupId" value={group.id} />
                    <input type="hidden" name="userId" value={m.user_id} />
                    <input
                      type="hidden"
                      name="role"
                      value={m.role === "orga" ? "member" : "orga"}
                    />
                    <Button type="submit" variant="outline" size="sm">
                      {m.role === "orga" ? "Orga entziehen" : "Zu Orga machen"}
                    </Button>
                  </form>
                )}
                {isAdmin && (m.role === "member" || m.role === "orga") && (
                  <form action={removeMemberAction}>
                    <input type="hidden" name="groupId" value={group.id} />
                    <input type="hidden" name="userId" value={m.user_id} />
                    {(balances[m.user_id] ?? 0) !== 0 && (
                      <input type="hidden" name="force" value="1" />
                    )}
                    <Button type="submit" variant="outline" size="sm">
                      {(balances[m.user_id] ?? 0) !== 0 ? "Trotzdem entfernen" : "Entfernen"}
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>Einladungslinks</CardTitle>
            <CardDescription>
              Wer den Link hat und angemeldet ist, kann der Gruppe beitreten.
              Gib Links nur an Personen weiter, die dabei sein sollen.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <InviteCreator groupId={group.id} />
            <ul className="flex flex-col gap-3">
              {(invites ?? []).map((invite) => (
                <li key={invite.id} className="flex flex-col gap-1 rounded-md border p-3">
                  <InviteLink token={invite.token} />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">
                      Gültig bis {dateFormat.format(new Date(invite.expires_at))}
                    </span>
                    <form action={revokeInviteAction}>
                      <input type="hidden" name="groupId" value={group.id} />
                      <input type="hidden" name="inviteId" value={invite.id} />
                      <Button type="submit" variant="outline" size="sm">
                        Widerrufen
                      </Button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
