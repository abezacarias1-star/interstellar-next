import { Suspense } from "react";

import { getCurrentUserProfile } from "@/lib/profile.server";
import type { FullResume } from "@/lib/resume";
import { getCurrentUserResume } from "@/lib/resume.server";
import { computeProfileFingerprint } from "@/lib/skill-gap";
import { getCurrentUserSkillGapAnalysis } from "@/lib/skill-gap.server";

import ProfileClient, {
  ProfileEmptyState,
  ProfileLoadingFallback,
  type ResumeSync,
} from "./ProfileClient";

// Reads per-user data from Supabase — must run on every request.
export const dynamic = "force-dynamic";

function buildResumeSync(resume: FullResume | null): ResumeSync | null {
  if (!resume) return null;
  const name = resume.fullName || "";
  const exp = resume.experience[0];
  const role = exp
    ? exp.title + (exp.company ? ` · ${exp.company}` : "")
    : "";
  const school = resume.school || "";
  if (!name && !role && !school) return null;
  return { name, role, school };
}

async function ProfileData() {
  const [profile, resume, savedSkillGap] = await Promise.all([
    getCurrentUserProfile(),
    getCurrentUserResume(),
    getCurrentUserSkillGapAnalysis(),
  ]);
  if (!profile) {
    return <ProfileEmptyState />;
  }

  // Skill-gap staleness: compare the fingerprint stored alongside the
  // saved analysis against the current profile/resume state. Any drift
  // surfaces a "Re-analyze now" banner above the dashboard.
  const currentFingerprint = computeProfileFingerprint(profile, resume);
  const skillGapStale = savedSkillGap
    ? savedSkillGap.fingerprint !== currentFingerprint
    : false;

  return (
    <ProfileClient
      initialProfile={profile}
      resumeSync={buildResumeSync(resume)}
      initialSkillGap={savedSkillGap}
      skillGapStale={skillGapStale}
    />
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<ProfileLoadingFallback />}>
      <ProfileData />
    </Suspense>
  );
}
