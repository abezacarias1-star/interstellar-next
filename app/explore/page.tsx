import { Suspense } from "react";

import { listInternships } from "@/lib/internships.server";
import type { ProfileDb } from "@/lib/profile";
import { getCurrentUserProfile } from "@/lib/profile.server";
import { getCurrentUserResume } from "@/lib/resume.server";

import ExploreClient, { ExploreLoadingFallback } from "./ExploreClient";

// Reads per-user data from Supabase — must run on every request.
export const dynamic = "force-dynamic";

function buildStudentSkills(
  profile: ProfileDb | null,
  resumeSkills: string[],
): string[] {
  const out: string[] = [];
  if (profile) {
    for (const skill of profile.technicalSkills) out.push(skill.name);
    for (const skill of profile.softSkills) out.push(skill.name);
  }
  for (const skill of resumeSkills) out.push(skill);
  return out
    .map((s) => s.toLowerCase().trim())
    .filter(Boolean);
}

async function ExploreData() {
  const [internships, profile, resume] = await Promise.all([
    listInternships(),
    getCurrentUserProfile(),
    getCurrentUserResume(),
  ]);

  const studentSkills = buildStudentSkills(profile, resume?.skills ?? []);

  return (
    <ExploreClient
      internships={internships}
      profile={profile}
      studentSkills={studentSkills}
    />
  );
}

export default function ExplorePage() {
  return (
    <Suspense fallback={<ExploreLoadingFallback />}>
      <ExploreData />
    </Suspense>
  );
}
