import { openai } from "@ai-sdk/openai";
import { streamText } from "ai";

import { errorJson } from "@/lib/errors";
import { extractPdfText } from "@/lib/pdf.server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  RESUME_EXTRACTION_PROMPT,
  buildExtractionUserMessage,
} from "@/lib/upload-resume.server";

// Streaming PDF / .txt resume extraction endpoint.
//
// Wire format: multipart/form-data IN, plain text/event-stream OUT (same
// streaming protocol as `/api/stella/chat`). The client uses
// `useStreamingText` to read the response body and surface the model's
// status preamble + <data>{...}</data> JSON block.
//
// Rate limit: 5 successful uploads / UTC day / user. Counter lives on
// `public.profiles` (added in migration 0005). Rolling-window resets are
// inferred from `last_upload_at`'s UTC date — no cron needed.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Hard cap on accepted upload size. unpdf can handle larger but the OpenAI
 *  prompt is the real bottleneck — we truncate post-extract anyway. */
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const ACCEPTED_TYPES = new Set([
  "application/pdf",
  "text/plain",
]);
const UPLOAD_DAILY_CAP = 5;

interface ProfileRateRow {
  last_upload_at: string | null;
  uploads_today_count: number | null;
}

function isSameUtcDate(a: Date, b: Date): boolean {
  return (
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate()
  );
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
  // Counter resets when last_upload_at falls on a different UTC day.
  // We compute the next counter value here and persist it before kicking
  // off the stream — failed/aborted uploads still count, which is the
  // conservative choice for MVP (use-it-or-lose-it).
  const now = new Date();
  let nextCount = 1;
  try {
    const { data: rateRow, error: rateErr } = await supabase
      .from("profiles")
      .select("last_upload_at, uploads_today_count")
      .eq("id", user.id)
      .maybeSingle<ProfileRateRow>();
    if (rateErr) throw rateErr;

    const last = rateRow?.last_upload_at
      ? new Date(rateRow.last_upload_at)
      : null;
    const sameDay = last !== null && isSameUtcDate(last, now);
    const currentCount = sameDay ? rateRow?.uploads_today_count ?? 0 : 0;

    if (currentCount >= UPLOAD_DAILY_CAP) {
      const env = errorJson(
        null,
        "rate_limited",
        `You've reached today's upload limit (${UPLOAD_DAILY_CAP}). Try again tomorrow.`,
      );
      return Response.json(env.body, { status: env.status });
    }
    nextCount = currentCount + 1;

    const { error: updateErr } = await supabase
      .from("profiles")
      .update({
        last_upload_at: now.toISOString(),
        uploads_today_count: nextCount,
      } as never)
      .eq("id", user.id);
    if (updateErr) throw updateErr;
  } catch (err) {
    const env = errorJson(err, "persist_failed");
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
