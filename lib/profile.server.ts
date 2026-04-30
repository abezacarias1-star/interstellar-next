import { getSupabaseServerClient } from "@/lib/supabase/server";

import type { Project, ProfileDb, Skill } from "@/lib/profile";

// ────────────────────────────────────────────────────────────────────────────
// Supabase data layer for profiles.
//
// Lives in its own `*.server.ts` module so client components can import
// types and helpers from `lib/profile.ts` without dragging in `next/headers`.
//
// `profiles` is auto-created by the `handle_new_user` trigger on signup, so
// reads always resolve to a row for an authenticated user. Writes use UPDATE.
// ────────────────────────────────────────────────────────────────────────────

type ProfileRow = {
  id: string;
  name: string;
  tagline: string;
  university: string;
  status_text: string;
  gpa: string;
  major: string;
  years_exp: string;
  certs: string;
  bio: string;
  avatar_src: string | null;
  banner_src: string | null;
  technical_skills: unknown;
  soft_skills: unknown;
  projects: unknown;
};

const PROFILE_COLUMNS =
  "id, name, tagline, university, status_text, gpa, major, years_exp, certs, bio, avatar_src, banner_src, technical_skills, soft_skills, projects";

/** Defensive coercion for the jsonb `projects` column. We control writes but
 *  the column is jsonb (no shape enforcement at the DB layer), so any
 *  malformed entry — null, missing fields, wrong types — is filtered out
 *  rather than blowing up the whole profile load. */
function coerceProjects(raw: unknown): Project[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry): Project[] => {
    if (!entry || typeof entry !== "object") return [];
    const v = entry as Record<string, unknown>;
    const id = typeof v.id === "string" && v.id ? v.id : null;
    if (!id) return [];
    return [
      {
        id,
        title: typeof v.title === "string" ? v.title : "",
        description: typeof v.description === "string" ? v.description : "",
        url: typeof v.url === "string" ? v.url : "",
        date: typeof v.date === "string" ? v.date : "",
        imageSrc:
          typeof v.imageSrc === "string"
            ? v.imageSrc
            : v.imageSrc === null
              ? null
              : null,
        iconClass:
          typeof v.iconClass === "string" && v.iconClass
            ? v.iconClass
            : "fas fa-project-diagram",
        gradientFrom:
          typeof v.gradientFrom === "string" && v.gradientFrom
            ? v.gradientFrom
            : "#0d2137",
        gradientTo:
          typeof v.gradientTo === "string" && v.gradientTo
            ? v.gradientTo
            : "#01404d",
        tags: Array.isArray(v.tags)
          ? v.tags.filter((t): t is string => typeof t === "string")
          : [],
      },
    ];
  });
}

function rowToProfile(row: ProfileRow): ProfileDb {
  return {
    name: row.name,
    tagline: row.tagline,
    university: row.university,
    statusText: row.status_text,
    gpa: row.gpa,
    major: row.major,
    yearsExp: row.years_exp,
    certs: row.certs,
    bio: row.bio,
    avatarSrc: row.avatar_src,
    bannerSrc: row.banner_src,
    technicalSkills: Array.isArray(row.technical_skills)
      ? (row.technical_skills as Skill[])
      : [],
    softSkills: Array.isArray(row.soft_skills) ? (row.soft_skills as Skill[]) : [],
    projects: coerceProjects(row.projects),
  };
}

function partialToRow(partial: Partial<ProfileDb>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (partial.name !== undefined) row.name = partial.name;
  if (partial.tagline !== undefined) row.tagline = partial.tagline;
  if (partial.university !== undefined) row.university = partial.university;
  if (partial.statusText !== undefined) row.status_text = partial.statusText;
  if (partial.gpa !== undefined) row.gpa = partial.gpa;
  if (partial.major !== undefined) row.major = partial.major;
  if (partial.yearsExp !== undefined) row.years_exp = partial.yearsExp;
  if (partial.certs !== undefined) row.certs = partial.certs;
  if (partial.bio !== undefined) row.bio = partial.bio;
  if (partial.avatarSrc !== undefined) row.avatar_src = partial.avatarSrc;
  if (partial.bannerSrc !== undefined) row.banner_src = partial.bannerSrc;
  if (partial.technicalSkills !== undefined)
    row.technical_skills = partial.technicalSkills;
  if (partial.softSkills !== undefined) row.soft_skills = partial.softSkills;
  if (partial.projects !== undefined) row.projects = partial.projects;
  return row;
}

export async function getProfile(userId: string): Promise<ProfileDb | null> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", userId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return rowToProfile(data as ProfileRow);
}

export async function updateProfile(
  userId: string,
  partial: Partial<ProfileDb>,
): Promise<ProfileDb> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .update(partialToRow(partial) as never)
    .eq("id", userId)
    .select(PROFILE_COLUMNS)
    .single();

  if (error) throw error;
  return rowToProfile(data as ProfileRow);
}

export async function getCurrentUserProfile(): Promise<ProfileDb | null> {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  return getProfile(user.id);
}
