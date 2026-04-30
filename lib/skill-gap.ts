// Client-safe module: types, JSON parser, profile fingerprint helper.
// Server-only fetch + persist + prompt-building lives in
// lib/skill-gap.server.ts so this can be imported from "use client"
// components without dragging in next/headers.

import type { ProfileDb } from "@/lib/profile";
import type { FullResume } from "@/lib/resume";

// ── Output schema (mirrors the legacy Stella system prompt) ────────────────

export type GapPriority = "high" | "medium" | "low";

export interface SkillGapMatch {
  skill: string;
  note: string;
}

export interface SkillGapItem {
  skill: string;
  priority: GapPriority;
  boostPct: number;
  note: string;
}

export interface GrowthStep {
  action: string;
  resource: string;
  timeframe: string;
  impact: string;
}

export interface SkillGapAnalysis {
  matchScore: number;
  jobTitle: string;
  roleContext: string;
  matches: SkillGapMatch[];
  gaps: SkillGapItem[];
  growthPath: GrowthStep[];
}

export interface SkillGapInput {
  jdText: string;
  jobTitle: string;
  company: string;
}

export interface SavedSkillGapAnalysis {
  jobTitle: string;
  company: string;
  jdText: string;
  result: SkillGapAnalysis;
  fingerprint: string;
}

// ── Budgets (also enforced server-side) ───────────────────────────────────

export const SKILL_GAP_BUDGET = {
  jdMinChars: 60,
  jdMaxChars: 6000,
  outputTokens: 1400,
  jobTitleMaxChars: 200,
  companyMaxChars: 200,
} as const;

// ── JSON extraction + defensive coercion ───────────────────────────────────
//
// Even with response_format: { type: "json_object" }, we keep a regex
// fallback that grabs the largest brace-balanced span. Models occasionally
// wrap output in ```json fences or preamble despite the JSON-mode flag,
// and this lets us recover instead of bailing.

const PRIORITIES: ReadonlySet<GapPriority> = new Set(["high", "medium", "low"]);

function asString(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}

function asInt(v: unknown, fallback: number, min: number, max: number): number {
  const n =
    typeof v === "number" && Number.isFinite(v)
      ? v
      : typeof v === "string"
        ? parseInt(v, 10)
        : NaN;
  if (Number.isNaN(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function asPriority(v: unknown): GapPriority {
  if (typeof v === "string") {
    const lc = v.toLowerCase();
    if (PRIORITIES.has(lc as GapPriority)) return lc as GapPriority;
  }
  return "medium";
}

function coerceMatches(raw: unknown): SkillGapMatch[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((m): SkillGapMatch | null => {
      if (!m || typeof m !== "object") return null;
      const o = m as Record<string, unknown>;
      const skill = asString(o.skill).trim();
      if (!skill) return null;
      return { skill, note: asString(o.note).trim() };
    })
    .filter((m): m is SkillGapMatch => m !== null);
}

function coerceGaps(raw: unknown): SkillGapItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((g): SkillGapItem | null => {
      if (!g || typeof g !== "object") return null;
      const o = g as Record<string, unknown>;
      const skill = asString(o.skill).trim();
      if (!skill) return null;
      return {
        skill,
        priority: asPriority(o.priority),
        boostPct: asInt(o.boostPct, 8, 1, 50),
        note: asString(o.note).trim(),
      };
    })
    .filter((g): g is SkillGapItem => g !== null);
}

function coerceGrowthPath(raw: unknown): GrowthStep[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((s): GrowthStep | null => {
      if (!s || typeof s !== "object") return null;
      const o = s as Record<string, unknown>;
      const action = asString(o.action).trim();
      if (!action) return null;
      return {
        action,
        resource: asString(o.resource).trim(),
        timeframe: asString(o.timeframe).trim(),
        impact: asString(o.impact).trim(),
      };
    })
    .filter((s): s is GrowthStep => s !== null);
}

/**
 * Extract a structured analysis from a raw model response. Returns null if
 * the response isn't recoverable. The caller should treat null as a parse
 * error to surface in the UI.
 */
export function parseSkillGapJson(text: string): SkillGapAnalysis | null {
  if (!text) return null;

  // Try direct JSON parse first (response_format: json_object case).
  let raw: unknown = null;
  try {
    raw = JSON.parse(text);
  } catch {
    // Fall back to the legacy regex — grab the largest brace-balanced span.
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      raw = JSON.parse(match[0]);
    } catch {
      return null;
    }
  }

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;

  return {
    matchScore: asInt(o.matchScore, 60, 0, 100),
    jobTitle: asString(o.jobTitle).trim(),
    roleContext: asString(o.roleContext).trim(),
    matches: coerceMatches(o.matches),
    gaps: coerceGaps(o.gaps),
    growthPath: coerceGrowthPath(o.growthPath),
  };
}

// ── Profile fingerprint ───────────────────────────────────────────────────
//
// Stable hash of the profile fields the analysis was based on. Stored
// alongside the result; on later page loads we recompute and compare —
// mismatch means the profile changed and the analysis is stale. Mirrors
// the legacy sgProfileFingerprint.

interface FingerprintInputs {
  major: string;
  gpa: string;
  certs: string;
  bio: string;
  technicalSkillNames: string[];
  softSkillNames: string[];
  resumeSkills: string[];
  resumeCertifications: string;
  experienceTitles: string[];
}

function pickFingerprintInputs(
  profile: ProfileDb | null,
  resume: FullResume | null,
): FingerprintInputs {
  return {
    major: profile?.major ?? "",
    gpa: profile?.gpa ?? "",
    certs: profile?.certs ?? "",
    bio: profile?.bio ?? "",
    technicalSkillNames: (profile?.technicalSkills ?? []).map((s) => s.name),
    softSkillNames: (profile?.softSkills ?? []).map((s) => s.name),
    resumeSkills: resume?.skills ?? [],
    resumeCertifications: resume?.certifications ?? "",
    experienceTitles: (resume?.experience ?? []).map((e) =>
      `${e.title}|${e.company}`.toLowerCase(),
    ),
  };
}

export function computeProfileFingerprint(
  profile: ProfileDb | null,
  resume: FullResume | null,
): string {
  // JSON.stringify with sorted keys gives a stable string — same inputs
  // always produce the same fingerprint regardless of object construction
  // order. Sufficient for staleness detection; not cryptographic.
  const inputs = pickFingerprintInputs(profile, resume);
  return JSON.stringify(inputs);
}
