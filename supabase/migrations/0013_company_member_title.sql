-- ============================================================================
-- 0013 — company_members.title (Employer Onboarding Level 3)
-- ============================================================================
-- The onboarding wizard collects the creator's job title ("Director of
-- Recruiting"). It's member metadata — one person can hold different titles
-- at different companies — so it lives on the join row, not the profile.
-- Distinct from `role`, which is the RBAC level ('admin' | 'recruiter').
--
-- No RLS changes: the existing company_members policies already cover the
-- column (members read their own row; admins update rows in their company).

alter table public.company_members
  add column if not exists title text not null default '';

alter table public.company_members
  drop constraint if exists company_members_title_length_check;
alter table public.company_members
  add constraint company_members_title_length_check
  check (char_length(title) <= 120);
