-- ============================================================================
-- 0016 — Company Profile fields (Level 6: editable company profile)
-- ============================================================================
-- The onboarding wizard only captures name + website. The Company Profile
-- page lets admins flesh out the rest, so add the columns it edits:
--   * industry    — free-text sector ("Aerospace & Defense"), <= 120 chars
--   * description — "About us" blurb, <= 2000 chars
-- logo_url already exists (0012) but was never user-editable and so was never
-- constrained; now that the form writes it, add the same scheme/length guard
-- the website column carries (0014) so javascript:/data: URLs can never be
-- stored regardless of client.
--
-- Non-null with a '' default (mirrors company_members.title, 0013): keeps the
-- generated Row type a plain string and the form free of null handling. RLS is
-- unchanged — companies_update_admin (0012) already gates every column to the
-- company's admins, and companies_select_authenticated covers reads.

alter table public.companies
  add column if not exists industry text not null default '';

alter table public.companies
  add column if not exists description text not null default '';

-- ── Field invariants (DB backstop for lib/company.ts, mirrors 0014) ──────────

alter table public.companies
  drop constraint if exists companies_industry_length_check;
alter table public.companies
  add constraint companies_industry_length_check
  check (char_length(industry) <= 120);

alter table public.companies
  drop constraint if exists companies_description_length_check;
alter table public.companies
  add constraint companies_description_length_check
  check (char_length(description) <= 2000);

-- logo_url: when present, an absolute http(s) URL <= 500 chars. Existing rows
-- only ever have NULL here (onboarding never set it), so this is safe to add.
alter table public.companies
  drop constraint if exists companies_logo_url_check;
alter table public.companies
  add constraint companies_logo_url_check
  check (
    logo_url is null
    or (char_length(logo_url) <= 500 and logo_url ~* '^https?://')
  );
