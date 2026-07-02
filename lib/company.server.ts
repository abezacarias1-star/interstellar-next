import type {
  CompanyProfile,
  ValidatedCompany,
  ValidatedCompanyProfile,
} from "@/lib/company";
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

/**
 * The company the signed-in employer belongs to, shaped for the profile page.
 * Two-step on purpose: companies_select_authenticated (0012) lets any
 * authenticated user read *any* company, so we first read the caller's own
 * membership (RLS-scoped to their rows) to learn *which* company is theirs,
 * then fetch that row. Returns null when there's no membership or on error —
 * the (portal) gate already guarantees a membership for anyone reaching the
 * page, so null here means a transient glitch, which the page renders softly.
 */
export async function fetchMyCompany(): Promise<CompanyProfile | null> {
  const supabase = await getSupabaseServerClient();

  const { data: memberships, error: membershipError } = await supabase
    .from("company_members")
    .select("company_id")
    .limit(1);

  if (membershipError) {
    console.error("[company] membership lookup failed:", membershipError.message);
    return null;
  }

  const companyId = memberships?.[0]?.company_id;
  if (!companyId) return null;

  const { data, error } = await supabase
    .from("companies")
    .select("id, name, industry, website, logo_url, description")
    .eq("id", companyId)
    .maybeSingle();

  if (error) {
    console.error("[company] profile fetch failed:", error.message);
    return null;
  }
  if (!data) return null;

  return {
    id: data.id,
    name: data.name,
    industry: data.industry ?? "",
    website: data.website,
    logoUrl: data.logo_url,
    description: data.description ?? "",
  };
}

/**
 * Persist edits to a company. Scoped by id, but RLS (companies_update_admin,
 * 0012) is the real gate — only an admin of that company may write, so a
 * non-admin (or a forged id) updates zero rows. Throws on error.
 */
export async function updateCompany(
  companyId: string,
  input: ValidatedCompanyProfile,
): Promise<void> {
  const supabase = await getSupabaseServerClient();

  const { error } = await supabase
    .from("companies")
    .update({
      name: input.name,
      industry: input.industry,
      website: input.website,
      logo_url: input.logoUrl,
      description: input.description,
    })
    .eq("id", companyId);

  if (error) throw new Error(error.message);
}
