import type { ResumeData } from "@/lib/resume";
import {
  getResume,
  updateResume,
  upsertExperience,
  upsertProjects,
} from "@/lib/resume.server";
import {
  mergeStellaExperience,
  mergeStellaProjects,
  mergeStellaSkills,
  pickStellaScalars,
  type StellaMessage,
  type StellaRole,
} from "@/lib/stella";
import { getSupabaseServerClient } from "@/lib/supabase/server";

// ────────────────────────────────────────────────────────────────────────────
// Server-side data layer for Stella conversations + messages, plus the
// merge that funnels Stella's parsed <data>{...}</data> output into
// public.resumes.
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

// ── Resume merge ──────────────────────────────────────────────────────────

/**
 * Apply Stella's parsed <data> partial to the user's resume.
 *
 * The merge rules (and the <data> parser) live in `lib/stella.ts` so that
 * StellaChat can apply the same partial to ResumeClient's state with
 * `mergeStellaPartial`; see the comment there for the semantics. This
 * function only decides which writes that implies for public.resumes.
 */
export async function mergeStellaResumeData(
  userId: string,
  partial: Partial<ResumeData>,
): Promise<{ touched: boolean }> {
  const scalars = pickStellaScalars(partial);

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
    const merged = mergeStellaSkills(existing.skills, partial.skills);
    if (merged.changed) {
      await updateResume(userId, { skills: merged.list });
      touched = true;
    }
  }

  // experience: append-or-replace by title|company signature.
  if (partial.experience?.length && existing) {
    const merged = mergeStellaExperience(
      existing.experience,
      partial.experience,
    );
    if (merged.changed) {
      await upsertExperience(userId, merged.list);
      touched = true;
    }
  }

  // projects: append-or-replace by name signature.
  if (partial.projects?.length && existing) {
    const merged = mergeStellaProjects(existing.projects, partial.projects);
    if (merged.changed) {
      await upsertProjects(userId, merged.list);
      touched = true;
    }
  }

  return { touched };
}
