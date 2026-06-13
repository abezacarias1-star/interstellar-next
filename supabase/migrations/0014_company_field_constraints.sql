-- ============================================================================
-- 0014 — DB backstop for company field invariants (Level 3 review follow-up)
-- ============================================================================
-- lib/company.ts validates the onboarding wizard, but RLS lets any employer
-- insert companies directly via PostgREST — the invariants the app documents
-- must also hold at the database. Mirrors the 0013 title check.
--   * name: non-blank, <= 120 chars
--   * website: when present, absolute http(s) URL <= 200 chars (blocks
--     javascript:/data: schemes from ever being stored, regardless of client)

alter table public.companies
  drop constraint if exists companies_name_length_check;
alter table public.companies
  add constraint companies_name_length_check
  check (char_length(btrim(name)) between 1 and 120);

alter table public.companies
  drop constraint if exists companies_website_check;
alter table public.companies
  add constraint companies_website_check
  check (
    website is null
    or (char_length(website) <= 200 and website ~* '^https?://')
  );
