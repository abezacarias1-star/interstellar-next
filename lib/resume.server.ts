import { getSupabaseServerClient } from "@/lib/supabase/server";

import type {
  FullResume,
  ResumeDb,
  ResumeExperience,
  ResumeProject,
} from "@/lib/resume";

// ────────────────────────────────────────────────────────────────────────────
// Supabase data layer for resumes.
//
// Lives in its own `*.server.ts` module so client components can import
// types and helpers from `lib/resume.ts` without dragging in `next/headers`.
//
// `resumes` is auto-created (one row per user) by the `handle_new_user`
// trigger, so reads always resolve and writes are UPDATE.
//
// `resume_experience` / `resume_projects` are append-only from the user's
// perspective, but the editor swaps the whole list at once. We delete-then-
// re-insert with fresh `order_index` values — simpler than diff+update, and
// `on delete cascade` keeps things tidy if the parent ever goes away.
// ────────────────────────────────────────────────────────────────────────────

type ResumeRow = {
  user_id: string;
  full_name: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  summary: string;
  school: string;
  degree: string;
  grad_date: string;
  gpa: string;
  coursework: string;
  high_school: string;
  hs_grad_year: string;
  certifications: string;
  skills: string[];
};

type ExperienceRow = {
  title: string;
  company: string;
  location: string;
  dates: string;
  bullets: string[];
  order_index: number;
};

type ProjectRow = {
  name: string;
  dates: string;
  description: string;
  order_index: number;
};

const RESUME_COLUMNS =
  "user_id, full_name, email, phone, location, linkedin, summary, school, degree, grad_date, gpa, coursework, high_school, hs_grad_year, certifications, skills";
const EXPERIENCE_COLUMNS =
  "title, company, location, dates, bullets, order_index";
const PROJECT_COLUMNS = "name, dates, description, order_index";

function rowToResume(row: ResumeRow): ResumeDb {
  return {
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    location: row.location,
    linkedin: row.linkedin,
    summary: row.summary,
    school: row.school,
    degree: row.degree,
    gradDate: row.grad_date,
    gpa: row.gpa,
    coursework: row.coursework,
    highSchool: row.high_school,
    hsGradYear: row.hs_grad_year,
    certifications: row.certifications,
    skills: Array.isArray(row.skills) ? row.skills : [],
  };
}

function partialToRow(partial: Partial<ResumeDb>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (partial.fullName !== undefined) row.full_name = partial.fullName;
  if (partial.email !== undefined) row.email = partial.email;
  if (partial.phone !== undefined) row.phone = partial.phone;
  if (partial.location !== undefined) row.location = partial.location;
  if (partial.linkedin !== undefined) row.linkedin = partial.linkedin;
  if (partial.summary !== undefined) row.summary = partial.summary;
  if (partial.school !== undefined) row.school = partial.school;
  if (partial.degree !== undefined) row.degree = partial.degree;
  if (partial.gradDate !== undefined) row.grad_date = partial.gradDate;
  if (partial.gpa !== undefined) row.gpa = partial.gpa;
  if (partial.coursework !== undefined) row.coursework = partial.coursework;
  if (partial.highSchool !== undefined) row.high_school = partial.highSchool;
  if (partial.hsGradYear !== undefined) row.hs_grad_year = partial.hsGradYear;
  if (partial.certifications !== undefined)
    row.certifications = partial.certifications;
  if (partial.skills !== undefined) row.skills = partial.skills;
  return row;
}

export async function getResume(userId: string): Promise<FullResume | null> {
  const supabase = await getSupabaseServerClient();

  const [resumeRes, expRes, projRes] = await Promise.all([
    supabase
      .from("resumes")
      .select(RESUME_COLUMNS)
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("resume_experience")
      .select(EXPERIENCE_COLUMNS)
      .eq("user_id", userId)
      .order("order_index", { ascending: true }),
    supabase
      .from("resume_projects")
      .select(PROJECT_COLUMNS)
      .eq("user_id", userId)
      .order("order_index", { ascending: true }),
  ]);

  if (resumeRes.error) throw resumeRes.error;
  if (expRes.error) throw expRes.error;
  if (projRes.error) throw projRes.error;
  if (!resumeRes.data) return null;

  const base = rowToResume(resumeRes.data as ResumeRow);
  const experience: ResumeExperience[] = (
    (expRes.data ?? []) as ExperienceRow[]
  ).map((r) => ({
    title: r.title,
    company: r.company,
    location: r.location,
    dates: r.dates,
    bullets: Array.isArray(r.bullets) ? r.bullets : [],
  }));
  const projects: ResumeProject[] = ((projRes.data ?? []) as ProjectRow[]).map(
    (r) => ({
      name: r.name,
      dates: r.dates,
      description: r.description,
    }),
  );

  return { ...base, experience, projects };
}

export async function updateResume(
  userId: string,
  partial: Partial<ResumeDb>,
): Promise<ResumeDb> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase
    .from("resumes")
    .update(partialToRow(partial) as never)
    .eq("user_id", userId)
    .select(RESUME_COLUMNS)
    .single();

  if (error) throw error;
  return rowToResume(data as ResumeRow);
}

export async function upsertExperience(
  userId: string,
  items: ResumeExperience[],
): Promise<void> {
  const supabase = await getSupabaseServerClient();

  // Postgres has no client-side transaction here — delete then insert. Worst
  // case (partial failure) the user retries; RLS keeps it scoped to them.
  const del = await supabase
    .from("resume_experience")
    .delete()
    .eq("user_id", userId);
  if (del.error) throw del.error;

  if (items.length === 0) return;

  const resumeRow = await supabase
    .from("resumes")
    .select("id")
    .eq("user_id", userId)
    .single();
  if (resumeRow.error) throw resumeRow.error;
  const resumeId = (resumeRow.data as { id: string }).id;

  const rows = items.map((item, idx) => ({
    resume_id: resumeId,
    user_id: userId,
    title: item.title,
    company: item.company,
    location: item.location,
    dates: item.dates,
    bullets: item.bullets,
    order_index: idx,
  }));

  const ins = await supabase
    .from("resume_experience")
    .insert(rows as never);
  if (ins.error) throw ins.error;
}

export async function upsertProjects(
  userId: string,
  items: ResumeProject[],
): Promise<void> {
  const supabase = await getSupabaseServerClient();

  const del = await supabase
    .from("resume_projects")
    .delete()
    .eq("user_id", userId);
  if (del.error) throw del.error;

  if (items.length === 0) return;

  const resumeRow = await supabase
    .from("resumes")
    .select("id")
    .eq("user_id", userId)
    .single();
  if (resumeRow.error) throw resumeRow.error;
  const resumeId = (resumeRow.data as { id: string }).id;

  const rows = items.map((item, idx) => ({
    resume_id: resumeId,
    user_id: userId,
    name: item.name,
    dates: item.dates,
    description: item.description,
    order_index: idx,
  }));

  const ins = await supabase.from("resume_projects").insert(rows as never);
  if (ins.error) throw ins.error;
}

export async function getCurrentUserResume(): Promise<FullResume | null> {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  return getResume(user.id);
}
