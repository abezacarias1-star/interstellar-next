import {
  emptyExperience,
  emptyProject,
  type ResumeData,
  type ResumeDb,
  type ResumeExperience,
  type ResumeProject,
} from "@/lib/resume";
import {
  getResume,
  updateResume,
  upsertExperience,
  upsertProjects,
} from "@/lib/resume.server";
import type { StellaMessage, StellaRole } from "@/lib/stella";
import { getSupabaseServerClient } from "@/lib/supabase/server";

// ────────────────────────────────────────────────────────────────────────────
// Server-side data layer for Stella conversations + messages, plus the
// <data>{...}</data> parsing/merge logic that funnels Stella's structured
// output into public.resumes.
// ────────────────────────────────────────────────────────────────────────────

interface ConversationRow {
  id: string;
  user_id: string;
  title: string;
}

interface MessageRow {
  id: string;
  role: string;
  content: string;
  created_at: string;
}

/**
 * Returns the user's conversation, creating one if it doesn't exist.
 * `user_id` is UNIQUE on stella_conversations so this is naturally idempotent.
 */
export async function getOrCreateConversation(
  userId: string,
): Promise<ConversationRow> {
  const supabase = await getSupabaseServerClient();

  const existing = await supabase
    .from("stella_conversations")
    .select("id, user_id, title")
    .eq("user_id", userId)
    .maybeSingle();
  if (existing.error) throw existing.error;
  if (existing.data) return existing.data as ConversationRow;

  const created = await supabase
    .from("stella_conversations")
    .insert({ user_id: userId } as never)
    .select("id, user_id, title")
    .single();
  if (created.error) throw created.error;
  return created.data as ConversationRow;
}

export async function getMessages(
  conversationId: string,
  userId: string,
): Promise<StellaMessage[]> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase
    .from("stella_messages")
    .select("id, role, content, created_at")
    .eq("conversation_id", conversationId)
    .eq("user_id", userId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return ((data ?? []) as MessageRow[]).map((row) => ({
    id: row.id,
    role: normalizeRole(row.role),
    content: row.content,
    createdAt: row.created_at,
  }));
}

export async function appendMessage(
  conversationId: string,
  userId: string,
  role: StellaRole,
  content: string,
): Promise<void> {
  const supabase = await getSupabaseServerClient();
  const { error } = await supabase
    .from("stella_messages")
    .insert({
      conversation_id: conversationId,
      user_id: userId,
      role,
      content,
    } as never);
  if (error) throw error;
}

export async function countMessages(
  conversationId: string,
  userId: string,
): Promise<number> {
  const supabase = await getSupabaseServerClient();
  const { count, error } = await supabase
    .from("stella_messages")
    .select("id", { count: "exact", head: true })
    .eq("conversation_id", conversationId)
    .eq("user_id", userId);
  if (error) throw error;
  return count ?? 0;
}

export async function resetConversation(userId: string): Promise<ConversationRow> {
  const supabase = await getSupabaseServerClient();
  // Cascade deletes the messages.
  const del = await supabase
    .from("stella_conversations")
    .delete()
    .eq("user_id", userId);
  if (del.error) throw del.error;
  return getOrCreateConversation(userId);
}

function normalizeRole(value: string): StellaRole {
  if (value === "user" || value === "assistant" || value === "system") {
    return value;
  }
  // Unknown role — fall through as user. RLS guarantees this is the user's
  // own row, so this is just defensive narrowing.
  return "user";
}

// ── <data>{...}</data> extraction ─────────────────────────────────────────

const DATA_BLOCK_RE = /<data>([\s\S]*?)<\/data>/;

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

function coerceDataPartial(raw: Record<string, unknown>): Partial<ResumeData> {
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

// ── Resume merge ──────────────────────────────────────────────────────────

/**
 * Apply Stella's parsed <data> partial to the user's resume.
 *
 * Sprint 3.1 merge semantics:
 *   - Scalar fields: overwrite if the incoming value is a non-empty string.
 *     "Stella discovered the user's location" should beat any prior empty
 *     state, but should not nuke an existing value with an empty string.
 *   - skills: union with existing (case-insensitive dedupe).
 *   - experience: append-only with `title|company` signature dedupe. If
 *     the signature matches an existing entry, replace it (Stella may be
 *     refining a description). Otherwise append.
 *   - projects: same append-or-replace pattern keyed on `name`.
 *
 * Smart diff/merge for arrays (e.g. STAR-rewriting a single bullet without
 * resending the full experience block) is deferred to Sprint 3.2.
 */
export async function mergeStellaResumeData(
  userId: string,
  partial: Partial<ResumeData>,
): Promise<{ touched: boolean }> {
  const scalars: Partial<ResumeDb> = {};
  for (const key of SCALAR_KEYS) {
    const v = partial[key];
    if (typeof v === "string" && v.trim()) {
      (scalars as Record<string, unknown>)[key] = v.trim();
    }
  }

  let touched = false;

  if (Object.keys(scalars).length > 0) {
    await updateResume(userId, scalars);
    touched = true;
  }

  // The legacy code re-fetched `getResume` (3 round-trips per call) once
  // for each of skills/experience/projects. We hoist a single fetch when
  // any of those branches needs it. `getResume` already parallelizes its
  // internal queries via Promise.all, so this drops worst-case from 9
  // round-trips to 3.
  const needsExisting = Boolean(
    partial.skills?.length ||
      partial.experience?.length ||
      partial.projects?.length,
  );
  const existing = needsExisting ? await getResume(userId) : null;

  // skills: pull existing, union with incoming (case-insensitive).
  if (partial.skills?.length && existing) {
    const existingSet = new Set(existing.skills.map((s) => s.toLowerCase()));
    const additions = partial.skills.filter(
      (s) => !existingSet.has(s.toLowerCase()),
    );
    if (additions.length) {
      await updateResume(userId, {
        skills: [...existing.skills, ...additions],
      });
      touched = true;
    }
  }

  // experience: append-or-replace by title|company signature.
  if (partial.experience?.length && existing) {
    const merged = mergeBySig(
      existing.experience,
      partial.experience,
      experienceSig,
    );
    if (merged.changed) {
      await upsertExperience(userId, merged.list);
      touched = true;
    }
  }

  // projects: append-or-replace by name signature.
  if (partial.projects?.length && existing) {
    const merged = mergeBySig(
      existing.projects,
      partial.projects,
      projectSig,
    );
    if (merged.changed) {
      await upsertProjects(userId, merged.list);
      touched = true;
    }
  }

  return { touched };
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
