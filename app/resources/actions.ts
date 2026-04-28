"use server";

import { revalidatePath } from "next/cache";

import { getRoadmapState, setRoadmapState } from "@/lib/roadmap.server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

const ALLOWED_PATHS = new Set(["construction", "technology", "general"]);

// Toggle a milestone in the user's roadmap_state. Auth-gated; auto-checked
// milestones should never reach this action (the client filters them out)
// but we don't enforce that here — manual toggles for "auto" milestones
// are harmless: they get OR'd with the auto state at render time.
export async function toggleMilestoneAction(
  pathId: string,
  milestoneId: string,
  on: boolean,
): Promise<{ error: string } | { ok: true }> {
  if (!ALLOWED_PATHS.has(pathId)) {
    return { error: "Invalid path." };
  }
  if (typeof milestoneId !== "string" || !milestoneId.trim()) {
    return { error: "Invalid milestone." };
  }

  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in." };

  const state = await getRoadmapState(user.id);
  const current = new Set(state[pathId] ?? []);
  if (on) current.add(milestoneId);
  else current.delete(milestoneId);

  const next = { ...state, [pathId]: [...current] };

  try {
    await setRoadmapState(user.id, next);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save.";
    return { error: message };
  }

  revalidatePath("/resources");
  return { ok: true };
}
