-- ============================================================================
-- InternStellar — Phase 2.5: AI assistant + OrbitUnity tables
--
-- Codifies four tables that were created directly in the live Supabase
-- project during Phase 2 development but never committed as a migration.
-- Mirrors the exact schema, indexes, triggers, and RLS policies currently
-- running in production (verified against db.ygrhcgkkjxvsmwfercaf on
-- 2026-04-29).
--
-- Idempotent: safe to re-run on the live database. `create table if not
-- exists`, `create index if not exists`, and drop-then-create for policies
-- means no row data is touched and no constraints are duplicated.
--
-- Depends on 0001_initial_schema.sql for `public.set_updated_at()` and
-- the `pgcrypto` extension.
-- ============================================================================


-- ============================================================================
-- connections  (OrbitUnity network)
-- One row per personal connection a user adds to their constellation.
-- No updated_at — connections are immutable once created.
-- ============================================================================
create table if not exists public.connections (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  name       text not null,
  role       text not null,
  field      text not null check (field in (
               'construction','software','engineering','health','science',
               'design','business','finance','marketing','policy',
               'humanities','other'
             )),
  school     text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists connections_user_id_idx
  on public.connections(user_id, created_at desc);


-- ============================================================================
-- skill_gap_analyses  (Stella job-description analyser)
-- One persisted analysis per user — PK on user_id makes upsert trivial.
-- `fingerprint` is a hash of (profile + JD) used by the UI to detect when
-- the cached result is stale and prompt a re-analysis.
-- ============================================================================
create table if not exists public.skill_gap_analyses (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  job_title   text not null default '',
  company     text not null default '',
  jd_text     text not null,
  result      jsonb not null,
  fingerprint text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

drop trigger if exists skill_gap_analyses_set_updated_at on public.skill_gap_analyses;
create trigger skill_gap_analyses_set_updated_at
  before update on public.skill_gap_analyses
  for each row execute function public.set_updated_at();


-- ============================================================================
-- stella_conversations  (Stella resume chat — one row per user)
-- UNIQUE(user_id) enforces the current "single conversation" model. Drop
-- this constraint when multi-conversation support lands.
-- ============================================================================
create table if not exists public.stella_conversations (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null unique references auth.users(id) on delete cascade,
  title      text not null default 'Resume Chat',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists stella_conversations_set_updated_at on public.stella_conversations;
create trigger stella_conversations_set_updated_at
  before update on public.stella_conversations
  for each row execute function public.set_updated_at();


-- ============================================================================
-- stella_messages  (Stella chat — one row per turn)
-- user_id duplicated for cheap RLS without joining stella_conversations.
-- ============================================================================
create table if not exists public.stella_messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.stella_conversations(id) on delete cascade,
  user_id         uuid not null references auth.users(id) on delete cascade,
  role            text not null check (role in ('user','assistant','system')),
  content         text not null,
  created_at      timestamptz not null default now()
);

create index if not exists stella_messages_conv_idx
  on public.stella_messages(conversation_id, created_at);

create index if not exists stella_messages_user_idx
  on public.stella_messages(user_id);


-- ============================================================================
-- Row Level Security
-- ============================================================================

alter table public.connections          enable row level security;
alter table public.skill_gap_analyses   enable row level security;
alter table public.stella_conversations enable row level security;
alter table public.stella_messages      enable row level security;

-- Drop existing policies to make this script idempotent.
drop policy if exists "connections_select_own" on public.connections;
drop policy if exists "connections_insert_own" on public.connections;
drop policy if exists "connections_update_own" on public.connections;
drop policy if exists "connections_delete_own" on public.connections;

drop policy if exists "skill_gap_analyses_select_own" on public.skill_gap_analyses;
drop policy if exists "skill_gap_analyses_insert_own" on public.skill_gap_analyses;
drop policy if exists "skill_gap_analyses_update_own" on public.skill_gap_analyses;
drop policy if exists "skill_gap_analyses_delete_own" on public.skill_gap_analyses;

drop policy if exists "stella_conversations_select_own" on public.stella_conversations;
drop policy if exists "stella_conversations_insert_own" on public.stella_conversations;
drop policy if exists "stella_conversations_update_own" on public.stella_conversations;
drop policy if exists "stella_conversations_delete_own" on public.stella_conversations;

drop policy if exists "stella_messages_select_own" on public.stella_messages;
drop policy if exists "stella_messages_insert_own" on public.stella_messages;
drop policy if exists "stella_messages_update_own" on public.stella_messages;
drop policy if exists "stella_messages_delete_own" on public.stella_messages;


-- ── connections: user_id == auth.uid() ──────────────────────────────────
create policy "connections_select_own" on public.connections
  for select to authenticated using (user_id = auth.uid());
create policy "connections_insert_own" on public.connections
  for insert to authenticated with check (user_id = auth.uid());
create policy "connections_update_own" on public.connections
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "connections_delete_own" on public.connections
  for delete to authenticated using (user_id = auth.uid());

-- ── skill_gap_analyses ─────────────────────────────────────────────────
create policy "skill_gap_analyses_select_own" on public.skill_gap_analyses
  for select to authenticated using (user_id = auth.uid());
create policy "skill_gap_analyses_insert_own" on public.skill_gap_analyses
  for insert to authenticated with check (user_id = auth.uid());
create policy "skill_gap_analyses_update_own" on public.skill_gap_analyses
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "skill_gap_analyses_delete_own" on public.skill_gap_analyses
  for delete to authenticated using (user_id = auth.uid());

-- ── stella_conversations ───────────────────────────────────────────────
create policy "stella_conversations_select_own" on public.stella_conversations
  for select to authenticated using (user_id = auth.uid());
create policy "stella_conversations_insert_own" on public.stella_conversations
  for insert to authenticated with check (user_id = auth.uid());
create policy "stella_conversations_update_own" on public.stella_conversations
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "stella_conversations_delete_own" on public.stella_conversations
  for delete to authenticated using (user_id = auth.uid());

-- ── stella_messages ────────────────────────────────────────────────────
create policy "stella_messages_select_own" on public.stella_messages
  for select to authenticated using (user_id = auth.uid());
create policy "stella_messages_insert_own" on public.stella_messages
  for insert to authenticated with check (user_id = auth.uid());
create policy "stella_messages_update_own" on public.stella_messages
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "stella_messages_delete_own" on public.stella_messages
  for delete to authenticated using (user_id = auth.uid());
