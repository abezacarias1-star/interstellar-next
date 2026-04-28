-- ============================================================================
-- InternStellar — Phase 2 initial schema
--
-- Idempotent DDL: safe to re-run during development. Tables and policies are
-- dropped and recreated with `if exists` / `if not exists` guards. Once
-- production data lands, switch to additive migrations only.
--
-- Conventions:
--   - `auth.users(id)` is the source of truth for identity.
--   - Every user-owned table has a `user_id uuid` column referencing it,
--     with `on delete cascade` so deleting the auth user cleans everything.
--   - RLS is on for every table. Policies use `auth.uid()`.
--   - Public-readable catalogs (`internships`) get a `select` policy for
--     `anon` and `authenticated`; writes are restricted to `service_role`.
-- ============================================================================

-- pgcrypto powers gen_random_uuid(); enabled by default on Supabase but
-- declared here so the script is portable.
create extension if not exists "pgcrypto";

-- ── Shared trigger: keep `updated_at` fresh on every UPDATE ────────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;


-- ============================================================================
-- profiles
-- One row per auth user. PK is auth.users(id) so it auto-creates a 1:1 link.
-- ============================================================================
create table if not exists public.profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  name            text          not null default '',
  tagline         text          not null default '',
  university      text          not null default '',
  status_text     text          not null default '',
  gpa             text          not null default '',
  major           text          not null default '',
  years_exp       text          not null default '',
  certs           text          not null default '',
  bio             text          not null default '',
  avatar_src      text,
  banner_src      text,
  technical_skills jsonb        not null default '[]'::jsonb,
  soft_skills      jsonb        not null default '[]'::jsonb,
  created_at      timestamptz   not null default now(),
  updated_at      timestamptz   not null default now()
);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();


