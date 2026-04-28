"use client";

// Browser-side helpers for uploading user-owned images to Supabase Storage.
// The buckets `avatars` and `banners` are public + own-folder-write-only via
// RLS — see supabase migration `storage_policies_avatars_banners`.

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

export async function uploadProfileImage(
  file: File,
  bucket: ProfileImageBucket,
): Promise<string> {
  if (!ALLOWED_MIME.has(file.type)) {
    throw new Error(
      `Unsupported file type: ${file.type || "unknown"}. Use PNG, JPEG, WebP, or GIF.`,
    );
  }

  const supabase = getSupabaseClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    throw new Error("You need to be signed in to upload images.");
  }

  // Path convention: <user_id>/<kind>-<timestamp>.<ext>
  // The user_id prefix is what RLS keys off — only the owner can write here.
  // The timestamp suffix prevents CDN/browser cache hits on replacement.
  const kind = KIND_FOR_BUCKET[bucket];
  const path = `${user.id}/${kind}-${Date.now()}.${fileExtension(file)}`;

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(path, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type,
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(bucket).getPublicUrl(path);

  return publicUrl;
}
