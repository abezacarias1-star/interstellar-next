import type { ValidatedCompany } from "@/lib/company";
import { getSupabaseServerClient } from "@/lib/supabase/server";

// Supabase data layer for employer companies (companies + company_members,
// migrations 0012/0013). Queries run as the session user; RLS is the real
// gate — company_members_select shows users their own membership rows, and
// companies_insert_employer + the on_company_created trigger handle
// creation/seating atomically.

/**
 * Whether the signed-in user belongs to any company. Drives the (portal)
 * membership gate. Fails closed to `false`: a lookup glitch routes the user
 * to onboarding (which re-checks) — it can never fabricate a membership.
 */
export async function hasCompanyMembership(): Promise<boolean> {
  const supabase = await getSupabaseServerClient();

  const { data, error } = await supabase
    .from("company_members")
    .select("company_id")
    .limit(1);

  if (error) {
    console.error("[company] membership lookup failed:", error.message);
    return false;
  }

  return (data ?? []).length > 0;
}

/**
 * Create a company as the signed-in employer. The on_company_created trigger
 * (migration 0012) seats the creator as its admin in the same statement; we
 * then stamp their job title onto that membership row. Throws when the
 * company insert fails (RLS rejects non-employers); a failed title write is
 * non-fatal — the company exists and the user is seated, so onboarding
 * should still complete.
 *
 * Returns the new company id.
 */
export async function createCompany(
  employerId: string,
  input: ValidatedCompany,
): Promise<string> {
  const supabase = await getSupabaseServerClient();

  const { data, error } = await supabase
    .from("companies")
    .insert({ name: input.name, website: input.website })
    .select("id")
    .single();

  if (error) throw new Error(error.message);
  const companyId = (data as { id: string }).id;

  if (input.title) {
    const { error: titleError } = await supabase
      .from("company_members")
      .update({ title: input.title })
      .eq("company_id", companyId)
      .eq("employer_id", employerId);

    if (titleError) {
      console.error("[company] title write failed:", titleError.message);
    }
  }

  return companyId;
}
