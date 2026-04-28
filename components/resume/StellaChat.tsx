"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";

import { resetStellaConversationAction } from "@/app/(app)/resume/stella-actions";
import LivePreview from "@/components/resume/LivePreview";
import type { ResumeData } from "@/lib/resume";
import {
  STELLA_MESSAGE_CAP,
  stripDataBlocks,
  type StellaMessage,
} from "@/lib/stella";

interface StellaChatProps {
  data: ResumeData;
  initialMessages: StellaMessage[];
  onBack: () => void;
}

interface RenderMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

function dbToRender(messages: StellaMessage[]): RenderMessage[] {
  const out: RenderMessage[] = [];
  for (const m of messages) {
    if (m.role === "user" || m.role === "assistant") {
      out.push({ id: m.id, role: m.role, content: m.content });
    }
  }
  return out;
}

export default function StellaChat({
  data,
  initialMessages,
  onBack,
}: StellaChatProps) {
  // Raw model output (including <data> blocks) lives here. Render-time
  // stripping in <ChatBubble> hides the envelope from the viewer.
  const [messages, setMessages] = useState<RenderMessage[]>(() =>
    dbToRender(initialMessages),
  );
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isResetting, startReset] = useTransition();

  const abortRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  // Internal-only auto-scroll. Crucial: NEVER call scrollIntoView here —
  // that walks up the DOM and scrolls page-level ancestors too, which is
  // what was yanking the entire chat module (and the input row with it)
  // when a new message arrived. Setting scrollTop on the chat's own
  // container keeps every other scrollable region untouched.
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages]);

  // Cancel in-flight stream on unmount so navigating away doesn't leak.
  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const handleSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const text = input.trim();
      if (!text || isStreaming) return;

      setError(null);
      setInput("");

      // Optimistically append user turn + an empty assistant placeholder.
      const userId = `tmp-user-${Date.now()}`;
      const assistantId = `tmp-asst-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        { id: userId, role: "user", content: text },
        { id: assistantId, role: "assistant", content: "" },
      ]);
      setIsStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const response = await fetch("/api/stella/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          let serverMessage = `HTTP ${response.status}`;
          try {
            const j = (await response.json()) as { error?: string };
            if (j?.error) serverMessage = j.error;
          } catch {
            /* response wasn't JSON */
          }
          throw new Error(serverMessage);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let acc = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          acc += decoder.decode(value, { stream: true });
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, content: acc } : m,
            ),
          );
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        const message =
          err instanceof Error ? err.message : "Stella couldn't reach the model.";
        setError(message);
        setMessages((prev) => prev.filter((m) => m.id !== assistantId));
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setIsStreaming(false);
      }
    },
    [input, isStreaming],
  );

  const handleReset = useCallback(() => {
    if (isStreaming || isResetting) return;
    abortRef.current?.abort();
    startReset(async () => {
      const result = await resetStellaConversationAction();
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setError(null);
      setMessages([]);
    });
  }, [isStreaming, isResetting]);

  const remaining = Math.max(0, STELLA_MESSAGE_CAP - messages.length);
  const atCap = remaining === 0;
  const lastMessage = messages[messages.length - 1];
  const showTyping =
    isStreaming &&
    lastMessage?.role === "assistant" &&
    stripDataBlocks(lastMessage.content) === "";

  return (
    <section className="scene content-panel resume-panel">
      <div className="scene-header">
        <button type="button" className="back-btn scene-back" onClick={onBack}>
          <i className="fas fa-arrow-left" /> Back
        </button>
        <h2 className="scene-title">
          <span className="galaxy-icon small">✦</span> Chat with Stella
        </h2>
        <div className="scene-header-actions">
          <button
            type="button"
            className="btn-ghost"
            onClick={handleReset}
            disabled={isStreaming || isResetting || messages.length === 0}
          >
            <i className="fas fa-arrows-rotate" /> Reset Chat
          </button>
        </div>
      </div>

      {/* ─── Strict flex shell: scroll area expands, input row never moves ─── */}
      <div
        className="
          flex h-[560px] flex-col overflow-hidden
          rounded-2xl border border-white/10
          bg-black/40 shadow-[0_0_24px_rgba(30,109,255,0.08)] backdrop-blur
        "
      >
        {/* Messages: only this scrolls. Page + input are immovable. */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto p-4 sm:p-6"
        >
          <div className="mx-auto flex max-w-3xl flex-col gap-3">
            {messages.length === 0 && !isStreaming ? <EmptyState /> : null}

            {messages.map((m) => (
              <ChatBubble key={m.id} role={m.role} content={m.content} />
            ))}

            {showTyping ? <TypingIndicator /> : null}
          </div>
        </div>

        {error ? (
          <div
            className="
              mx-4 mb-2 rounded-lg border border-red-400/30
              bg-red-500/10 px-4 py-2 text-sm text-red-200
            "
            role="alert"
          >
            <i className="fas fa-exclamation-triangle mr-2" />
            {error}
          </div>
        ) : null}

        {/* Input: pinned to bottom of the flex column. shrink-0 prevents
            the form from squeezing when the messages list overflows; the
            sticky bottom-0 belt-and-suspenders keeps it visible even if
            an ancestor's overflow rules ever change. */}
        <form
          onSubmit={handleSubmit}
          className="
            sticky bottom-0 shrink-0
            flex items-center gap-2 border-t border-brand-navy-deep
            bg-brand-bg p-4
          "
        >
          <input
            type="text"
            placeholder={
              atCap
                ? "Conversation cap reached — reset to start a new chat."
                : "Type your answer…"
            }
            autoComplete="off"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isStreaming || isResetting || atCap}
            className="
              flex-1 rounded-xl border border-white/10
              bg-white/[0.04] px-4 py-2.5 text-[15px] text-white
              placeholder:text-white/40
              focus:border-brand-sapphire focus:outline-none
              focus:ring-2 focus:ring-brand-sapphire/40
              disabled:cursor-not-allowed disabled:opacity-50
              transition
            "
          />
          <button
            type="submit"
            disabled={
              isStreaming || isResetting || atCap || input.trim().length === 0
            }
            aria-label="Send message"
            className="
              flex h-10 w-10 shrink-0 items-center justify-center rounded-xl
              bg-brand-sapphire text-white
              shadow-[0_4px_14px_rgba(30,109,255,0.4)]
              hover:bg-brand-sapphire-soft
              disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none
              transition
            "
          >
            <i className="fas fa-paper-plane" />
          </button>
        </form>
      </div>

      <div className="resume-preview">
        <div className="preview-header">
          <h3>
            <i className="fas fa-file-alt" /> Live Preview
          </h3>
          <div className="preview-actions">
            <button type="button" className="btn-small" onClick={onBack}>
              <i className="fas fa-edit" /> Edit in Form
            </button>
          </div>
        </div>
        <div className="preview-body">
          <LivePreview data={data} emptyVariant="chat" />
        </div>
      </div>
    </section>
  );
}

// ── Bubble + indicators ────────────────────────────────────────────────────

function ChatBubble({
  role,
  content,
}: {
  role: "user" | "assistant";
  content: string;
}) {
  const isUser = role === "user";
  const visible = stripDataBlocks(content);

  if (!visible) return null;

  return (
    <div className={`flex w-full ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={
          isUser
            ? `
                max-w-[85%] rounded-2xl rounded-tr-sm
                bg-brand-sapphire px-4 py-3 text-[15px] leading-relaxed
                text-white shadow-[0_2px_10px_rgba(30,109,255,0.25)]
              `
            : `
                max-w-[85%] rounded-2xl rounded-tl-sm
                bg-brand-navy-deep px-4 py-3 text-[15px] leading-relaxed
                text-slate-100 ring-1 ring-white/[0.06]
              `
        }
      >
        <p className="whitespace-pre-wrap break-words">{visible}</p>
      </div>
    </div>
  );
}

