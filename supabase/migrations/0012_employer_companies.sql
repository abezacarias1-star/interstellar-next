-- ============================================================================
-- 0012 — Employer Onboarding Level 2: companies & multi-user membership
-- ============================================================================
-- Employer accounts organize into companies. A company is shared state
-- (name, website, logo) and company_members is the join table binding
-- auth.users to it with a role ('admin' | 'recruiter').
--
-- Design notes:
--   * public.is_company_admin(uuid) — SECURITY DEFINER probe, same pattern
--     as is_employer() (0010): a policy on company_members may not re-enter
--     company_members' own RLS ("infinite recursion detected in policy"),
--     so admin checks run through this function instead.
--   * Bootstrap: member inserts require an existing admin, so a brand-new
--     company would be unreachable. The on_company_created trigger
--     (SECURITY DEFINER) enrolls the creating employer as the first admin.
--   * No DELETE policy on companies on purpose — deleting a company is a
--     destructive, support-mediated action until offboarding UX exists.
--   * Reads on companies are open to any authenticated user (students will
--     see company names/logos on postings later); anonymous visitors read
--     zero rows.

-- ── Tables ──────────────────────────────────────────────────────────────────

create table if not exists public.companies (
  id         uuid        primary key default gen_random_uuid(),
  name       text        not null,
  website    text,
  logo_url   text,
  created_at timestamptz not null default now()
);

create table if not exists public.company_members (
  employer_id uuid        not null references auth.users (id)       on delete cascade,
  company_id  uuid        not null references public.companies (id) on delete cascade,
  role        text        not null default 'admin',
  created_at  timestamptz not null default now(),
  primary key (employer_id, company_id)
);

-- Two roles for now; widen deliberately if more ever land (0010 convention).
alter table public.company_members
  drop constraint if exists company_members_role_check;
alter table public.company_members
  add constraint company_members_role_check
  check (role in ('admin', 'recruiter'));

-- "List members of company X" (admin views, is_company_admin probe). The
-- composite PK already serves "companies for employer Y".
create index if not exists company_members_company_id_idx
  on public.company_members (company_id);

-- ── Helper: admin membership probe ──────────────────────────────────────────
-- STABLE: one lookup per statement. Empty search_path per Supabase
-- SECURITY DEFINER guidance — references must be schema-qualified.

create or replace function public.is_company_admin(target_company_id uuid)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.company_members
    where company_id = target_company_id
      and employer_id = auth.uid()
      and role = 'admin'
  );
$$;

-- Supabase default privileges also grant new functions to anon — revoke so
-- the helper is callable only from authenticated policy contexts.
revoke all on function public.is_company_admin(uuid) from public, anon;
grant execute on function public.is_company_admin(uuid) to authenticated;

-- ── Bootstrap: company creator becomes its first admin ──────────────────────
-- Guarded on auth.uid() so service-role/seed inserts (no JWT) don't fail;
-- those callers manage membership explicitly.

create or replace function public.handle_new_company()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    insert into public.company_members (employer_id, company_id, role)
    values (auth.uid(), new.id, 'admin')
    on conflict do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists on_company_created on public.companies;
create trigger on_company_created
  after insert on public.companies
  for each row execute function public.handle_new_company();

-- Trigger functions are never legitimate PostgREST RPCs; revoking caller
-- EXECUTE does not affect trigger firing (checked at CREATE TRIGGER time).
revoke execute on function public.handle_new_company() from public, anon, authenticated;

-- ── Guard: a company may never lose its last admin ──────────────────────────
-- Every management path (update company, manage members) requires an
-- existing admin, so deleting or demoting the final admin row would orphan
-- the company permanently. Blocks that in end-user JWT contexts; service
-- role / admin connections (auth.uid() is null) can still clean up freely.
-- SECURITY DEFINER so the remaining-admin count is exact, not RLS-filtered.

create or replace function public.protect_last_company_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'admin'
     and auth.uid() is not null
     and (tg_op = 'DELETE'
          or new.role is distinct from old.role
          or new.company_id is distinct from old.company_id)
     and not exists (
       select 1
       from public.company_members
       where company_id = old.company_id
         and role = 'admin'
         and (employer_id, company_id) is distinct from (old.employer_id, old.company_id)
     ) then
    raise exception 'cannot remove or demote the last admin of a company';
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists protect_last_company_admin on public.company_members;
create trigger protect_last_company_admin
  before update or delete on public.company_members
  for each row execute function public.protect_last_company_admin();

revoke execute on function public.protect_last_company_admin() from public, anon, authenticated;

-- ── Trust foundation: lock account_type against self-promotion ──────────────
-- companies_insert_employer (below) gates on is_employer(), which reads
-- profiles.account_type — but 0001's profiles_update_own policy has no
-- column restrictions, so a student could set their own account_type to
-- 'employer' and walk through this gate AND 0010's talent directory.
-- Block account_type changes from end-user JWT contexts (auth.uid() is
-- non-null); the service role and direct admin connections (dashboard,
-- migrations — auth.uid() is null there) keep managing it out-of-band.
-- Same-value writes pass (`is distinct from`), so full-row profile updates
-- from the app are unaffected.

create or replace function public.protect_account_type()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.account_type is distinct from old.account_type
     and auth.uid() is not null then
    raise exception 'account_type can only be changed by an administrator';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_account_type on public.profiles;
create trigger protect_account_type
  before update on public.profiles
  for each row execute function public.protect_account_type();

revoke execute on function public.protect_account_type() from public, anon, authenticated;

-- Same exposure fix for the 0010 helper this migration leans on: anon never
-- needs it (every policy consuming it is `to authenticated`).
revoke execute on function public.is_employer() from anon;

-- ── RLS: companies ───────────────────────────────────────────────────────────

alter table public.companies enable row level security;

drop policy if exists "companies_select_authenticated" on public.companies;
drop policy if exists "companies_insert_employer" on public.companies;
drop policy if exists "companies_update_admin" on public.companies;

create policy "companies_select_authenticated" on public.companies
  for select to authenticated
  using (true);

-- Only verified employer accounts (profiles.account_type = 'employer') may
-- create companies. The trigger above then seats them as admin.
create policy "companies_insert_employer" on public.companies
  for insert to authenticated
  with check (public.is_employer());

create policy "companies_update_admin" on public.companies
  for update to authenticated
  using (public.is_company_admin(id))
  with check (public.is_company_admin(id));

-- ── RLS: company_members ─────────────────────────────────────────────────────

alter table public.company_members enable row level security;

drop policy if exists "company_members_select" on public.company_members;
drop policy if exists "company_members_insert_admin" on public.company_members;
drop policy if exists "company_members_update_admin" on public.company_members;
drop policy if exists "company_members_delete_admin" on public.company_members;

-- Own rows, plus the full roster of any company the requester administers.
create policy "company_members_select" on public.company_members
  for select to authenticated
  using (employer_id = auth.uid() or public.is_company_admin(company_id));

create policy "company_members_insert_admin" on public.company_members
  for insert to authenticated
  with check (public.is_company_admin(company_id));

create policy "company_members_update_admin" on public.company_members
  for update to authenticated
  using (public.is_company_admin(company_id))
  with check (public.is_company_admin(company_id));

create policy "company_members_delete_admin" on public.company_members
  for delete to authenticated
  using (public.is_company_admin(company_id));
