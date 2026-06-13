import { getSupabaseServerClient } from "@/lib/supabase/server";

import {
  sanitizeOrbitLayoutSnapshot,
  type OrbitLayoutSnapshot,
} from "@/lib/orbit-layout";
import type { Json } from "@/lib/supabase/database.types";

// Supabase data layer for orbit_layout — one jsonb snapshot per user
// (PK on user_id, so upsert is the whole write story). RLS scopes rows
// to auth.uid(); anon callers read null and writes are rejected.

type OrbitLayoutRow = { snapshot: unknown };

export async function getOrbitLayout(
  userId: string,
): Promise<OrbitLayoutSnapshot | null> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase
    .from("orbit_layout")
    .select("snapshot")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return sanitizeOrbitLayoutSnapshot((data as OrbitLayoutRow).snapshot);
}

export async function saveOrbitLayout(
  userId: string,
  snapshot: OrbitLayoutSnapshot,
): Promise<void> {
  const supabase = await getSupabaseServerClient();
  // handle_new_user() seeds an orbit_layout row on signup (since the
  // orbit_share_tokens migration), but accounts created before that have
  // no row — upsert covers both. The snapshot cast is interface→Json only
  // (interfaces lack the index signature Json requires).
  const { error } = await supabase
    .from("orbit_layout")
    .upsert(
      { user_id: userId, snapshot: snapshot as unknown as Json },
      { onConflict: "user_id" },
    );

  if (error) throw error;
}

export async function getCurrentUserOrbitLayout(): Promise<OrbitLayoutSnapshot | null> {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  return getOrbitLayout(user.id);
}
