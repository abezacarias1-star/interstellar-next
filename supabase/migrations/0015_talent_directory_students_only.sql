-- ============================================================================
-- 0015 — Talent Radar shows students only (Level 4)
-- ============================================================================
-- The directory policy (0009, employer-gated in 0010) filtered on
-- `discoverable` but not on the TARGET row's account_type — and discoverable
-- defaults true for every profile, so employer accounts (including the
-- requester themselves) surfaced as "candidates" in the radar.
--
-- Candidates are students by definition: gate the row on account_type too.
-- profiles_select_own (0001) is permissive alongside this, so employers and
-- students alike keep reading their own row.

drop policy if exists "talent_directory_select" on public.profiles;

create policy "talent_directory_select" on public.profiles
  for select to authenticated
  using (
    discoverable
    and account_type = 'student'
    and public.is_employer()
  );
