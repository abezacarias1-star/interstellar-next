-- ============================================================================
-- InternStellar — Phase 2.5: avatars + banners storage buckets
--
-- Codifies the two image-upload buckets that were created via the Supabase
-- dashboard during Phase 2.5, plus the eight RLS policies on
-- `storage.objects` that enforce per-user folder ownership. Mirrors the
-- exact configuration currently running in production (verified against
-- db.ygrhcgkkjxvsmwfercaf on 2026-04-29).
--
-- Storage layout — enforced by code (lib/storage.ts) and the policies below:
--
--     <bucket>/<auth.uid()>/<filename>
--
-- The first path segment MUST equal the uploader's UUID. `public = true`
-- on the bucket lets <img src> / next/image fetch without auth, while
-- writes are restricted to the authenticated owner of the folder.
--
-- Idempotent: bucket inserts use ON CONFLICT, policies are dropped before
-- creation. Existing uploaded objects are never touched.
-- ============================================================================


-- ── Buckets ─────────────────────────────────────────────────────────────
-- file_size_limit is in bytes (5 MiB / 8 MiB).
-- allowed_mime_types narrows uploads to common web image formats.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880, array['image/png','image/jpeg','image/webp','image/gif']),
  ('banners', 'banners', true, 8388608, array['image/png','image/jpeg','image/webp','image/gif'])
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;


-- ── Policies on storage.objects ─────────────────────────────────────────
-- RLS is enabled on storage.objects by Supabase by default — no need to
-- toggle it here. Policies are created per (bucket × verb).
-- The folder-ownership check uses storage.foldername(name)[1], a built-in
-- helper that splits the object path on '/' and returns the first segment.

drop policy if exists "avatars_public_read"  on storage.objects;
drop policy if exists "avatars_owner_insert" on storage.objects;
drop policy if exists "avatars_owner_update" on storage.objects;
drop policy if exists "avatars_owner_delete" on storage.objects;

drop policy if exists "banners_public_read"  on storage.objects;
drop policy if exists "banners_owner_insert" on storage.objects;
drop policy if exists "banners_owner_update" on storage.objects;
drop policy if exists "banners_owner_delete" on storage.objects;


-- ── avatars ─────────────────────────────────────────────────────────────
create policy "avatars_public_read" on storage.objects
  for select to public
  using (bucket_id = 'avatars');

create policy "avatars_owner_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatars_owner_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "avatars_owner_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );


-- ── banners ─────────────────────────────────────────────────────────────
create policy "banners_public_read" on storage.objects
  for select to public
  using (bucket_id = 'banners');

create policy "banners_owner_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'banners'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "banners_owner_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'banners'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'banners'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "banners_owner_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'banners'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
