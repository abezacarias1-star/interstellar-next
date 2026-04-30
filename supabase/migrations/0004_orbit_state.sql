-- ============================================================================
-- InternStellar — Phase 2.5: OrbitUnity layout + presets
--
-- Codifies two tables that were created directly in the live Supabase
-- project for the OrbitUnity constellation feature but never committed as
-- migrations. Mirrors the exact schema, indexes, triggers, and RLS policies
-- currently running in production (verified against db.ygrhcgkkjxvsmwfercaf
-- on 2026-04-29).
--
-- Idempotent: safe to re-run on the live database. Existing row data
-- (e.g. saved layouts) is never touched.
--
-- Depends on 0001_initial_schema.sql for `public.set_updated_at()`.
-- ============================================================================


-- ============================================================================
-- orbit_layout
-- One row per user. Stores a single jsonb snapshot of node positions /
-- camera state for the OrbitUnity canvas so it can be restored on revisit.
-- PK on user_id makes upsert trivial.
-- ============================================================================
create table if not exists public.orbit_layout (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  snapshot   jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists orbit_layout_set_updated_at on public.orbit_layout;
create trigger orbit_layout_set_updated_at
  before update on public.orbit_layout
  for each row execute function public.set_updated_at();


-- ============================================================================
-- orbit_presets
-- N preset constellations per user, grouped by field. Ordered newest-first
-- on read via the (user_id, field, created_at desc) index.
-- `field` is intentionally free-form text (no CHECK) so new fields can be
-- introduced without a schema change.
-- ============================================================================
create table if not exists public.orbit_presets (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  field      text not null,
  name       text not null,
  payload    jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists orbit_presets_user_field_idx
  on public.orbit_presets(user_id, field, created_at desc);


-- ============================================================================
-- Row Level Security
-- ============================================================================

alter table public.orbit_layout  enable row level security;
alter table public.orbit_presets enable row level security;

drop policy if exists "orbit_layout_select_own" on public.orbit_layout;
drop policy if exists "orbit_layout_insert_own" on public.orbit_layout;
drop policy if exists "orbit_layout_update_own" on public.orbit_layout;
drop policy if exists "orbit_layout_delete_own" on public.orbit_layout;

drop policy if exists "orbit_presets_select_own" on public.orbit_presets;
drop policy if exists "orbit_presets_insert_own" on public.orbit_presets;
drop policy if exists "orbit_presets_update_own" on public.orbit_presets;
drop policy if exists "orbit_presets_delete_own" on public.orbit_presets;

-- ── orbit_layout ────────────────────────────────────────────────────────
create policy "orbit_layout_select_own" on public.orbit_layout
  for select to authenticated using (user_id = auth.uid());
create policy "orbit_layout_insert_own" on public.orbit_layout
  for insert to authenticated with check (user_id = auth.uid());
create policy "orbit_layout_update_own" on public.orbit_layout
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "orbit_layout_delete_own" on public.orbit_layout
  for delete to authenticated using (user_id = auth.uid());

-- ── orbit_presets ───────────────────────────────────────────────────────
create policy "orbit_presets_select_own" on public.orbit_presets
  for select to authenticated using (user_id = auth.uid());
create policy "orbit_presets_insert_own" on public.orbit_presets
  for insert to authenticated with check (user_id = auth.uid());
create policy "orbit_presets_update_own" on public.orbit_presets
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "orbit_presets_delete_own" on public.orbit_presets
  for delete to authenticated using (user_id = auth.uid());
