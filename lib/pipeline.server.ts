import { getSupabaseServerClient } from "@/lib/supabase/server";

// Supabase data layer for the employer pipeline (employer_saved_candidates,
// migration 0011). All queries run as the session user; RLS scopes rows to
// employer_id = auth.uid() and inserts additionally require is_employer().

/**
 * The candidate ids the signed-in employer has saved, most-recently-saved
 * first. The returned Set preserves that order, so the pipeline view lists
 * candidates in save order (the dashboard only does membership .has() checks,
 * for which order is irrelevant). Errors (and signed-out sessions, which RLS
 * resolves to zero rows) degrade to an empty set — the UI simply shows
 * everything as unsaved.
 */
export async function fetchSavedCandidateIds(): Promise<Set<string>> {
  const supabase = await getSupabaseServerClient();

  const { data, error } = await supabase
    .from("employer_saved_candidates")
    .select("candidate_id")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[pipeline] saved-candidates query failed:", error.message);
    return new Set();
  }

  return new Set((data ?? []).map((row) => row.candidate_id));
}

/** Idempotent save — the composite PK makes repeats a no-op. Throws on error. */
export async function saveCandidate(
  employerId: string,
  candidateId: string,
): Promise<void> {
  const supabase = await getSupabaseServerClient();

  const { error } = await supabase.from("employer_saved_candidates").upsert(
    { employer_id: employerId, candidate_id: candidateId },
    { onConflict: "employer_id,candidate_id", ignoreDuplicates: true },
  );

  if (error) throw new Error(error.message);
}

/** Remove a candidate from the shortlist. Missing rows are a no-op. */
export async function unsaveCandidate(
  employerId: string,
  candidateId: string,
): Promise<void> {
  const supabase = await getSupabaseServerClient();

  const { error } = await supabase
    .from("employer_saved_candidates")
    .delete()
    .eq("employer_id", employerId)
    .eq("candidate_id", candidateId);

  if (error) throw new Error(error.message);
}
