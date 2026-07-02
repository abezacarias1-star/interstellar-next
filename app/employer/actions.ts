"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  validateCompanyInput,
  validateCompanyProfileInput,
  type CompanyField,
  type CompanyProfileField,
} from "@/lib/company";
import {
  createCompany,
  fetchMyCompany,
  hasCompanyMembership,
  updateCompany,
} from "@/lib/company.server";
import { errorResult, type ErrorCode } from "@/lib/errors";
import { saveCandidate, unsaveCandidate } from "@/lib/pipeline.server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export type ToggleSaveResult = { ok: true } | { error: string; code: ErrorCode };

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Save (or unsave) a candidate into the signed-in employer's pipeline.
 * RLS (migration 0011) is the real gate — employer_id = auth.uid() and
 * is_employer() are enforced by the database; this action just provides a
 * clean result shape for the optimistic UI to confirm or revert against.
 * No revalidatePath: the dashboard reads cookies (force-dynamic) and the
 * toggling client component owns the optimistic state.
 */
export async function setCandidateSavedAction(
  candidateId: string,
  saved: boolean,
): Promise<ToggleSaveResult> {
  if (typeof candidateId !== "string" || !UUID_RE.test(candidateId)) {
    return errorResult(null, "validation", "Invalid candidate.");
  }

  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return errorResult(null, "unauthenticated");

  try {
    if (saved) {
      await saveCandidate(user.id, candidateId);
    } else {
      await unsaveCandidate(user.id, candidateId);
    }
  } catch (err) {
    return errorResult(err, "persist_failed", "Couldn't update your pipeline.");
  }

  return { ok: true };
}

export type CreateCompanyResult = {
  error: string;
  code: ErrorCode;
  /** Set for validation failures so the form can flag the exact input. */
  field?: CompanyField;
};

/**
 * Level 3 onboarding: create the employer's company. Validation runs in
 * lib/company (pure, unit-tested); RLS (migration 0012) is the real gate —
 * companies_insert_employer rejects non-employer accounts and the
 * on_company_created trigger seats the creator as admin in the same
 * statement. On success this redirects to the dashboard, whose (portal)
 * layout re-checks membership against the fresh row.
 */
export async function createCompanyAction(input: {
  name: string;
  website: string;
  title: string;
}): Promise<CreateCompanyResult | void> {
  const validated = validateCompanyInput(input ?? {});
  if (!validated.ok) {
    return {
      ...errorResult(null, "validation", validated.error),
      field: validated.field,
    };
  }

  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return errorResult(null, "unauthenticated");

  // The UI gates (onboarding reverse-redirect, (portal) layout) don't protect
  // this endpoint — server actions are public POST routes. Re-check here so a
  // replayed call can't mint companies for an already-onboarded employer.
  if (await hasCompanyMembership()) {
    return errorResult(
      null,
      "validation",
      "You already belong to a company — head to your dashboard.",
    );
  }

  try {
    await createCompany(user.id, validated.value);
  } catch (err) {
    return errorResult(
      err,
      "persist_failed",
      "Couldn't create your company. Please try again.",
    );
  }

  // Outside the try block so the control-flow throw NEXT_REDIRECT uses to
  // navigate is never swallowed by the persist_failed handler.
  redirect("/employer/dashboard");
}

export type UpdateCompanyProfileResult =
  | { ok: true }
  | {
      error: string;
      code: ErrorCode;
      /** Set for validation failures so the form can flag the exact input. */
      field?: CompanyProfileField;
    };

/**
 * Level 6: save edits to the signed-in employer's company profile. Validation
 * runs in lib/company (pure, unit-tested); the company id is resolved
 * server-side from the session (never trusted from the client), and RLS
 * (companies_update_admin, migration 0012) is the real gate — only an admin of
 * that company may write. revalidatePath refreshes the server-rendered page so
 * the saved values show on the next render without a manual reload.
 */
export async function updateCompanyProfileAction(input: {
  name: string;
  industry: string;
  website: string;
  logoUrl: string;
  description: string;
}): Promise<UpdateCompanyProfileResult> {
  const validated = validateCompanyProfileInput(input ?? {});
  if (!validated.ok) {
    return {
      ...errorResult(null, "validation", validated.error),
      field: validated.field,
    };
  }

  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return errorResult(null, "unauthenticated");

  const company = await fetchMyCompany();
  if (!company) {
    return errorResult(
      null,
      "validation",
      "We couldn't find a company on your account.",
    );
  }

  try {
    await updateCompany(company.id, validated.value);
  } catch (err) {
    return errorResult(
      err,
      "persist_failed",
      "Couldn't save your company profile. Please try again.",
    );
  }

  revalidatePath("/employer/company");
  return { ok: true };
}
