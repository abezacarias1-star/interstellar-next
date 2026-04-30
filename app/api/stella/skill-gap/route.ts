import { openai } from "@ai-sdk/openai";
import { streamText, type ModelMessage } from "ai";
import { revalidatePath } from "next/cache";

import { errorJson } from "@/lib/errors";
import { getCurrentUserProfile } from "@/lib/profile.server";
import { getCurrentUserResume } from "@/lib/resume.server";
import {
  computeProfileFingerprint,
  parseSkillGapJson,
  SKILL_GAP_BUDGET,
  type SkillGapInput,
} from "@/lib/skill-gap";
import {
  buildStudentProfileContext,
  saveSkillGapAnalysis,
  SKILL_GAP_SYSTEM_PROMPT,
} from "@/lib/skill-gap.server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

// Streaming Skill Gap Analysis. Auth-gated. Pulls profile + resume from
// Supabase server-side (never trusts client-supplied profile data),
// streams JSON output via streamText, parses + persists in onFinish.
//
// JSON-mode note: @ai-sdk/openai v3 exposes JSON Schema mode through
// `generateObject`, which is non-streaming. To preserve our shared
// streaming hook + UX, we enforce JSON output via the system prompt and
// rely on the defensive regex/coerce parser in lib/skill-gap.ts as the
// safety net. With temperature 0.3 + gpt-4o-mini following the strict
// schema instruction, malformed responses are rare; when they happen,
// the safety net recovers and the client surfaces a parse error inline.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface SkillGapBody {
  jdText?: unknown;
  jobTitle?: unknown;
  company?: unknown;
}

export async function POST(request: Request): Promise<Response> {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    const env = errorJson(null, "unauthenticated");
    return Response.json(env.body, { status: env.status });
  }

  let body: SkillGapBody;
  try {
    body = (await request.json()) as SkillGapBody;
  } catch {
    const env = errorJson(null, "validation", "Invalid JSON body.");
    return Response.json(env.body, { status: env.status });
  }

  const jdText = typeof body.jdText === "string" ? body.jdText.trim() : "";
  const jobTitle =
    typeof body.jobTitle === "string"
      ? body.jobTitle.trim().slice(0, SKILL_GAP_BUDGET.jobTitleMaxChars)
      : "";
  const company =
    typeof body.company === "string"
      ? body.company.trim().slice(0, SKILL_GAP_BUDGET.companyMaxChars)
      : "";

  if (jdText.length < SKILL_GAP_BUDGET.jdMinChars) {
    const env = errorJson(
      null,
      "validation",
      `Paste at least ${SKILL_GAP_BUDGET.jdMinChars} characters of the job description.`,
    );
    return Response.json(env.body, { status: env.status });
  }

  if (!process.env.OPENAI_API_KEY) {
    const env = errorJson(null, "not_configured");
    return Response.json(env.body, { status: env.status });
  }

  // Truncate JD before sending to the model. Above 6k chars buys little
  // signal for JD analysis and bloats input cost.
  const jdForPrompt = jdText.slice(0, SKILL_GAP_BUDGET.jdMaxChars);

  // Pull authoritative profile + resume server-side. Client never sends us
  // these fields — RLS enforces ownership at the row level too.
  const [profile, resume] = await Promise.all([
    getCurrentUserProfile(),
    getCurrentUserResume(),
  ]);

  const profileContext = buildStudentProfileContext(profile, resume);
  const fingerprint = computeProfileFingerprint(profile, resume);

  const userMessage = [
    profileContext,
    "",
    "=== JOB DESCRIPTION ===",
    jdForPrompt,
  ].join("\n");

  const messages: ModelMessage[] = [
    { role: "system", content: SKILL_GAP_SYSTEM_PROMPT },
    { role: "user", content: userMessage },
  ];

  const input: SkillGapInput = { jdText, jobTitle, company };

  try {
    const result = streamText({
      model: openai("gpt-4o-mini"),
      messages,
      temperature: 0.3,
      maxOutputTokens: SKILL_GAP_BUDGET.outputTokens,
      onFinish: async ({ text: rawText }) => {
        const parsed = parseSkillGapJson(rawText);
        if (!parsed) {
          // Don't persist on parse failure — the client will surface a
          // parse error and prompt the user to retry. Logged for debugging.
          console.error(
            "Skill Gap: parser returned null. Raw output:",
            rawText.slice(0, 500),
          );
          return;
        }

        try {
          await saveSkillGapAnalysis(user.id, input, parsed, fingerprint);
          revalidatePath("/profile");
        } catch (err) {
          console.error("Skill Gap: persist failed:", err);
        }
      },
    });

    return result.toTextStreamResponse();
  } catch (err) {
    const env = errorJson(err, "upstream_failed", "Stella couldn't reach the model.");
    return Response.json(env.body, { status: env.status });
  }
}
