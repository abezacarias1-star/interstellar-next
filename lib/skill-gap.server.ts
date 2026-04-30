import type { ProfileDb } from "@/lib/profile";
import type { FullResume } from "@/lib/resume";
import type {
  SavedSkillGapAnalysis,
  SkillGapAnalysis,
  SkillGapInput,
} from "@/lib/skill-gap";
import { getSupabaseServerClient } from "@/lib/supabase/server";

// ────────────────────────────────────────────────────────────────────────────
// Server-side data layer for skill-gap analyses + profile-context builder
// + system prompt. The route handler imports these to construct the
// streamText call; the page RSC reads via getCurrentUserSkillGapAnalysis.
// ────────────────────────────────────────────────────────────────────────────

interface SkillGapRow {
  user_id: string;
  job_title: string;
  company: string;
  jd_text: string;
  result: unknown;
  fingerprint: string;
}

const COLUMNS =
  "user_id, job_title, company, jd_text, result, fingerprint";

function rowToSaved(row: SkillGapRow): SavedSkillGapAnalysis {
  return {
    jobTitle: row.job_title,
    company: row.company,
    jdText: row.jd_text,
    result: row.result as SkillGapAnalysis,
    fingerprint: row.fingerprint,
  };
}

export async function getSkillGapAnalysis(
  userId: string,
): Promise<SavedSkillGapAnalysis | null> {
  const supabase = await getSupabaseServerClient();
  const { data, error } = await supabase
    .from("skill_gap_analyses")
    .select(COLUMNS)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;
  return rowToSaved(data as SkillGapRow);
}

export async function saveSkillGapAnalysis(
  userId: string,
  input: SkillGapInput,
  result: SkillGapAnalysis,
  fingerprint: string,
): Promise<void> {
  const supabase = await getSupabaseServerClient();
  // user_id is the PK; UPSERT semantics overwrite the prior analysis.
  const { error } = await supabase
    .from("skill_gap_analyses")
    .upsert(
      {
        user_id: userId,
        job_title: input.jobTitle,
        company: input.company,
        jd_text: input.jdText,
        // jsonb column accepts any serializable shape
        result: result as unknown as Record<string, unknown>,
        fingerprint,
      } as never,
      { onConflict: "user_id" },
    );
  if (error) throw error;
}

export async function deleteSkillGapAnalysis(userId: string): Promise<void> {
  const supabase = await getSupabaseServerClient();
  const { error } = await supabase
    .from("skill_gap_analyses")
    .delete()
    .eq("user_id", userId);
  if (error) throw error;
}

export async function getCurrentUserSkillGapAnalysis(): Promise<SavedSkillGapAnalysis | null> {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  return getSkillGapAnalysis(user.id);
}

// ── Prompt construction ───────────────────────────────────────────────────

const SCHEMA_DESCRIPTION = [
  '{',
  '  "matchScore": <0-100 integer>,',
  '  "jobTitle": "<cleaned title>",',
  '  "roleContext": "<2 sentences: what the role does + why this student is a good base fit>",',
  '  "matches": [{"skill": "<name>", "note": "<1 sentence showing how student already demonstrates this>"}],',
  '  "gaps": [{"skill": "<name>", "priority": "<high|medium|low>", "boostPct": <5-20 integer>, "note": "<why it matters for this role>"}],',
  '  "growthPath": [{"action": "<specific step>", "resource": "<real platform/site>", "timeframe": "<e.g. 1 week>", "impact": "<1 sentence career impact>"}]',
  '}',
].join("\n");

export const SKILL_GAP_SYSTEM_PROMPT = [
  "You are Stella, an expert recruiter and career coach for InternStellar.",
  "Analyze the student's profile against the job description and return ONLY valid JSON with no explanation.",
  "Output JSON shape:",
  SCHEMA_DESCRIPTION,
  "",
  "Rules:",
  "- matchScore: realistic 0-100 integer based on overall JD alignment",
  "- matches: 3-8 items the student genuinely HAS — reference real project names, cert names, skill names from their profile",
  "- gaps: 3-7 items EXPLICITLY required/preferred in the JD that are missing from the student's profile, ordered high → low priority",
  "- boostPct per gap: integer 5-20, how much closing this gap would raise match score",
  "- growthPath: 3-5 specific, actionable steps with real resource names (LinkedIn Learning, OSHA.gov, Coursera, Procore certification, etc.)",
  "- Be precise: use the student's actual project titles and skill names when referencing them",
].join("\n");

/**
 * Build the human-readable profile/resume context that gets fed to the
 * model alongside the JD. Mirrors the legacy buildStudentProfileContext
 * but typed against current ProfileDb / FullResume shapes.
 */
export function buildStudentProfileContext(
  profile: ProfileDb | null,
  resume: FullResume | null,
): string {
  const lines: string[] = ["=== STUDENT PROFILE ==="];

  if (profile) {
    lines.push(`Name: ${profile.name || ""}`);
    lines.push(`Major: ${profile.major || ""}`);
    lines.push(`University: ${profile.university || ""}`);
    lines.push(`GPA: ${profile.gpa || ""}`);
    lines.push(`Top Certification: ${profile.certs || ""}`);
    lines.push(`Bio: ${profile.bio || ""}`);
    lines.push("");

    if (profile.technicalSkills.length) {
      lines.push("Technical Skills (proficiency 1-5):");
      for (const s of profile.technicalSkills) {
        lines.push(`  - ${s.name} (level ${s.level}/5)`);
      }
      lines.push("");
    }

    if (profile.softSkills.length) {
      lines.push(
        "Soft Skills: " + profile.softSkills.map((s) => s.name).join(", "),
      );
      lines.push("");
    }
  }

  if (resume) {
    if (resume.experience.length) {
      lines.push("Work Experience:");
      for (const e of resume.experience) {
        lines.push(
          `  - ${e.title || ""} at ${e.company || ""} (${e.dates || ""})`,
        );
        for (const b of e.bullets.slice(0, 2)) {
          lines.push(`    • ${b}`);
        }
      }
      lines.push("");
    }
    if (resume.skills.length) {
      lines.push("Resume Skills: " + resume.skills.join(", "));
    }
    if (resume.certifications) {
      lines.push(`Certifications (resume): ${resume.certifications}`);
    }
    if (resume.projects.length) {
      lines.push("");
      lines.push("Projects:");
      for (const p of resume.projects) {
        lines.push(`  - ${p.name} (${p.dates || ""})`);
        if (p.description) lines.push(`    ${p.description}`);
      }
    }
  }

  return lines.join("\n");
}