// Three pulsing dots inside an assistant-styled bubble. Stagger uses
// Tailwind's arbitrary-value syntax so the delays compile to inline
// `animation-delay` declarations — no custom CSS needed.
function TypingIndicator() {
  return (
    <div className="flex w-full justify-start" aria-live="polite" aria-label="Stella is typing">
      <div
        className="
          rounded-2xl rounded-tl-sm bg-brand-navy-deep
          px-4 py-3.5 ring-1 ring-white/[0.06]
        "
      >
        <div className="flex items-center gap-1.5">
          <span className="block h-2 w-2 rounded-full bg-brand-ice/50 animate-pulse" />
          <span className="block h-2 w-2 rounded-full bg-brand-ice/50 animate-pulse [animation-delay:200ms]" />
          <span className="block h-2 w-2 rounded-full bg-brand-ice/50 animate-pulse [animation-delay:400ms]" />
        </div>
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-4 px-6 py-12 text-center">
      <span className="text-4xl text-brand-sapphire-soft">✦</span>
      <p className="max-w-md text-base leading-relaxed text-white/70">
        Hi, I&rsquo;m Stella. Tell me a bit about yourself and I&rsquo;ll help
        you build a polished resume — your live preview will update on the
        right as we go.
      </p>
    </div>
  );
}
