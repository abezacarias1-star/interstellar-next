// Client-safe parsing helpers for the PDF/.txt resume upload flow.
//
// The server streams the model's full reply (preamble + <data>{...}</data>
// JSON block) and the client parses it here, then hands the result to
// `setData` so the user lands in the form scene with their fields prefilled.
//
// Why client-side parse? Per Sprint 3.4 decision C: we never auto-persist.
// The user reviews the extraction and clicks Save explicitly — so the
// server has no business writing to the resume in onFinish.

import {
  emptyExperience,
  emptyProject,
  type ResumeData,
  type ResumeExperience,
  type ResumeProject,
} from "@/lib/resume";

const DATA_BLOCK_RE = /<data>([\s\S]*?)<\/data>/i;

const SCALAR_KEYS = [
  "fullName",
  "email",
  "phone",
  "location",
  "linkedin",
  "summary",
  "school",
  "degree",
  "gradDate",
  "gpa",
  "coursework",
  "highSchool",
  "hsGradYear",
  "certifications",
] as const;

/**
 * Pull the JSON block out of the streamed model reply and coerce it into
 * a partial ResumeData. Returns null if the text doesn't contain a parseable
 * <data>...</data> block — caller decides how to surface that to the user
 * (we treat it as an extraction failure).
 */
export function parseUploadedResumeData(
  text: string,
): Partial<ResumeData> | null {
  if (!text) return null;
  const match = text.match(DATA_BLOCK_RE);
  if (!match || !match[1]) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(match[1].trim());
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }
  return coerce(parsed as Record<string, unknown>);
}

function coerce(raw: Record<string, unknown>): Partial<ResumeData> {
  const out: Partial<ResumeData> = {};

  for (const key of SCALAR_KEYS) {
    const v = raw[key];
    if (typeof v === "string" && v.trim()) {
      (out as Record<string, unknown>)[key] = v.trim();
    }
  }

  if (Array.isArray(raw.skills)) {
    const skills = raw.skills.filter(
      (s): s is string => typeof s === "string" && s.trim().length > 0,
    );
    if (skills.length) out.skills = skills.map((s) => s.trim());
  }

  if (Array.isArray(raw.experience)) {
    const items = raw.experience
      .map(coerceExperience)
      .filter((e): e is ResumeExperience => e !== null);
    if (items.length) out.experience = items;
  }

  if (Array.isArray(raw.projects)) {
    const items = raw.projects
      .map(coerceProject)
      .filter((p): p is ResumeProject => p !== null);
    if (items.length) out.projects = items;
  }

  return out;
}

function coerceExperience(raw: unknown): ResumeExperience | null {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Record<string, unknown>;
  const title = typeof v.title === "string" ? v.title.trim() : "";
  const company = typeof v.company === "string" ? v.company.trim() : "";
  if (!title && !company) return null;
  return {
    ...emptyExperience(),
    title,
    company,
    location: typeof v.location === "string" ? v.location.trim() : "",
    dates: typeof v.dates === "string" ? v.dates.trim() : "",
    bullets: Array.isArray(v.bullets)
      ? v.bullets.filter(
          (b): b is string => typeof b === "string" && b.trim().length > 0,
        )
      : [],
  };
}

function coerceProject(raw: unknown): ResumeProject | null {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Record<string, unknown>;
  const name = typeof v.name === "string" ? v.name.trim() : "";
  if (!name) return null;
  return {
    ...emptyProject(),
    name,
    dates: typeof v.dates === "string" ? v.dates.trim() : "",
    description: typeof v.description === "string" ? v.description.trim() : "",
  };
}

/**
 * Strip <data>{...}</data> + everything after from the streamed reply so
 * only the human-readable preamble shows up in the uploading scene's
 * status line. Mirrors stella.ts's stripDataBlocks but without the
 * "still-streaming-open-tag" branch — uploads only render the preamble
 * during streaming, never the truncated form.
 */
export function stripDataPreamble(text: string): string {
  if (!text) return "";
  const idx = text.search(/<data>/i);
  if (idx === -1) return text.trim();
  return text.slice(0, idx).trim();
}
