import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { inviteTokenSchema } from "@/lib/validation/groups";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AcceptInviteForm } from "./accept-invite-form";

export const metadata: Metadata = { title: "Einladung" };

export default async function InvitePage({
  params,
}: PageProps<"/einladung/[token]">) {
  // The proxy sends signed-out visitors to /login?next=/einladung/<token>.
  await getCurrentUser();

  const { token } = await params;
  const parsed = inviteTokenSchema.safeParse(token);

  const supabase = await createClient();
  const preview = parsed.success
    ? (await supabase.rpc("get_invite_preview", { p_token: parsed.data })).data?.[0]
    : undefined;

  if (preview?.already_member) redirect(`/g/${preview.group_id}`);

  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">
            {preview ? "Einladung" : "Einladung ungültig"}
          </CardTitle>
          <CardDescription>
            {preview
              ? `Du wurdest zur Gruppe "${preview.group_name}" eingeladen.`
              : "Dieser Einladungslink ist ungültig oder abgelaufen. Frage nach einem neuen Link."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {preview && parsed.success ? (
            <AcceptInviteForm token={parsed.data} />
          ) : (
            <Button asChild variant="outline" className="w-full">
              <Link href="/gruppen">Zu deinen Gruppen</Link>
            </Button>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
