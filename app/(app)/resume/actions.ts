"use server";

import { revalidatePath } from "next/cache";

import { errorResult, type ErrorCode } from "@/lib/errors";
import type { ProfileDb } from "@/lib/profile";
import { updateProfile } from "@/lib/profile.server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type {
  ResumeData,
  ResumeDb,
  ResumeExperience,
  ResumeProject,
} from "@/lib/resume";
import {
  updateResume,
  upsertExperience,
  upsertProjects,
} from "@/lib/resume.server";

function isExperience(value: unknown): value is ResumeExperience {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.title === "string" &&
    typeof v.company === "string" &&
    typeof v.location === "string" &&
    typeof v.dates === "string" &&
    Array.isArray(v.bullets)
  );
}

function isProject(value: unknown): value is ResumeProject {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.name === "string" &&
    typeof v.dates === "string" &&
    typeof v.description === "string"
  );
}

function parseData(raw: FormDataEntryValue | null): ResumeData | null {
  if (typeof raw !== "string" || !raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const o = parsed as Record<string, unknown>;
  const stringField = (k: string): string =>
    typeof o[k] === "string" ? (o[k] as string) : "";

  const experience = Array.isArray(o.experience)
    ? o.experience.filter(isExperience).map((e) => ({
        title: e.title,
        company: e.company,
        location: e.location,
        dates: e.dates,
        bullets: e.bullets.filter((b): b is string => typeof b === "string"),
      }))
    : [];

  const projects = Array.isArray(o.projects)
    ? o.projects.filter(isProject).map((p) => ({
        name: p.name,
        dates: p.dates,
        description: p.description,
      }))
    : [];

  const skills = Array.isArray(o.skills)
    ? o.skills.filter((s): s is string => typeof s === "string")
    : [];

  return {
    fullName: stringField("fullName"),
    email: stringField("email"),
    phone: stringField("phone"),
    location: stringField("location"),
    linkedin: stringField("linkedin"),
    summary: stringField("summary"),
    school: stringField("school"),
    degree: stringField("degree"),
    gradDate: stringField("gradDate"),
    gpa: stringField("gpa"),
    coursework: stringField("coursework"),
    highSchool: stringField("highSchool"),
    hsGradYear: stringField("hsGradYear"),
    certifications: stringField("certifications"),
    experience,
    skills,
    projects,
  };
}

export async function saveResumeAction(
  formData: FormData,
): Promise<{ error: string; code: ErrorCode } | { ok: true }> {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return errorResult(null, "unauthenticated");

  const data = parseData(formData.get("data"));
  if (!data) return errorResult(null, "validation", "Invalid resume data.");

  const resumePartial: Partial<ResumeDb> = {
    fullName: data.fullName,
    email: data.email,
    phone: data.phone,
    location: data.location,
    linkedin: data.linkedin,
    summary: data.summary,
    school: data.school,
    degree: data.degree,
    gradDate: data.gradDate,
    gpa: data.gpa,
    coursework: data.coursework,
    highSchool: data.highSchool,
    hsGradYear: data.hsGradYear,
    certifications: data.certifications,
    skills: data.skills,
  };

  try {
    // updateResume must complete first because it may create the resume
    // row that experience/projects FK into. The two upserts are
    // independent of each other — parallelize.
    await updateResume(user.id, resumePartial);
    await Promise.all([
      upsertExperience(user.id, data.experience),
      upsertProjects(user.id, data.projects),
    ]);
  } catch (err) {
    return errorResult(err, "persist_failed");
  }

  // ── Profile sync bridge (Sprint 3.4.2) ───────────────────────────────────
  // Cascade the resume's identity + headline education + first certification
  // into public.profiles so the dashboard reflects the same data without the
  // user having to re-enter it. Empty resume fields are skipped so a partial
  // resume doesn't blank out an already-curated profile field. Failures here
  // are NON-fatal: the resume itself saved successfully, and we don't want
  // a profile-side hiccup to bubble up as a save error to the user.
  const profilePartial = buildProfilePatch(data);
  if (Object.keys(profilePartial).length > 0) {
    try {
      await updateProfile(user.id, profilePartial);
    } catch (err) {
      console.error("[saveResumeAction] profile sync failed:", err);
    }
  }

  revalidatePath("/resume");
  // Mission Control auto-syncs against resume fields (skills, experience
  // bullets, certifications, summary). Revalidate /resources so milestones
  // reflect the saved resume immediately.
  revalidatePath("/resources");
  // Profile dashboard now mirrors the resume's basic identity, education,
  // and certs — invalidate so the next /profile visit picks up the sync.
  revalidatePath("/profile");
  return { ok: true };
}

/**
 * Build the Partial<ProfileDb> we'll cascade into `public.profiles` from a
 * resume save. Only non-empty resume fields are included — we never blank
 * out an existing profile field with an empty string. The mapping is
 * deliberately conservative: identity, headline education, summary as bio,
 * and the certs free-text field. Skills, tagline, status, years_exp, and
 * avatar/banner remain profile-owned and untouched.
 */
function buildProfilePatch(data: ResumeData): Partial<ProfileDb> {
  const patch: Partial<ProfileDb> = {};

  const fullName = data.fullName.trim();
  if (fullName) patch.name = fullName;

  // Resume `summary` is the user's narrative paragraph — same role as the
  // profile `bio` field, so map it directly.
  const summary = data.summary.trim();
  if (summary) patch.bio = summary;

  // Most-recent education = the resume's `school`/`degree`/`gpa` block.
  // (`highSchool` is only used as a secondary line and intentionally
  // ignored — we surface only the post-secondary record on the profile.)
  const school = data.school.trim();
  if (school) patch.university = school;

  const degree = data.degree.trim();
  if (degree) patch.major = degree;

  const gpa = data.gpa.trim();
  if (gpa) patch.gpa = gpa;

  // `certifications` on the resume is a free-text field today; users may
  // type "OSHA 10, CPR" or just "OSHA 10". Take the first line/comma chunk
  // as the headline cert for the profile's compact `certs` slot. If there's
  // only one entry, this is a no-op.
  const certText = data.certifications.trim();
  if (certText) {
    const firstCert = certText.split(/[,\n]/)[0]?.trim();
    if (firstCert) patch.certs = firstCert;
  }

  return patch;
}
