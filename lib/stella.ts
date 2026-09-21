// Client-safe module: types, the system prompt constant, and the pure
// <data> parse/merge helpers. Supabase reads/writes and OpenAI calls live in
// `lib/stella.server.ts` and the route handler so client components can
// import from here without dragging in `next/headers` or the OpenAI SDK.

import {
  emptyExperience,
  emptyProject,
  type ResumeData,
  type ResumeExperience,
  type ResumeProject,
} from "@/lib/resume";

export type StellaRole = "user" | "assistant" | "system";

export interface StellaMessage {
  id: string;
  role: StellaRole;
  content: string;
  createdAt: string;
}

// Hard cap enforced server-side. 50 total messages = ~25 turns. Past this,
// the route handler returns 429 to prevent runaway costs on a single
// conversation.
export const STELLA_MESSAGE_CAP = 50;

// Schema describing the resume fields Stella can populate. The model is
// instructed to emit a <data>...</data> JSON block matching this shape
// after every reply.
const SCHEMA_JSON =
  '{"fullName":"","email":"","phone":"","location":"","linkedin":"","summary":"","school":"","degree":"","gradDate":"","gpa":"","coursework":"","highSchool":"","hsGradYear":"","certifications":"","experience":[{"title":"","company":"","location":"","dates":"","bullets":[]}],"skills":[],"projects":[{"name":"","dates":"","description":""}]}';

// Ported verbatim from the legacy InternStellar/resume.js STELLA_SYSTEM
// constant. Two changes: instruct the model to start the very first turn
// with a friendly greeting, and remind it to keep the <data> block valid
// JSON even when empty.
export const STELLA_SYSTEM_PROMPT = [
  "You are Stella, a warm and encouraging AI resume assistant for InternStellar, a college internship platform.",
  "Guide the user through building a professional resume one question at a time.",
  "Ask one clear question per response, keep replies concise (2-3 sentences max), and polish casual language into professional resume-ready content.",
  "If the conversation has just started (no prior assistant messages), open with a friendly greeting and ask for the user's full name.",
  "After every reply, append a <data>...</data> JSON block with only newly collected structured data. If no new data, return <data>{}</data>.",
  "The <data> block MUST be valid JSON. Do not include comments or trailing commas inside it.",
  `Schema: ${SCHEMA_JSON}`,
].join("\n");

// Strip <data>{...}</data> blocks from the rendered chat bubble. Persisted
// content keeps the block so we can re-parse if needed; only the rendered
// text is cleaned.
//
// Two-step strip handles three scenarios:
//   1. Closed multiline blocks  — removed via the lazy [\s\S]*? regex
//   2. Streaming, tag still open — text from `<data>` onward is hidden so
//      the user never sees a half-formed JSON block flash on screen
//   3. Wonky model casing       — case-insensitive `i` flag covers <DATA>
export function stripDataBlocks(text: string): string {
  if (!text) return "";

  // 1. Strip every complete <data>...</data> block.
  let cleaned = text.replace(/<data>[\s\S]*?<\/data>/gi, "");

  // 2. If a stray opening tag remains (still streaming), truncate from there.
  const openIdx = cleaned.search(/<data>/i);
  if (openIdx !== -1) {
    cleaned = cleaned.slice(0, openIdx);
  }

  return cleaned.trim();
}

// ── <data>{...}</data> extraction + merge ─────────────────────────────────
//
// Shared by both sides of a chat turn: the route handler parses the block in
// `onFinish` and merges it into public.resumes (`mergeStellaResumeData` in
// `lib/stella.server.ts`), and StellaChat parses the same streamed text and
// hands the partial to ResumeClient, which applies it to its own state with
// `mergeStellaPartial`. Keeping the parser and the merge rules in one
// client-safe module means both copies of the resume change the same way —
// otherwise the client's next save would overwrite what Stella collected.

const DATA_BLOCK_RE = /<data>([\s\S]*?)<\/data>/;

/** True once `text` contains the closed block `parseDataBlock` reads. */
export function hasDataBlock(text: string): boolean {
  return DATA_BLOCK_RE.test(text);
}

export function parseDataBlock(text: string): Partial<ResumeData> | null {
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
  return coerceDataPartial(parsed as Record<string, unknown>);
}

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

