"use server";

import { revalidatePath } from "next/cache";

import { errorResult, type ErrorCode } from "@/lib/errors";
import { resetConversation } from "@/lib/stella.server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function resetStellaConversationAction(): Promise<
  { error: string; code: ErrorCode } | { ok: true }
> {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return errorResult(null, "unauthenticated");

  try {
    await resetConversation(user.id);
  } catch (err) {
    return errorResult(err, "persist_failed");
  }

  revalidatePath("/resume");
  return { ok: true };
}
