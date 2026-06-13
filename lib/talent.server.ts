import { getSupabaseServerClient } from "@/lib/supabase/server";

import type { DDSection } from "@/lib/profile-deepdive";
import type { TalentDeepDive, TalentProfile } from "@/lib/talent";

// Supabase data layer for the employer Talent Radar. Reads student profiles
// through the session-scoped server client, so RLS decides visibility: the
// talent_directory_select policy (0009, tightened in 0010/0015) grants
// employer readers discoverable *student* profiles; anonymous visitors read
// zero rows and the dashboard renders its empty state. The explicit
// account_type filter below mirrors the policy so intent is visible in the
// query (and the directory stays correct even against a pre-0015 database).

const TALENT_COLUMNS =
  "id, name, university, major, gpa, technical_skills, grad_year, bio, tagline, certs, years_exp";

interface TalentRow {
  id: string;
  name: string;
  university: string;
  major: string;
  gpa: string;
  technical_skills: unknown;
  grad_year: string;
  bio: string;
  tagline: string;
  certs: string;
  years_exp: string;
}

/** Max skill pills on the card face (the modal shows the full set). */
const CARD_SKILL_LIMIT = 4;
const FOCUS_AREA_LIMIT = 8;
const DIRECTORY_LIMIT = 24;

/** technical_skills is owner-written jsonb — validate every item. */
function parseSkills(value: unknown): Array<{ name: string; level: number }> {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is { name: string; level?: unknown } =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as { name?: unknown }).name === "string" &&
        ((item as { name: string }).name.trim().length > 0),
    )
    .map((item) => ({
      name: item.name.trim(),
      level: typeof item.level === "number" ? item.level : 0,
    }))
    .sort((a, b) => b.level - a.level);
}

/** Field-of-study theming, mirroring the resource-nebula category palette. */
function themeForMajor(major: string): { icon: string; accent: string } {
  const m = major.toLowerCase();
  if (m.includes("construction")) return { icon: "fas fa-hard-hat", accent: "#ff8c42" };
  if (m.includes("civil")) return { icon: "fas fa-road", accent: "#ffd966" };
  if (m.includes("comput") || m.includes("software"))
    return { icon: "fas fa-code", accent: "#00cfff" };
  if (m.includes("business") || m.includes("analytics") || m.includes("finance") || m.includes("marketing"))
    return { icon: "fas fa-chart-line", accent: "#c890ff" };
  if (m.includes("design") || m.includes("ux"))
    return { icon: "fas fa-pen-ruler", accent: "#a78bfa" };
  if (m.includes("engineering")) return { icon: "fas fa-gears", accent: "#8ae9ff" };
  return { icon: "fas fa-user-astronaut", accent: "#00cfff" };
}

/**
 * DB row → TalentProfile. Sections are built only from data the student
 * actually has — the modal renders whatever sections exist, so sparse
 * profiles degrade gracefully instead of showing fabricated content.
 * Returns null for rows too empty to present (no usable name).
 */
export function rowToTalentProfile(row: TalentRow): TalentProfile | null {
  const name = row.name.trim();
  if (!name) return null;

  const skills = parseSkills(row.technical_skills);
  const university = row.university.trim() || "University not listed";
  const major = row.major.trim() || "Undeclared";
  const gpa = row.gpa.trim() || "—";
  const gradYear = row.grad_year.trim();
  const theme = themeForMajor(major);

  const sections: DDSection[] = [];

  const mission = row.bio.trim() || row.tagline.trim();
  if (mission) {
    sections.push({ heading: "Mission Profile", type: "text", body: mission });
  }

  if (skills.length > 0) {
    sections.push({
      heading: "Core Focus Areas",
      type: "tags",
      items: skills.slice(0, FOCUS_AREA_LIMIT).map((skill) => skill.name),
    });
  }

  const credentials: Array<{ icon: string; label: string }> = [];
  if (row.certs.trim()) {
    credentials.push({ icon: "fas fa-award", label: row.certs.trim() });
  }
  if (row.years_exp.trim()) {
    credentials.push({
      icon: "fas fa-briefcase",
      label: `${row.years_exp.trim()} experience (incl. projects)`,
    });
  }
  if (credentials.length > 0) {
    sections.push({
      heading: "Credentials & Experience",
      type: "icon-list",
      items: credentials,
    });
  }

  const deepDive: TalentDeepDive = {
    icon: theme.icon,
    subtitle: `${major} — ${university}`,
    accent: theme.accent,
    sections,
  };

  return {
    id: row.id,
    name,
    university,
    major,
    gpa,
    skills: skills.slice(0, CARD_SKILL_LIMIT).map((skill) => skill.name),
    classYear: gradYear ? `Class of ${gradYear}` : "Class year TBD",
    deepDive,
  };
}

/**
 * Fetch the talent directory for the employer dashboard. Errors degrade to
 * an empty directory (the page shows its empty state) rather than crashing
 * the dashboard — the error is logged for diagnosis.
 */
export async function fetchTalentProfiles(): Promise<TalentProfile[]> {
  const supabase = await getSupabaseServerClient();

  const { data, error } = await supabase
    .from("profiles")
    .select(TALENT_COLUMNS)
    .eq("account_type", "student")
    .order("updated_at", { ascending: false })
    .limit(DIRECTORY_LIMIT);

  if (error) {
    console.error("[talent] directory query failed:", error.message);
    return [];
  }

  return ((data ?? []) as unknown as TalentRow[])
    .map(rowToTalentProfile)
    .filter((talent): talent is TalentProfile => talent !== null);
}

/**
 * Profiles for an explicit id set — the pipeline view. Queries by id rather
 * than filtering the newest-24 directory window, so old saves never silently
 * drop out. RLS still applies: a saved candidate who has since turned off
 * `discoverable` disappears from the pipeline, which is the consent-correct
 * outcome. Results are returned in the caller's id order (the pipeline passes
 * ids most-recently-saved first) — a shortlist should be ordered by when you
 * saved someone, not by when they last edited their profile.
 */
export async function fetchTalentProfilesByIds(
  ids: string[],
): Promise<TalentProfile[]> {
  if (ids.length === 0) return [];

  const supabase = await getSupabaseServerClient();

  const { data, error } = await supabase
    .from("profiles")
    .select(TALENT_COLUMNS)
    .eq("account_type", "student")
    .in("id", ids);

  if (error) {
    console.error("[talent] pipeline profiles query failed:", error.message);
    return [];
  }

  const profiles = ((data ?? []) as unknown as TalentRow[])
    .map(rowToTalentProfile)
    .filter((talent): talent is TalentProfile => talent !== null);

  // `.in()` returns rows in arbitrary order; restore the caller's order so the
  // shortlist reads most-recently-saved first.
  const rank = new Map(ids.map((id, index) => [id, index]));
  return profiles.sort(
    (a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0),
  );
}