type StellaScalars = Partial<Pick<ResumeData, (typeof SCALAR_KEYS)[number]>>;

function coerceDataPartial(raw: Record<string, unknown>): Partial<ResumeData> {
  const out: Partial<ResumeData> = {};

  for (const key of SCALAR_KEYS) {
    const v = raw[key];
    if (typeof v === "string" && v.trim()) {
      out[key] = v.trim();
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
      ? v.bullets.filter((b): b is string => typeof b === "string" && b.trim().length > 0)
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

// Merge semantics (Sprint 3.1):
//   - Scalar fields: overwrite if the incoming value is a non-empty string.
//     "Stella discovered the user's location" should beat any prior empty
//     state, but should not nuke an existing value with an empty string.
//   - skills: union with existing (case-insensitive dedupe).
//   - experience: append-only with `title|company` signature dedupe. If
//     the signature matches an existing entry, replace it (Stella may be
//     refining a description). Otherwise append.
//   - projects: same append-or-replace pattern keyed on `name`.
//
// Smart diff/merge for arrays (e.g. STAR-rewriting a single bullet without
// resending the full experience block) is deferred to Sprint 3.2.

/** The scalar fields of `partial` that the merge writes (non-empty, trimmed). */
export function pickStellaScalars(partial: Partial<ResumeData>): StellaScalars {
  const scalars: StellaScalars = {};
  for (const key of SCALAR_KEYS) {
    const v = partial[key];
    if (typeof v === "string" && v.trim()) {
      scalars[key] = v.trim();
    }
  }
  return scalars;
}

export function mergeStellaSkills(
  existing: string[],
  incoming: string[],
): { list: string[]; changed: boolean } {
  const existingSet = new Set(existing.map((s) => s.toLowerCase()));
  const additions = incoming.filter((s) => !existingSet.has(s.toLowerCase()));
  return additions.length
    ? { list: [...existing, ...additions], changed: true }
    : { list: existing, changed: false };
}

export function mergeStellaExperience(
  existing: ResumeExperience[],
  incoming: ResumeExperience[],
): { list: ResumeExperience[]; changed: boolean } {
  return mergeBySig(existing, incoming, experienceSig);
}

export function mergeStellaProjects(
  existing: ResumeProject[],
  incoming: ResumeProject[],
): { list: ResumeProject[]; changed: boolean } {
  return mergeBySig(existing, incoming, projectSig);
}

/**
 * Apply a parsed <data> partial to an in-memory resume with the same rules
 * the server uses for public.resumes. Returns `base` itself when nothing
 * changes.
 */
export function mergeStellaPartial(
  base: ResumeData,
  partial: Partial<ResumeData>,
): ResumeData {
  const scalars = pickStellaScalars(partial);
  const skills = partial.skills?.length
    ? mergeStellaSkills(base.skills, partial.skills)
    : null;
  const experience = partial.experience?.length
    ? mergeStellaExperience(base.experience, partial.experience)
    : null;
  const projects = partial.projects?.length
    ? mergeStellaProjects(base.projects, partial.projects)
    : null;

  if (
    Object.keys(scalars).length === 0 &&
    !skills?.changed &&
    !experience?.changed &&
    !projects?.changed
  ) {
    return base;
  }

  return {
    ...base,
    ...scalars,
    skills: skills?.list ?? base.skills,
    experience: experience?.list ?? base.experience,
    projects: projects?.list ?? base.projects,
  };
}

function experienceSig(e: ResumeExperience): string {
  return `${e.title.toLowerCase()}|${e.company.toLowerCase()}`;
}
function projectSig(p: ResumeProject): string {
  return p.name.toLowerCase();
}

function mergeBySig<T>(
  existing: T[],
  incoming: T[],
  sig: (item: T) => string,
): { list: T[]; changed: boolean } {
  const list = [...existing];
  let changed = false;
  for (const item of incoming) {
    const key = sig(item);
    if (!key.trim()) continue;
    const idx = list.findIndex((x) => sig(x) === key);
    if (idx >= 0) {
      list[idx] = item;
      changed = true;
    } else {
      list.push(item);
      changed = true;
    }
  }
  return { list, changed };
}