-- ============================================================================
-- resumes
-- One active draft per user (enforced by unique constraint on user_id).
-- ============================================================================
create table if not exists public.resumes (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null unique references auth.users(id) on delete cascade,
  full_name      text not null default '',
  email          text not null default '',
  phone          text not null default '',
  location       text not null default '',
  linkedin       text not null default '',
  summary        text not null default '',
  school         text not null default '',
  degree         text not null default '',
  grad_date      text not null default '',
  gpa            text not null default '',
  coursework     text not null default '',
  high_school    text not null default '',
  hs_grad_year   text not null default '',
  certifications text not null default '',
  skills         text[] not null default '{}',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

drop trigger if exists resumes_set_updated_at on public.resumes;
create trigger resumes_set_updated_at
  before update on public.resumes
  for each row execute function public.set_updated_at();


-- ============================================================================
-- resume_experience  (1:N child of resumes)
-- user_id duplicated for cheap RLS checks without a join.
-- ============================================================================
create table if not exists public.resume_experience (
  id          uuid primary key default gen_random_uuid(),
  resume_id   uuid not null references public.resumes(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  title       text not null default '',
  company     text not null default '',
  location    text not null default '',
  dates       text not null default '',
  bullets     text[] not null default '{}',
  order_index integer not null default 0,
  created_at  timestamptz not null default now()
);

create index if not exists resume_experience_resume_id_idx
  on public.resume_experience(resume_id, order_index);


-- ============================================================================
-- resume_projects  (1:N child of resumes)
-- ============================================================================
create table if not exists public.resume_projects (
  id          uuid primary key default gen_random_uuid(),
  resume_id   uuid not null references public.resumes(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null default '',
  dates       text not null default '',
  description text not null default '',
  order_index integer not null default 0,
  created_at  timestamptz not null default now()
);

create index if not exists resume_projects_resume_id_idx
  on public.resume_projects(resume_id, order_index);


-- ============================================================================
-- roadmap_state
-- Mirrors the legacy `internstellar_roadmap` localStorage key:
-- `{[pathId]: [milestoneId, ...]}` — stored as a single jsonb blob.
-- ============================================================================
create table if not exists public.roadmap_state (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  state      jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists roadmap_state_set_updated_at on public.roadmap_state;
create trigger roadmap_state_set_updated_at
  before update on public.roadmap_state
  for each row execute function public.set_updated_at();


-- ============================================================================
-- internships
-- Public catalog — readable by everyone. Writes restricted to service_role.
-- IDs are text (e.g. "sw-001") to match the seed data in lib/internships.ts.
-- ============================================================================
create table if not exists public.internships (
  id              text primary key,
  company_name    text not null,
  role_title      text not null,
  location        text not null default '',
  category        text not null check (category in (
                    'software','data','marketing','design','finance',
                    'cybersecurity','engineering','construction'
                  )),
  required_skills text[] not null default '{}',
  major_match     text[] not null default '{}',
  description     text not null default '',
  is_exclusive    boolean not null default false,
  posted          date,
  tags            text[] not null default '{}',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

drop trigger if exists internships_set_updated_at on public.internships;
create trigger internships_set_updated_at
  before update on public.internships
  for each row execute function public.set_updated_at();

create index if not exists internships_category_idx on public.internships(category);
create index if not exists internships_posted_idx   on public.internships(posted desc);


-- ============================================================================
-- Auto-provision a profile + resume row whenever a new auth user signs up.
-- This means client code can safely UPDATE rather than UPSERT — the row
-- always exists for an authenticated user.
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id) values (new.id)
    on conflict (id) do nothing;

  insert into public.resumes (user_id) values (new.id)
    on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ============================================================================
-- Row Level Security
-- ============================================================================

-- Enable RLS on every user-owned table.
alter table public.profiles          enable row level security;
alter table public.resumes           enable row level security;
alter table public.resume_experience enable row level security;
alter table public.resume_projects   enable row level security;
alter table public.roadmap_state     enable row level security;
alter table public.internships       enable row level security;

-- Drop existing policies to make this script idempotent.
drop policy if exists "profiles_select_own"    on public.profiles;
drop policy if exists "profiles_insert_own"    on public.profiles;
drop policy if exists "profiles_update_own"    on public.profiles;
drop policy if exists "profiles_delete_own"    on public.profiles;

drop policy if exists "resumes_select_own"     on public.resumes;
drop policy if exists "resumes_insert_own"     on public.resumes;
drop policy if exists "resumes_update_own"     on public.resumes;
drop policy if exists "resumes_delete_own"     on public.resumes;

drop policy if exists "resume_experience_select_own" on public.resume_experience;
drop policy if exists "resume_experience_insert_own" on public.resume_experience;
drop policy if exists "resume_experience_update_own" on public.resume_experience;
drop policy if exists "resume_experience_delete_own" on public.resume_experience;

drop policy if exists "resume_projects_select_own" on public.resume_projects;
drop policy if exists "resume_projects_insert_own" on public.resume_projects;
drop policy if exists "resume_projects_update_own" on public.resume_projects;
drop policy if exists "resume_projects_delete_own" on public.resume_projects;

drop policy if exists "roadmap_state_select_own" on public.roadmap_state;
drop policy if exists "roadmap_state_insert_own" on public.roadmap_state;
drop policy if exists "roadmap_state_update_own" on public.roadmap_state;
drop policy if exists "roadmap_state_delete_own" on public.roadmap_state;

drop policy if exists "internships_select_public" on public.internships;


-- ── profiles: id == auth.uid() ────────────────────────────────────────────
create policy "profiles_select_own" on public.profiles
  for select to authenticated using (id = auth.uid());
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (id = auth.uid());
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles_delete_own" on public.profiles
  for delete to authenticated using (id = auth.uid());

-- ── resumes ──────────────────────────────────────────────────────────────
create policy "resumes_select_own" on public.resumes
  for select to authenticated using (user_id = auth.uid());
create policy "resumes_insert_own" on public.resumes
  for insert to authenticated with check (user_id = auth.uid());
create policy "resumes_update_own" on public.resumes
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "resumes_delete_own" on public.resumes
  for delete to authenticated using (user_id = auth.uid());

-- ── resume_experience ────────────────────────────────────────────────────
create policy "resume_experience_select_own" on public.resume_experience
  for select to authenticated using (user_id = auth.uid());
create policy "resume_experience_insert_own" on public.resume_experience
  for insert to authenticated with check (user_id = auth.uid());
create policy "resume_experience_update_own" on public.resume_experience
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "resume_experience_delete_own" on public.resume_experience
  for delete to authenticated using (user_id = auth.uid());

-- ── resume_projects ──────────────────────────────────────────────────────
create policy "resume_projects_select_own" on public.resume_projects
  for select to authenticated using (user_id = auth.uid());
create policy "resume_projects_insert_own" on public.resume_projects
  for insert to authenticated with check (user_id = auth.uid());
create policy "resume_projects_update_own" on public.resume_projects
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "resume_projects_delete_own" on public.resume_projects
  for delete to authenticated using (user_id = auth.uid());

-- ── roadmap_state ────────────────────────────────────────────────────────
create policy "roadmap_state_select_own" on public.roadmap_state
  for select to authenticated using (user_id = auth.uid());
create policy "roadmap_state_insert_own" on public.roadmap_state
  for insert to authenticated with check (user_id = auth.uid());
create policy "roadmap_state_update_own" on public.roadmap_state
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "roadmap_state_delete_own" on public.roadmap_state
  for delete to authenticated using (user_id = auth.uid());

-- ── internships: public read, no client-side writes ──────────────────────
-- Allowing both `anon` and `authenticated` keeps Explore working before login.
-- Inserts/updates/deletes deliberately have NO policy, so only `service_role`
-- (which bypasses RLS) can mutate the catalog — populate via the dashboard,
-- a server function, or a seed script.
create policy "internships_select_public" on public.internships
  for select to anon, authenticated using (true);
