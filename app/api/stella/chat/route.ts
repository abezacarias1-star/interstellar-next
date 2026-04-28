import { openai } from "@ai-sdk/openai";
import { streamText, type ModelMessage } from "ai";
import { revalidatePath } from "next/cache";

import {
  appendMessage,
  countMessages,
  getMessages,
  getOrCreateConversation,
  mergeStellaResumeData,
  parseDataBlock,
} from "@/lib/stella.server";
import { STELLA_MESSAGE_CAP, STELLA_SYSTEM_PROMPT } from "@/lib/stella";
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
    return Response.json({ error: "Not signed in." }, { status: 401 });
  }

  let body: ChatRequestBody;
  try {
    body = (await request.json()) as ChatRequestBody;
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) {
    return Response.json({ error: "Empty message." }, { status: 400 });
  }
  if (text.length > 4000) {
    // OpenAI tokens cost; refuse runaway inputs early.
    return Response.json(
      { error: "Message too long (4000 char limit)." },
      { status: 400 },
    );
  }

  const conversation = await getOrCreateConversation(user.id);

  // Cap enforcement — both roles count toward the limit.
  const existingCount = await countMessages(conversation.id, user.id);
  if (existingCount >= STELLA_MESSAGE_CAP) {
    return Response.json(
      {
        error:
          "This Stella conversation has reached its turn limit. Click Reset Chat to start a new one.",
      },
      { status: 429 },
    );
  }

  // Persist the user turn before building the model context so a refresh
  // mid-stream still shows what the user said.
  await appendMessage(conversation.id, user.id, "user", text);

  const history = await getMessages(conversation.id, user.id);

  const messages: ModelMessage[] = [
    { role: "system", content: STELLA_SYSTEM_PROMPT },
    ...history.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
  ];

  if (!process.env.OPENAI_API_KEY) {
    return Response.json(
      {
        error:
          "Stella isn't configured on the server. OPENAI_API_KEY is missing.",
      },
      { status: 503 },
    );
  }

  try {
    const result = streamText({
      model: openai("gpt-4o-mini"),
      messages,
      // Token budget — keeps replies short per the system prompt.
      // Stella aims for 2-3 sentences plus a small <data> JSON block.
      maxOutputTokens: 600,
      onFinish: async ({ text: assistantText }) => {
        // Persist the assistant turn verbatim (including any <data>{...}</data>
        // block) so we have full audit trail. Rendering strips the block.
        await appendMessage(
          conversation.id,
          user.id,
          "assistant",
          assistantText,
        );

        // If Stella collected structured data, merge it into the resume.
        const partial = parseDataBlock(assistantText);
        if (partial && Object.keys(partial).length > 0) {
          try {
            const { touched } = await mergeStellaResumeData(user.id, partial);
            if (touched) {
              // Live-preview magic: invalidate /resume so the form scene's
              // RSC re-fetches and the user sees the field populate.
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
    console.error("Stella streamText failed:", err);
    return Response.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Stella couldn't reach the model.",
      },
      { status: 502 },
    );
  }
}
