"use server";

import { revalidatePath } from "next/cache";

import { resetConversation } from "@/lib/stella.server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function resetStellaConversationAction(): Promise<
  { error: string } | { ok: true }
> {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in." };

  try {
    await resetConversation(user.id);
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to reset.",
    };
  }

  revalidatePath("/resume");
  return { ok: true };
}
