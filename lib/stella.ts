// Client-safe module: types + the system prompt constant. Supabase reads/
// writes and OpenAI calls live in `lib/stella.server.ts` and the route
// handler so client components can import the types here without dragging
// in `next/headers` or the OpenAI SDK.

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
