import { getSupabaseServerClient } from "@/lib/supabase/server";

// Account-role lookup for RBAC gates (migration 0010). profiles.account_type
// defaults to 'student'; employers are upgraded explicitly. The select runs
// as the session user and reads their own row via profiles_select_own.

export type AccountType = "student" | "employer";

/**
 * The signed-in user's account type, or null when signed out. Fails closed:
 * any lookup problem (missing row, query error, unexpected value) reports
 * "student" so a glitch can never grant employer access.
 */
export async function getSessionAccountType(): Promise<AccountType | null> {
  const supabase = await getSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("account_type")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    console.error("[account] account_type lookup failed:", error.message);
    return "student";
  }

  return data?.account_type === "employer" ? "employer" : "student";
}
