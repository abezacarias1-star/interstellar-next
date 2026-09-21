import { openai } from "@ai-sdk/openai";
import { streamText, type ModelMessage } from "ai";
import { revalidatePath } from "next/cache";

import { errorJson } from "@/lib/errors";
import {
  appendMessage,
  countMessages,
  getMessages,
  getOrCreateConversation,
  mergeStellaResumeData,
} from "@/lib/stella.server";
import {
  parseDataBlock,
  STELLA_MESSAGE_CAP,
  STELLA_SYSTEM_PROMPT,
} from "@/lib/stella";
import { getSupabaseServerClient } from "@/lib/supabase/server";

// Streaming chat endpoint for Stella Resume Chat.
//
// Wire format: plain text/event-stream from `streamText.toTextStreamResponse()`.
// The client reads `response.body.getReader()` and decodes chunks as they
// arrive. No SDK on the client side.
//
// Request body (all that's needed): `{ text: string }`. The conversation
// belongs to the authenticated user (one per user — UNIQUE constraint),
// so we don't trust a client-supplied conversationId; we look it up from
// the session.
//
// The <data>{...}</data> block is applied twice, with the same parser and
// merge rules from `lib/stella.ts`: here in `onFinish` (into public.resumes),
// and by StellaChat, which merges it into ResumeClient's state the moment the
// block has streamed in. Nothing in `onFinish` reaches the client, so without
// the client-side copy the form's next save would overwrite what was merged.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ChatRequestBody {
  text?: unknown;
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

  let body: ChatRequestBody;
  try {
    body = (await request.json()) as ChatRequestBody;
  } catch {
    const env = errorJson(null, "validation", "Invalid JSON body.");
    return Response.json(env.body, { status: env.status });
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) {
    const env = errorJson(null, "validation", "Empty message.");
    return Response.json(env.body, { status: env.status });
  }
  if (text.length > 4000) {
    // OpenAI tokens cost; refuse runaway inputs early.
    const env = errorJson(null, "validation", "Message too long (4000 char limit).");
    return Response.json(env.body, { status: env.status });
  }

  if (!process.env.OPENAI_API_KEY) {
    const env = errorJson(null, "not_configured");
    return Response.json(env.body, { status: env.status });
  }

  let conversation;
  let existingCount: number;
  try {
    conversation = await getOrCreateConversation(user.id);
    // Cap enforcement — both roles count toward the limit.
    existingCount = await countMessages(conversation.id, user.id);
  } catch (err) {
    const env = errorJson(err, "persist_failed");
    return Response.json(env.body, { status: env.status });
  }

  if (existingCount >= STELLA_MESSAGE_CAP) {
    const env = errorJson(
      null,
      "rate_limited",
      "This Stella conversation has reached its turn limit. Click Reset Chat to start a new one.",
    );
    return Response.json(env.body, { status: env.status });
  }

  // Persist the user turn before building the model context so a refresh
  // mid-stream still shows what the user said.
  let history;
  try {
    await appendMessage(conversation.id, user.id, "user", text);
    history = await getMessages(conversation.id, user.id);
  } catch (err) {
    const env = errorJson(err, "persist_failed");
    return Response.json(env.body, { status: env.status });
  }

  const messages: ModelMessage[] = [
    { role: "system", content: STELLA_SYSTEM_PROMPT },
    ...history.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
  ];

  try {
    const result = streamText({
      model: openai("gpt-4o-mini"),
      messages,
      // Token budget — keeps replies short per the system prompt.
      // Stella aims for 2-3 sentences plus a small <data> JSON block.
      maxOutputTokens: 600,
      // Stop generating when the client goes away (e.g. it leaves the chat
      // scene mid-reply, which aborts the fetch). An abort before generation
      // finishes skips `onFinish`. It can't cover a disconnect in the brief
      // window after the model finishes but before the client receives the
      // closing </data>: the server still merges then, and the client never
      // applies that block to its own state.
      abortSignal: request.signal,
      onFinish: async ({ text: assistantText }) => {
        // Persist the assistant turn verbatim (including any <data>{...}</data>
        // block) so we have full audit trail. Rendering strips the block.
        // A failure here must not skip the merge below: the client has
        // already applied this reply's <data> block to its state.
        try {
          await appendMessage(
            conversation.id,
            user.id,
            "assistant",
            assistantText,
          );
        } catch (appendErr) {
          console.error("Stella assistant message save failed:", appendErr);
        }

        // If Stella collected structured data, merge it into the resume.
        const partial = parseDataBlock(assistantText);
        if (partial && Object.keys(partial).length > 0) {
          try {
            const { touched } = await mergeStellaResumeData(user.id, partial);
            if (touched) {
              // Mounted clients already applied the block themselves (see
              // the header comment); this only keeps the next /resume load
              // from serving a stale RSC payload.
              revalidatePath("/resume");
            }
          } catch (mergeErr) {
            // Don't fail the stream just because the merge failed — the
            // chat itself succeeded. Log for follow-up.
            console.error("Stella resume merge failed:", mergeErr);
          }
        }
      },
    });

    return result.toTextStreamResponse();
  } catch (err) {
    const env = errorJson(err, "upstream_failed", "Stella couldn't reach the model.");
    return Response.json(env.body, { status: env.status });
  }
}
