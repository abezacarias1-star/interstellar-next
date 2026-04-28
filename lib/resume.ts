// Client-safe module: types and pure helpers. The Supabase-backed reads/
// writes live in `lib/resume.server.ts` so this file can be imported from
// "use client" components without dragging in `next/headers`.

export interface ResumeExperience {
  title: string;
  company: string;
  location: string;
  dates: string;
  bullets: string[];
}

export interface ResumeProject {
  name: string;
  dates: string;
  description: string;
}

export interface ResumeData {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  summary: string;
  school: string;
  degree: string;
  gradDate: string;
  gpa: string;
  coursework: string;
  highSchool: string;
  hsGradYear: string;
  certifications: string;
  experience: ResumeExperience[];
  skills: string[];
  projects: ResumeProject[];
}

export type ResumeTemplate = "classic" | "modern" | "project";

// DB-backed slice of ResumeData — top-level resume fields, no experience/projects.
export type ResumeDb = Omit<ResumeData, "experience" | "projects">;

export interface FullResume extends ResumeDb {
  experience: ResumeExperience[];
  projects: ResumeProject[];
}

export function emptyResumeData(): ResumeData {
  return {
    fullName: "",
    email: "",
    phone: "",
    location: "",
    linkedin: "",
    summary: "",
    school: "",
    degree: "",
    gradDate: "",
    gpa: "",
    coursework: "",
    highSchool: "",
    hsGradYear: "",
    certifications: "",
    experience: [emptyExperience()],
    skills: [],
    projects: [emptyProject()],
  };
}

export function emptyExperience(): ResumeExperience {
  return { title: "", company: "", location: "", dates: "", bullets: [] };
}

export function emptyProject(): ResumeProject {
  return { name: "", dates: "", description: "" };
}

export function normalizeSkillsInput(value: string): string[] {
  return value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function hasMinimalContent(data: ResumeData): boolean {
  return Boolean(
    data.fullName.trim() &&
      (data.email.trim() || data.phone.trim()) &&
      (data.summary.trim() ||
        data.experience.some((e) => e.title.trim()) ||
        data.projects.some((p) => p.name.trim())),
  );
}
