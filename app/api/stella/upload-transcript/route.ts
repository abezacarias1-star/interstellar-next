import { openai } from "@ai-sdk/openai";
import { generateText } from "ai";

import { errorJson } from "@/lib/errors";
import { extractPdfText } from "@/lib/pdf.server";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  TRANSCRIPT_EXTRACTION_PROMPT,
  buildTranscriptUserMessage,
  parseTranscriptGpa,
} from "@/lib/upload-transcript.server";
import { UPLOAD_DAILY_CAP, consumeDailyQuota } from "@/lib/usage-quota.server";

// Transcript → cumulative-GPA extraction endpoint.
//
// Wire format: multipart/form-data IN → JSON { ok, gpa } OUT. Unlike the
// resume uploader this returns a single scalar, so it's a plain JSON response
// (no stream) — simpler for the client to consume.
//
// Privacy: the uploaded transcript is parsed for text and DISCARDED — never
// written to Storage. Transcripts are FERPA-protected education records, so we
// keep the parse-and-discard posture of the resume uploader.
//
// No auto-persist: the extracted GPA is returned for the user to confirm on
// the client (same "review before save" rule as the resume flow).
//
// Rate limit: shares the "document_upload" quota in public.usage_quotas
// (migration 0017) with the resume uploader: one document-upload budget per
// user per UTC day, which users can't reset.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const ACCEPTED_TYPES = new Set(["application/pdf", "text/plain"]);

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
    const env = errorJson(null, "validation", "File is too large (5 MB limit).");
    return Response.json(env.body, { status: env.status });
  }
  if (!ACCEPTED_TYPES.has(fileEntry.type)) {
    const env = errorJson(
      null,
      "validation",
      "Unsupported file type. Upload a PDF or .txt transcript.",
    );
    return Response.json(env.body, { status: env.status });
  }

  // ── Rate limit check (shared document-upload budget) ──────────────────────
  // The slot is spent before the model call, so failed/aborted parses still
  // count, the conservative use-it-or-lose-it choice mirrored from the resume
  // route. Check and increment are one atomic DB call.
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

  // ── Extract text ──────────────────────────────────────────────────────────
  let transcriptText: string;
  try {
    const buffer = await fileEntry.arrayBuffer();
    if (fileEntry.type === "text/plain") {
      transcriptText = new TextDecoder("utf-8").decode(buffer).trim();
    } else {
      const result = await extractPdfText(buffer);
      transcriptText = result.text;
    }
  } catch (err) {
    const env = errorJson(
      err,
      "validation",
      "We couldn't read this file. Make sure it's a text-based PDF (not a scan).",
    );
    return Response.json(env.body, { status: env.status });
  }

  if (!transcriptText || transcriptText.length < 30) {
    const env = errorJson(
      null,
      "validation",
      "We couldn't read any text from this file. If it's a scanned transcript, try a text-based PDF.",
    );
    return Response.json(env.body, { status: env.status });
  }

  // ── Extract the GPA via the model (deterministic, single value) ───────────
  let gpa: string | null;
  try {
    const { text } = await generateText({
      model: openai("gpt-4o-mini"),
      system: TRANSCRIPT_EXTRACTION_PROMPT,
      prompt: buildTranscriptUserMessage(transcriptText),
      maxOutputTokens: 200,
      temperature: 0,
    });
    gpa = parseTranscriptGpa(text);
  } catch (err) {
    const env = errorJson(
      err,
      "upstream_failed",
      "Stella couldn't reach the model.",
    );
    return Response.json(env.body, { status: env.status });
  }

  if (!gpa) {
    const env = errorJson(
      null,
      "parse_failed",
      "We couldn't find a cumulative GPA on this transcript. You can still enter it manually.",
    );
    return Response.json(env.body, { status: env.status });
  }

  return Response.json({ ok: true, gpa });
}
