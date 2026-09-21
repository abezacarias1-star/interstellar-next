import { openai } from "@ai-sdk/openai";
import { streamText } from "ai";

import { errorJson } from "@/lib/errors";
import { extractPdfText } from "@/lib/pdf.server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  RESUME_EXTRACTION_PROMPT,
  buildExtractionUserMessage,
} from "@/lib/upload-resume.server";
import { UPLOAD_DAILY_CAP, consumeDailyQuota } from "@/lib/usage-quota.server";

// Streaming PDF / .txt resume extraction endpoint.
//
// Wire format: multipart/form-data IN, plain text/event-stream OUT (same
// streaming protocol as `/api/stella/chat`). The client uses
// `useStreamingText` to read the response body and surface the model's
// status preamble + <data>{...}</data> JSON block.
//
// Rate limit: UPLOAD_DAILY_CAP uploads / UTC day / user, shared with
// upload-transcript. The counter lives in `public.usage_quotas` (migration
// 0017), which users can't write, and resets on a new UTC day with no cron.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Hard cap on accepted upload size. unpdf can handle larger but the OpenAI
 *  prompt is the real bottleneck — we truncate post-extract anyway. */
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const ACCEPTED_TYPES = new Set([
  "application/pdf",
  "text/plain",
]);

export async function POST(request: Request): Promise<Response> {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    const env = errorJson(null, "unauthenticated");
    return Response.json(env.body, { status: env.status });
  }

  if (!process.env.OPENAI_API_KEY) {
    const env = errorJson(null, "not_configured");
    return Response.json(env.body, { status: env.status });
  }

  // ── Parse multipart body ────────────────────────────────────────────────
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    const env = errorJson(null, "validation", "Invalid upload payload.");
    return Response.json(env.body, { status: env.status });
  }

  const fileEntry = formData.get("file");
  if (!(fileEntry instanceof File)) {
    const env = errorJson(null, "validation", "No file attached.");
    return Response.json(env.body, { status: env.status });
  }

  if (fileEntry.size === 0) {
    const env = errorJson(null, "validation", "The file is empty.");
    return Response.json(env.body, { status: env.status });
  }
  if (fileEntry.size > MAX_FILE_BYTES) {
    const env = errorJson(
      null,
      "validation",
      "File is too large (5 MB limit).",
    );
    return Response.json(env.body, { status: env.status });
  }
  if (!ACCEPTED_TYPES.has(fileEntry.type)) {
    const env = errorJson(
      null,
      "validation",
      "Unsupported file type. Upload a PDF or .txt resume.",
    );
    return Response.json(env.body, { status: env.status });
  }

  // ── Rate limit check ────────────────────────────────────────────────────
  // The slot is spent before kicking off the stream, so failed/aborted
  // uploads still count, which is the conservative choice for MVP
  // (use-it-or-lose-it). Check and increment are one atomic DB call.
  let allowed: boolean;
  try {
    allowed = await consumeDailyQuota("document_upload", UPLOAD_DAILY_CAP);
  } catch (err) {
    const env = errorJson(err, "persist_failed");
    return Response.json(env.body, { status: env.status });
  }
  if (!allowed) {
    const env = errorJson(
      null,
      "rate_limited",
      `You've reached today's upload limit (${UPLOAD_DAILY_CAP}). Try again tomorrow.`,
    );
    return Response.json(env.body, { status: env.status });
  }

  // ── Extract text ────────────────────────────────────────────────────────
  let resumeText: string;
  try {
    const buffer = await fileEntry.arrayBuffer();
    if (fileEntry.type === "text/plain") {
      resumeText = new TextDecoder("utf-8").decode(buffer).trim();
    } else {
      const result = await extractPdfText(buffer);
      resumeText = result.text;
    }
  } catch (err) {
    const env = errorJson(
      err,
      "validation",
      "We couldn't read this file. Make sure it's a text-based PDF (not a scan).",
    );
    return Response.json(env.body, { status: env.status });
  }

  if (!resumeText || resumeText.length < 30) {
    // Either an empty .txt or a scan-only PDF (no text layer).
    const env = errorJson(
      null,
      "validation",
      "We couldn't read any text from this file. If it's a scanned PDF, try a text-based version.",
    );
    return Response.json(env.body, { status: env.status });
  }

  // ── Stream the extraction ───────────────────────────────────────────────
  try {
    const result = streamText({
      model: openai("gpt-4o-mini"),
      system: RESUME_EXTRACTION_PROMPT,
      prompt: buildExtractionUserMessage(resumeText),
      // 1200 covers a status sentence + ~6KB of <data> JSON, which is
      // plenty for a typical 1-2 page resume.
      maxOutputTokens: 1200,
      // Lower temperature — extraction should be deterministic, not creative.
      temperature: 0.1,
    });

    return result.toTextStreamResponse();
  } catch (err) {
    const env = errorJson(
      err,
      "upstream_failed",
      "Stella couldn't reach the model.",
    );
    return Response.json(env.body, { status: env.status });
  }
}
