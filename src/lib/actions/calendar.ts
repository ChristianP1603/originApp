"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { groupIdSchema } from "@/lib/validation/groups";

export async function rotateCalendarTokenAction(formData: FormData): Promise<void> {
  await getCurrentUser();
  const groupId = groupIdSchema.safeParse(formData.get("groupId"));
  if (!groupId.success) return;

  const supabase = await createClient();
  const { error } = await supabase.rpc("rotate_calendar_token");
  if (error) console.error("rotate_calendar_token failed", error.code);

  revalidatePath(`/g/${groupId.data}/events/kalender`);
}
