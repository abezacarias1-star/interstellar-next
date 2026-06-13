-- ============================================================================
-- 0011 — Employer Pipeline: saved candidates (Path B)
-- ============================================================================
-- Employers bookmark candidates from the Talent Radar into a shortlist.
-- One row per (employer, candidate) pair — the composite PK makes saves
-- naturally idempotent (upsert on conflict do nothing).
--
-- RLS: employers manage only their own shortlist. Inserts additionally
-- require public.is_employer() (0010) so students cannot build shortlists
-- even if they discover the table. Select/delete need no is_employer()
-- check — non-employers can never have rows to see or remove, since
-- employer_id = auth.uid() is enforced at insert.

create table if not exists public.employer_saved_candidates (
  employer_id  uuid        not null references auth.users (id)      on delete cascade,
  candidate_id uuid        not null references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (employer_id, candidate_id)
);

alter table public.employer_saved_candidates enable row level security;

drop policy if exists "saved_candidates_select_own" on public.employer_saved_candidates;
drop policy if exists "saved_candidates_insert_own" on public.employer_saved_candidates;
drop policy if exists "saved_candidates_delete_own" on public.employer_saved_candidates;

create policy "saved_candidates_select_own" on public.employer_saved_candidates
  for select to authenticated
  using (employer_id = auth.uid());

create policy "saved_candidates_insert_own" on public.employer_saved_candidates
  for insert to authenticated
  with check (employer_id = auth.uid() and public.is_employer());

create policy "saved_candidates_delete_own" on public.employer_saved_candidates
  for delete to authenticated
  using (employer_id = auth.uid());
