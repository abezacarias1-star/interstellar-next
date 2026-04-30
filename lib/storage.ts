"use client";

// Browser-side helpers for uploading user-owned images to Supabase Storage.
// The buckets `avatars` and `banners` are public + own-folder-write-only via
// RLS — see supabase migration `storage_policies_avatars_banners`.
//
// Project cover images reuse the `banners` bucket: same RLS shape
// (<user_id>/...), same MIME allowlist, same size limit. They're
// distinguished by a `project-<projectId>-` filename prefix instead of
// the `banner-` prefix.

import { getSupabaseClient } from "@/lib/supabase/client";

export type ProfileImageBucket = "avatars" | "banners";

const KIND_FOR_BUCKET: Record<ProfileImageBucket, string> = {
  avatars: "avatar",
  banners: "banner",
};

// Whitelist matches the bucket's allowed_mime_types so we surface a clean
// error before round-tripping to Storage.
const ALLOWED_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

const EXT_FOR_MIME: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

function fileExtension(file: File): string {
  // Prefer MIME-derived extension so the Content-Type header always matches
  // the path. Fall back to the original filename's extension if the browser
  // didn't set a MIME (rare, but happens with iOS HEIC re-encoded files).
  const fromMime = EXT_FOR_MIME[file.type];
  if (fromMime) return fromMime;
  const fromName = file.name.split(".").pop()?.toLowerCase();
  return fromName && /^[a-z0-9]{2,5}$/.test(fromName) ? fromName : "bin";
}

/**
 * Validate a file against the shared MIME allowlist. Throws with a
 * user-facing message on rejection.
 */
function assertImageType(file: File): void {
  if (!ALLOWED_MIME.has(file.type)) {
    throw new Error(
      `Unsupported file type: ${file.type || "unknown"}. Use PNG, JPEG, WebP, or GIF.`,
    );
  }
}

/**
 * Resolve the current user's id, throwing with a user-facing message if
 * the session has expired. All storage uploads need this first.
 */
async function requireUserId(): Promise<string> {
  const supabase = getSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    throw new Error("You need to be signed in to upload images.");
  }
  return user.id;
}

/**
 * Upload to a bucket and return the resulting public URL. Centralises the
 * upload + getPublicUrl dance so both `uploadProfileImage` and
 * `uploadProjectCover` can share it.
 */
async function uploadAndGetPublicUrl(
  bucket: ProfileImageBucket,
  path: string,
  file: File,
): Promise<string> {
  const supabase = getSupabaseClient();
  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(path, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type,
    });
  if (uploadError) throw new Error(uploadError.message);

  const {
    data: { publicUrl },
  } = supabase.storage.from(bucket).getPublicUrl(path);
  return publicUrl;
}

export async function uploadProfileImage(
  file: File,
  bucket: ProfileImageBucket,
): Promise<string> {
  assertImageType(file);
  const userId = await requireUserId();

  // Path convention: <user_id>/<kind>-<timestamp>.<ext>
  // The user_id prefix is what RLS keys off — only the owner can write here.
  // The timestamp suffix prevents CDN/browser cache hits on replacement.
  const kind = KIND_FOR_BUCKET[bucket];
  const path = `${userId}/${kind}-${Date.now()}.${fileExtension(file)}`;
  return uploadAndGetPublicUrl(bucket, path, file);
}

/**
 * Upload a portfolio project's cover image to the `banners` bucket.
 *
 * Path convention: `<user_id>/project-<projectId>-<timestamp>.<ext>`. The
 * `project-` prefix keeps these logically distinct from the user's profile
 * banner (also in this bucket as `<user_id>/banner-...`) without needing
 * a separate bucket. RLS on `banners` already enforces that only the
 * owning user can write to their `<user_id>/` folder.
 */
export async function uploadProjectCover(
  file: File,
  projectId: string,
): Promise<string> {
  if (!projectId) throw new Error("Missing project id for cover upload.");
  assertImageType(file);
  const userId = await requireUserId();
  // Sanitise the projectId so it can't escape the path or include special
  // chars. Project ids are uuids or short tokens we generate, so this is
  // belt-and-suspenders.
  const safeId = projectId.replace(/[^a-zA-Z0-9_-]/g, "");
  const path = `${userId}/project-${safeId}-${Date.now()}.${fileExtension(file)}`;
  return uploadAndGetPublicUrl("banners", path, file);
}
