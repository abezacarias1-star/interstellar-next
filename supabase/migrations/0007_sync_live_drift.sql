-- ============================================================================
-- InternStellar — Phase 3: codify live schema drift
--
-- Codifies schema changes that were applied to the live Supabase project
-- (db.ygrhcgkkjxvsmwfercaf) through ad-hoc timestamped migrations but never
-- committed to the repo as files:
--
--   * 20260429225959 profile_signup_fields     → profiles.age_range
--   * 20260430204718 connections_tech_stack    → connections.tech_stack + GIN index
--   * 20260501081436 connections_introduced_by → connections.introduced_by_id + index
--   * 20260502074630 orbit_share_tokens        → table, RLS, get_public_orbit(),
--                                                handle_new_user() update
--
-- Mirrors the exact live schema (verified against production on 2026-06-10:
-- columns, constraints, indexes, policies, triggers, function bodies, and
-- grants all introspected from pg_catalog).
--
-- Idempotent: `if not exists` guards on columns/tables/indexes; policies and
-- functions use the repo's drop-then-recreate / create-or-replace pattern
-- with definitions identical to what production already runs, so re-applying
-- against the live database changes nothing and touches no row data.
--
-- Depends on 0001_initial_schema.sql (profiles, set_updated_at,
-- handle_new_user), 0002_add_ai_and_orbit_tables.sql (connections), and
-- 0004_orbit_state.sql (orbit_layout).
-- ============================================================================


-- ============================================================================
-- profiles.age_range
-- Free-form text captured at signup; empty string when not provided.
-- ============================================================================
alter table public.profiles
  add column if not exists age_range text not null default '';


-- ============================================================================
-- connections: tech_stack + introduced_by_id
-- tech_stack powers skill-overlap matching (GIN-indexed for array contains).
-- introduced_by_id is a self-referencing FK recording who introduced this
-- connection; SET NULL on delete so removing a person never cascades.
-- ============================================================================
alter table public.connections
  add column if not exists tech_stack text[] not null default '{}'::text[];

alter table public.connections
  add column if not exists introduced_by_id uuid
    references public.connections(id) on delete set null;

create index if not exists connections_tech_stack_gin_idx
  on public.connections using gin (tech_stack);

create index if not exists connections_introduced_by_idx
  on public.connections(introduced_by_id);


-- ============================================================================
-- orbit_share_tokens
-- One shareable read-only link per user (unique index on user_id). The
-- token IS the capability: anyone holding it can read that user's orbit
-- through get_public_orbit() while `enabled` is true.
-- ============================================================================
create table if not exists public.orbit_share_tokens (
  token        uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  display_name text not null default '',
  enabled      boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Live uses a named unique index (not an inline constraint) — mirrored
-- exactly so a fresh environment produces identical catalog objects.
create unique index if not exists orbit_share_tokens_user_id_idx
  on public.orbit_share_tokens(user_id);

drop trigger if exists orbit_share_tokens_set_updated_at on public.orbit_share_tokens;
create trigger orbit_share_tokens_set_updated_at
  before update on public.orbit_share_tokens
  for each row execute function public.set_updated_at();

alter table public.orbit_share_tokens enable row level security;

drop policy if exists "orbit_share_tokens_own_all"     on public.orbit_share_tokens;
drop policy if exists "orbit_share_tokens_public_read" on public.orbit_share_tokens;

-- Live policies carry no `to` clause (role {public}) — mirrored as-is.
create policy "orbit_share_tokens_own_all" on public.orbit_share_tokens
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- SECURITY NOTE: this policy let ANY caller (including anon, which holds
-- a SELECT grant on this table) enumerate every enabled share token via
-- PostgREST, defeating the secrecy of the token. get_public_orbit() is
-- SECURITY DEFINER and never relied on it. Recreated here only for
-- historical fidelity to the live schema as of 2026-06-10 — it is dropped
-- again by 0008_secure_orbit_share_tokens.sql.
create policy "orbit_share_tokens_public_read" on public.orbit_share_tokens
  for select using (enabled = true);


-- ============================================================================
-- get_public_orbit(p_token uuid)
-- Public read path for shared orbits: resolves a token to its owner's
-- connections. SECURITY DEFINER (owner bypasses RLS) with a pinned
-- search_path; callers learn nothing unless the token matches an enabled row.
-- ============================================================================
create or replace function public.get_public_orbit(p_token uuid)
returns table (
  id uuid,
  user_id uuid,
  name text,
  role text,
  field text,
  school text,
  tech_stack text[],
  introduced_by_id uuid,
  created_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select c.id, c.user_id, c.name, c.role, c.field, c.school,
         c.tech_stack, c.introduced_by_id, c.created_at
  from public.connections c
  join public.orbit_share_tokens t on t.user_id = c.user_id
  where t.token = p_token and t.enabled = true
$$;

grant execute on function public.get_public_orbit(uuid)
  to anon, authenticated, service_role;


-- ============================================================================
-- handle_new_user — live version also seeds an orbit_layout row on signup
-- (added alongside orbit_share_tokens). Body mirrors production exactly.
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

  insert into public.orbit_layout (user_id) values (new.id)
    on conflict (user_id) do nothing;

  return new;
end;
$$;
