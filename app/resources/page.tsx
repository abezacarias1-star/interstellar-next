import { getCurrentUserProfile } from "@/lib/profile.server";
import { detectUserCategory } from "@/lib/resources";
import { getCurrentUserResume } from "@/lib/resume.server";
import { evaluateRoadmap, type ResolvedRoadmap } from "@/lib/roadmap.definitions";
import { getRoadmapState } from "@/lib/roadmap.server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

import ResourcesClient from "./ResourcesClient";

// Reads per-user data from Supabase to seed Mission Control + the category
// filter — must run on every request. Resources stays public; roadmap
// rendering is gated on session presence inside this page.
export const dynamic = "force-dynamic";

export default async function ResourcesPage() {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    // Anonymous browsing path: catalog + category filter only, no roadmap.
    return <ResourcesClient initialCategory={null} roadmap={null} />;
  }

  const [profile, resume, manualState] = await Promise.all([
    getCurrentUserProfile(),
    getCurrentUserResume(),
    getRoadmapState(user.id),
  ]);

  const initialCategory = detectUserCategory(profile?.major ?? null);
  const roadmap: ResolvedRoadmap = evaluateRoadmap(profile, resume, manualState);

  return (
    <ResourcesClient initialCategory={initialCategory} roadmap={roadmap} />
  );
}
