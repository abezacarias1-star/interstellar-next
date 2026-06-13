-- ============================================================================
-- 0009 — Employer Talent Radar directory read (Phase 4)
-- ============================================================================
-- The employer dashboard (/employer/dashboard) lists student profiles as a
-- talent directory. Until now profiles were readable only by their owner
-- (profiles_select_own, 0001), so the directory query returned zero rows.
--
-- Design:
--   * profiles.discoverable (boolean, default true) — per-student consent
--     switch for appearing in employer discovery. The platform's profile
--     strength meter already pitches "Complete your profile to get
--     discovered", so discoverable-by-default matches the product promise;
--     a student-facing opt-out toggle lands with the settings page.
--   * talent_directory_select — any *authenticated* user may read
--     discoverable profiles. Dedicated employer accounts/roles do not exist
--     yet (employer auth is a later phase); until they do, the dashboard
--     requires a signed-in session, and anonymous visitors read zero rows
--     (the dashboard renders its empty state). When employer roles land,
--     tighten `to authenticated` to that role/claim in a follow-up
--     migration.
--   * Policies are permissive (OR'd), so profiles_select_own still lets
--     students read their own row even with discoverable = false.

alter table public.profiles
  add column if not exists discoverable boolean not null default true;

-- Idempotent re-run support, matching the 0001 convention.
drop policy if exists "talent_directory_select" on public.profiles;

create policy "talent_directory_select" on public.profiles
  for select to authenticated
  using (discoverable);
