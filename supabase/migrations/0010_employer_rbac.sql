-- ============================================================================
-- 0010 — Employer RBAC (Path A)
-- ============================================================================
-- Locks the talent directory down to employer accounts:
--   * profiles.account_type ('student' | 'employer'), default 'student' for
--     all existing rows and new signups (handle_new_user inserts (id) only,
--     so the column default applies).
--   * public.is_employer() — SECURITY DEFINER helper so the profiles policy
--     can consult profiles.account_type for the *requesting* user without
--     tripping Postgres's "infinite recursion detected in policy" error
--     (a policy on a table may not re-enter that table's own RLS).
--   * talent_directory_select now requires the requester to be an employer
--     AND the target row to be discoverable. Students keep reading their own
--     row via profiles_select_own (permissive policies OR together), but can
--     no longer enumerate the talent pool.

alter table public.profiles
  add column if not exists account_type text not null default 'student';

-- Two-state role for now; widen deliberately if more roles ever land.
alter table public.profiles
  drop constraint if exists profiles_account_type_check;
alter table public.profiles
  add constraint profiles_account_type_check
  check (account_type in ('student', 'employer'));

-- Requesting user's role, evaluated outside RLS. STABLE: one lookup per
-- statement. Empty search_path per Supabase SECURITY DEFINER guidance —
-- references must be schema-qualified.
create or replace function public.is_employer()
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and account_type = 'employer'
  );
$$;

revoke all on function public.is_employer() from public;
grant execute on function public.is_employer() to authenticated;

-- Replace the Phase 4 policy with the employer-gated version.
drop policy if exists "talent_directory_select" on public.profiles;

create policy "talent_directory_select" on public.profiles
  for select to authenticated
  using (discoverable and public.is_employer());
