"use server";

import { revalidatePath } from "next/cache";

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
): Promise<{ error: string } | { ok: true }> {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in." };

  const data = parseData(formData.get("data"));
  if (!data) return { error: "Invalid resume data." };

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
    await updateResume(user.id, resumePartial);
    await upsertExperience(user.id, data.experience);
    await upsertProjects(user.id, data.projects);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save.";
    return { error: message };
  }

  revalidatePath("/resume");
  // Mission Control auto-syncs against resume fields (skills, experience
  // bullets, certifications, summary). Revalidate /resources so milestones
  // reflect the saved resume immediately.
  revalidatePath("/resources");
  return { ok: true };
}
