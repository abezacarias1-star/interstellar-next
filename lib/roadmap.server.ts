import { getSupabaseServerClient } from "@/lib/supabase/server";

import type { RoadmapState } from "@/lib/roadmap";

// Supabase data layer for roadmap_state. Lives in its own `*.server.ts`
// module so client components can import the `RoadmapState` type from
// `lib/roadmap.ts` without dragging in `next/headers`.

type RoadmapRow = { state: unknown };

function isRoadmapState(value: unknown): value is RoadmapState {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  for (const v of Object.values(value as Record<string, unknown>)) {
    if (!Array.isArray(v) || v.some((m) => typeof m !== "string")) return false;
  }
  return true;
}

export async function getRoadmapState(userId: string): Promise<RoadmapState> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase
    .from("roadmap_state")
    .select("state")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return {};
  const raw = (data as RoadmapRow).state;
  return isRoadmapState(raw) ? raw : {};
}

export async function setRoadmapState(
  userId: string,
  state: RoadmapState,
): Promise<void> {
  const supabase = await getSupabaseServerClient();
  // No `handle_new_user` trigger inserts roadmap rows, so upsert is required.
  const { error } = await supabase
    .from("roadmap_state")
    .upsert({ user_id: userId, state } as never, { onConflict: "user_id" });

  if (error) throw error;
}

export async function getCurrentUserRoadmapState(): Promise<RoadmapState> {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return {};
  return getRoadmapState(user.id);
}
