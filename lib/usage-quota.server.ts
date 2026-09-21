import { getSupabaseServerClient } from "@/lib/supabase/server";

// Server-authoritative daily usage caps (migration 0017). Counters live in
// public.usage_quotas, which end users can read but never write:
// consume_daily_quota() (SECURITY DEFINER) is the only write path. It checks
// and increments in one atomic upsert keyed on the session user, so no user id
// is passed and concurrent requests can't overshoot the cap.

/** Buckets allowed by the usage_quotas_bucket_check constraint (0017). */
export type QuotaBucket = "document_upload";

/** One document budget per user per UTC day, shared by upload-resume and
 *  upload-transcript. */
export const UPLOAD_DAILY_CAP = 5;

/**
 * Spend one unit of the session user's `bucket` quota for the current UTC
 * day. Resolves `true` if the unit was granted and `false` if `dailyCap` is
 * already reached (nothing is spent then). Throws on a database error.
 */
export async function consumeDailyQuota(
  bucket: QuotaBucket,
  dailyCap: number,
): Promise<boolean> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase.rpc("consume_daily_quota", {
    p_bucket: bucket,
    p_daily_cap: dailyCap,
  });
  if (error) throw error;
  return data === true;
}
