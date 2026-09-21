-- ============================================================================
-- 0017 — Server-authoritative usage quotas + profiles write hardening
-- ============================================================================
-- RLS on public.profiles is row-level only: profiles_update_own (0001) lets a
-- user write ANY column of their own row with the anon key + their JWT. Two
-- consequences are fixed here:
--
--   1. The Stella document-upload cap (5 / UTC day, shared by upload-resume
--      and upload-transcript) lived on profiles.uploads_today_count /
--      last_upload_at (0005). A user could reset it from the browser and
--      bypass the OpenAI spend cap. The counters move to public.usage_quotas,
--      which end users cannot write; the only write path is the
--      consume_daily_quota() SECURITY DEFINER function the routes call. The
--      check-and-increment is also a single atomic upsert now, so concurrent
--      uploads can't both read "4 used" and both get through.
--      Dropping the columns also stops talent_directory_select (0015) from
--      exposing students' upload activity to employers.
--
--   2. protect_account_type (0012) only fires BEFORE UPDATE, but
--      profiles_delete_own + profiles_insert_own (0001) let a student delete
--      their own row and re-insert it with account_type = 'employer', which
--      unlocks is_employer(): the whole talent directory and company
--      creation. Nothing in the app inserts or deletes profiles with a user
--      JWT (handle_new_user creates the row, and deleting the auth user
--      cascades), so both policies are dropped. The trigger now covers INSERT
--      too, so re-adding an insert or upsert path later can't reopen the hole.
--
-- ROLLOUT: this drops profiles.uploads_today_count / last_upload_at, which the
-- pre-0017 upload routes read. Ship it with the matching app change
-- (lib/usage-quota.server.ts). Between applying this and deploying that
-- change, in either order, both upload routes return 500 persist_failed.
-- They fail closed, so no model call is made in that window.
--
-- Idempotent: `if not exists` on the table, `drop ... if exists` + create for
-- constraints, policies and triggers, `create or replace` for functions. The
-- backfill only runs while the old profiles columns still exist.

-- ── Table: per-user, per-bucket daily usage counters ────────────────────────
-- One row per (user, bucket). `used` counts consumptions on `window_day`
-- (a UTC date); consume_daily_quota() restarts it at 1 on a new day, so no
-- cron is needed (same reset semantics as 0005).

create table if not exists public.usage_quotas (
  user_id      uuid        not null references auth.users (id) on delete cascade,
  bucket       text        not null,
  window_day   date        not null,
  used         integer     not null default 0,
  last_used_at timestamptz not null default now(),
  primary key (user_id, bucket)
);

-- Known buckets only, so a direct RPC call can't create arbitrary rows.
-- Widen deliberately when another route gets a daily cap (0010 convention).
alter table public.usage_quotas
  drop constraint if exists usage_quotas_bucket_check;
alter table public.usage_quotas
  add constraint usage_quotas_bucket_check
  check (bucket in ('document_upload'));

-- ── RLS: owners may read their counters; nobody writes except the function ──
-- No INSERT/UPDATE/DELETE policies. Table privileges are revoked too, as a
-- backstop: Supabase's default privileges grant anon/authenticated ALL on new
-- public tables, and TRUNCATE ignores RLS.

alter table public.usage_quotas enable row level security;

revoke all on table public.usage_quotas from anon, authenticated;
grant select on table public.usage_quotas to authenticated;

drop policy if exists "usage_quotas_select_own" on public.usage_quotas;

create policy "usage_quotas_select_own" on public.usage_quotas
  for select to authenticated
  using (user_id = auth.uid());

-- ── consume_daily_quota(bucket, cap) ────────────────────────────────────────
-- Atomically spends one unit of the caller's `p_bucket` quota for the current
-- UTC day. Returns true if the unit was granted, false if the cap is already
-- reached (nothing is written then).
--
-- The ON CONFLICT ... WHERE upsert is the whole check-and-increment: the
-- conflicting row is locked and the WHERE is re-evaluated against its latest
-- version, so concurrent calls serialize and can't overshoot the cap.
--
-- Callable by `authenticated` on purpose: the app has no service-role
-- client, so the routes call it with the user's session. Calling it directly
-- from the browser gains nothing, because it only ever spends the caller's
-- own quota and never resets or refunds it. The cap is caller-supplied so the
-- route stays the single source of truth for the number; a direct caller who
-- passes a huge cap just burns their own budget, since the model call only
-- happens in the route, which always passes its own constant.
--
-- SECURITY DEFINER (the table is not writable by callers) with an empty
-- search_path per Supabase guidance, so references are schema-qualified.

create or replace function public.consume_daily_quota(
  p_bucket    text,
  p_daily_cap integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_today   date := (now() at time zone 'utc')::date;
begin
  if v_user_id is null then
    raise exception 'consume_daily_quota requires an authenticated user'
      using errcode = '42501';
  end if;

  if p_daily_cap is null or p_daily_cap < 1 then
    return false;
  end if;

  insert into public.usage_quotas as q
    (user_id, bucket, window_day, used, last_used_at)
  values
    (v_user_id, p_bucket, v_today, 1, now())
  on conflict (user_id, bucket) do update
    set used         = case
                         when q.window_day = excluded.window_day then q.used + 1
                         else 1
                       end,
        window_day   = excluded.window_day,
        last_used_at = excluded.last_used_at
    where q.window_day <> excluded.window_day
       or q.used < p_daily_cap;

  -- FOUND is false when the ON CONFLICT WHERE rejected the update.
  return found;
end;
$$;

revoke all on function public.consume_daily_quota(text, integer) from public, anon;
grant execute on function public.consume_daily_quota(text, integer) to authenticated;

-- ── Move the 0005 counters off profiles ─────────────────────────────────────
-- Carry existing counters over so applying the migration doesn't hand
-- everyone who uploaded today a fresh budget. Guarded on the old column so
-- re-runs (after the drop below) are no-ops. PL/pgSQL resolves column names
-- only when a statement runs, so the untaken branch never touches them.

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'profiles'
      and column_name = 'uploads_today_count'
  ) then
    insert into public.usage_quotas
      (user_id, bucket, window_day, used, last_used_at)
    select p.id,
           'document_upload',
           (p.last_upload_at at time zone 'utc')::date,
           -- The old counter was user-writable: a tampered negative value
           -- would pass `used < cap` for the rest of the day, so floor it.
           greatest(coalesce(p.uploads_today_count, 0), 0),
           p.last_upload_at
    from public.profiles p
    where p.last_upload_at is not null
    on conflict (user_id, bucket) do nothing;
  end if;
end;
$$;

alter table public.profiles
  drop column if exists uploads_today_count,
  drop column if exists last_upload_at;

-- ── profiles: close the delete + re-insert path ─────────────────────────────

drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_delete_own" on public.profiles;

-- Same contract as 0012 (end-user JWT contexts only; the service role and
-- direct admin connections have auth.uid() null and are unaffected), now on
-- INSERT as well: a JWT insert must use the 'student' default.
-- handle_new_user inserts (id) only, and signup carries no JWT subject, so
-- new accounts are unaffected.

create or replace function public.protect_account_type()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.account_type is distinct from 'student' then
      raise exception 'account_type can only be changed by an administrator';
    end if;
  elsif new.account_type is distinct from old.account_type then
    raise exception 'account_type can only be changed by an administrator';
  end if;

  return new;
end;
$$;

drop trigger if exists protect_account_type on public.profiles;
create trigger protect_account_type
  before insert or update on public.profiles
  for each row execute function public.protect_account_type();

revoke execute on function public.protect_account_type() from public, anon, authenticated;
