import { openai } from "@ai-sdk/openai";
import { streamText, type ModelMessage } from "ai";

import { errorJson } from "@/lib/errors";
import {
  detectVerbCategory,
  STAR_REWRITE_BUDGET,
} from "@/lib/stella-star";
import { buildStarSystemPrompt } from "@/lib/stella-star.server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

// Single-shot STAR rewrite endpoint. Auth-gated, streams a plain-text
// response. No persistence — the client either accepts the rewrite (form
// state mutates locally and saves via the existing saveResumeAction) or
// discards it.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RewriteBody {
  originalBullet?: unknown;
  quantifiedDetail?: unknown;
  roleHint?: unknown;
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

  let body: RewriteBody;
  try {
    body = (await request.json()) as RewriteBody;
  } catch {
    const env = errorJson(null, "validation", "Invalid JSON body.");
    return Response.json(env.body, { status: env.status });
  }

  const originalBullet =
    typeof body.originalBullet === "string" ? body.originalBullet.trim() : "";
  const quantifiedDetail =
    typeof body.quantifiedDetail === "string"
      ? body.quantifiedDetail.trim()
      : "";
  const roleHint = typeof body.roleHint === "string" ? body.roleHint : "";

  if (!originalBullet) {
    const env = errorJson(null, "validation", "Empty bullet text.");
    return Response.json(env.body, { status: env.status });
  }
  if (originalBullet.length > STAR_REWRITE_BUDGET.originalBulletMax) {
    const env = errorJson(
      null,
      "validation",
      `Bullet text too long (${STAR_REWRITE_BUDGET.originalBulletMax} char limit).`,
    );
    return Response.json(env.body, { status: env.status });
  }
  if (!quantifiedDetail) {
    const env = errorJson(null, "validation", "Add a metric or measurable detail.");
    return Response.json(env.body, { status: env.status });
  }
  if (quantifiedDetail.length > STAR_REWRITE_BUDGET.quantifiedDetailMax) {
    const env = errorJson(null, "validation", "Quantified detail too long.");
    return Response.json(env.body, { status: env.status });
  }

  if (!process.env.OPENAI_API_KEY) {
    const env = errorJson(null, "not_configured");
    return Response.json(env.body, { status: env.status });
  }

  const category = detectVerbCategory(roleHint);
  const system = buildStarSystemPrompt(category);

  const userMessage = [
    `Original bullet:\n${originalBullet}`,
    "",
    `Quantified detail to weave in:\n${quantifiedDetail}`,
    "",
    "Rewrite as ONE polished STAR-formatted sentence. Return only the rewritten sentence, no preamble.",
  ].join("\n");

  const messages: ModelMessage[] = [
    { role: "system", content: system },
    { role: "user", content: userMessage },
  ];

  try {
    const result = streamText({
      model: openai("gpt-4o-mini"),
      messages,
      maxOutputTokens: STAR_REWRITE_BUDGET.outputTokens,
      temperature: 0.6,
    });
    return result.toTextStreamResponse();
  } catch (err) {
    const env = errorJson(err, "upstream_failed", "Stella couldn't reach the model.");
    return Response.json(env.body, { status: env.status });
  }
}
