-- ============================================================================
-- 0018 — Security + performance hardening (Supabase advisor findings)
-- ============================================================================
-- Clears three advisor lints on the live project:
--
--   1. anon_/authenticated_security_definer_function_executable:
--      public.handle_new_user() is SECURITY DEFINER and was executable by
--      anon and authenticated (via the default PUBLIC grant), so it was
--      exposed as /rest/v1/rpc/handle_new_user. It's a trigger function, so
--      PostgREST callers can't actually run it ("trigger functions can only
--      be called as triggers"), but it should not be in the API surface.
--      Revoking EXECUTE doesn't affect the on_auth_user_created trigger:
--      Postgres checks EXECUTE on a trigger function only at CREATE TRIGGER
--      time, never when the trigger fires. The revoke must include PUBLIC,
--      because anon and authenticated otherwise inherit it from there (same
--      pattern as 0012's trigger functions).
--
--   2. function_search_path_mutable: public.set_updated_at() (0001) had no
--      pinned search_path. Its body only calls now(), which lives in
--      pg_catalog and always resolves, so an empty search_path is safe.
--      ALTER FUNCTION ... SET keeps the body and every trigger that uses it
--      untouched.
--
--   3. unindexed_foreign_keys: three FKs had no covering index, so a cascade
--      delete from the parent (auth.users / profiles) scans the child table.
--      resume_experience.user_id and resume_projects.user_id are also the
--      columns their *_own RLS policies filter on.
--      The tables are small, so a plain CREATE INDEX (brief write lock) is
--      fine and stays transaction-safe. CONCURRENTLY can't run in a
--      transaction.
--
-- Idempotent: REVOKE and ALTER FUNCTION ... SET are repeatable, and the
-- indexes use `if not exists`. Independent of 0017; either may go first.

-- ── 1. handle_new_user: remove from the RPC surface ─────────────────────────
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ── 2. set_updated_at: pin search_path ──────────────────────────────────────
alter function public.set_updated_at() set search_path = '';

-- ── 3. Covering indexes for unindexed foreign keys ──────────────────────────
create index if not exists employer_saved_candidates_candidate_id_idx
  on public.employer_saved_candidates (candidate_id);

create index if not exists resume_experience_user_id_idx
  on public.resume_experience (user_id);

create index if not exists resume_projects_user_id_idx
  on public.resume_projects (user_id);
