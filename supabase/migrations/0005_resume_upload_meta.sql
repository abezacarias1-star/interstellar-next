-- ============================================================================
-- InternStellar — Sprint 3.4: PDF resume uploader rate-limit metadata
--
-- Adds two nullable/defaulted columns to public.profiles so the
-- /api/stella/upload-resume route can enforce a per-day cap without a
-- separate audit table:
--
--   last_upload_at        timestamptz  null  — wall-clock of the last
--                                              successful POST to the route
--   uploads_today_count   integer      not null default 0
--                                            — count of POSTs whose UTC date
--                                              equals last_upload_at's UTC date
--
-- Reset semantics: when the route handler sees `last_upload_at` on a different
-- UTC day than `now()`, it ignores the existing count and starts at 1. No cron
-- needed. Five-per-day cap enforced in the route handler, not in SQL.
--
-- Idempotent: `add column if not exists` so re-runs are safe. RLS policies on
-- profiles already cover these new columns (profiles_select_own /
-- profiles_update_own scope to id = auth.uid()).
-- ============================================================================

alter table public.profiles
  add column if not exists last_upload_at      timestamptz,
  add column if not exists uploads_today_count integer not null default 0;
