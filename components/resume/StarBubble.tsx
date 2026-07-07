"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useStreamingText } from "@/hooks/useStreamingText";
import {
  CATEGORY_QUANTIFY_HINT,
  detectVerbCategory,
  STAR_REWRITE_BUDGET,
} from "@/lib/stella-star";
import { Check, RefreshCw, Sparkles, TriangleAlert, Wand2 } from "lucide-react";
import Icon from "@/components/ui/Icon";

interface StarBubbleProps {
  originalBullet: string;
  /** Free text used for verb-category detection. Concat of title+company
   *  for experience entries, or project name. */
  roleHint: string;
  /** Called when the user picks "Use this" — receives the rewritten text. */
  onAccept: (rewritten: string) => void;
  /** Called on Cancel / Discard / outside click / Esc. */
  onClose: () => void;
}

type BubbleState = "idle" | "streaming" | "review" | "error";

export default function StarBubble({
  originalBullet,
  roleHint,
  onAccept,
  onClose,
}: StarBubbleProps) {
  const [detail, setDetail] = useState("");
  const [state, setState] = useState<BubbleState>("idle");
  const [streamedText, setStreamedText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { start, abort } = useStreamingText();

  const category = detectVerbCategory(roleHint);
  const hint = CATEGORY_QUANTIFY_HINT[category];

  // Focus the input the moment the bubble opens.
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Click outside to dismiss — but never mid-stream (let the request
  // complete or hit Try Again). Esc dismisses unconditionally and aborts
  // any in-flight stream.
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (state === "streaming") return;
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        onClose();
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      abort();
      onClose();
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [state, abort, onClose]);

  const runRewrite = useCallback(async () => {
    const trimmed = detail.trim();
    if (!trimmed) return;
    setState("streaming");
    setStreamedText("");
    setError(null);
    await start({
      url: "/api/stella/star-rewrite",
      body: {
        originalBullet,
        quantifiedDetail: trimmed,
        roleHint,
      },
      onToken: (acc) => setStreamedText(acc),
      onDone: () => setState("review"),
      onError: (msg) => {
        setError(msg);
        setState("error");
      },
    });
  }, [detail, originalBullet, roleHint, start]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    runRewrite();
  };

  const handleAccept = () => {
    onAccept(streamedText.trim());
    onClose();
  };

  return (
    <div
      ref={containerRef}
      className="
        star-bubble-enter mt-3 rounded-xl border border-white/10
        bg-brand-navy-deep/95 p-4 ring-1 ring-white/[0.06] backdrop-blur
      "
      role="dialog"
      aria-modal="true"
      aria-label="Stella STAR rewrite"
    >
      {state === "idle" || state === "error" ? (
        <form onSubmit={handleSubmit}>
          <div className="flex items-center gap-2">
            <span className="text-brand-sapphire-soft" aria-hidden="true">
              <Icon icon={Sparkles} />
            </span>
            <p className="text-sm font-medium text-white/90">
              Quantify your impact
            </p>
          </div>
          <p className="mt-1 mb-3 text-xs leading-relaxed text-white/60">
            {hint}
          </p>
          <input
            ref={inputRef}
            type="text"
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            placeholder="e.g. 40% increase in engagement"
            maxLength={STAR_REWRITE_BUDGET.quantifiedDetailMax}
            className="
              w-full rounded-lg border border-white/10 bg-white/[0.04]
              px-3 py-2 text-sm text-white placeholder:text-white/40
              focus:border-brand-sapphire focus:outline-none
              focus:ring-2 focus:ring-brand-sapphire/40
              transition
            "
          />
          {error ? (
            <p className="mt-2 text-xs text-red-300" role="alert">
              <Icon icon={TriangleAlert} className="mr-1" />
              {error}
            </p>
          ) : null}
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="
                rounded-lg px-3 py-1.5 text-xs font-medium
                text-white/70 hover:text-white transition
              "
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={detail.trim().length === 0}
              className="
                flex items-center gap-1.5 rounded-lg bg-brand-sapphire
                px-3 py-1.5 text-xs font-medium text-white
                shadow-[0_2px_8px_rgba(30,109,255,0.3)]
                hover:bg-brand-sapphire-soft
                disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none
                transition
              "
            >
              <Icon icon={Wand2} /> Rewrite with Stella
            </button>
          </div>
        </form>
      ) : state === "streaming" ? (
        <div>
          <div className="mb-3 flex items-center gap-2">
            <span className="text-brand-sapphire-soft" aria-hidden="true">
              <Icon icon={Sparkles} />
            </span>
            <p className="text-sm font-medium text-white/90">Rewriting…</p>
          </div>
          {streamedText ? (
            <p
              className="
                whitespace-pre-wrap rounded-lg bg-white/[0.04] p-3
                text-sm leading-relaxed text-slate-100
              "
            >
              {streamedText}
            </p>
          ) : (
            <TypingDots />
          )}
        </div>
      ) : (
        // review
        <div>
          <div className="mb-3 flex items-center gap-2">
            <span className="text-brand-sapphire-soft" aria-hidden="true">
              <Icon icon={Sparkles} />
            </span>
            <p className="text-sm font-medium text-white/90">
              Stella&rsquo;s rewrite
            </p>
          </div>
          <p
            className="
              whitespace-pre-wrap rounded-lg bg-white/[0.04] p-3
              text-sm leading-relaxed text-slate-100
            "
          >
            {streamedText.trim()}
          </p>
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="
                rounded-lg px-3 py-1.5 text-xs font-medium
                text-white/70 hover:text-white transition
              "
            >
              Discard
            </button>
            <button
              type="button"
              onClick={runRewrite}
              className="
                rounded-lg border border-white/10 bg-white/[0.04]
                px-3 py-1.5 text-xs font-medium text-white/85
                hover:bg-white/[0.08] transition
              "
            >
              <Icon icon={RefreshCw} className="mr-1" /> Try again
            </button>
            <button
              type="button"
              onClick={handleAccept}
              className="
                flex items-center gap-1.5 rounded-lg bg-brand-sapphire
                px-3 py-1.5 text-xs font-medium text-white
                shadow-[0_2px_8px_rgba(30,109,255,0.3)]
                hover:bg-brand-sapphire-soft transition
              "
            >
              <Icon icon={Check} /> Use this
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function TypingDots() {
  return (
    <div className="flex items-center gap-1.5" aria-label="Stella is rewriting">
      <span className="block h-2 w-2 rounded-full bg-brand-ice/50 animate-pulse" />
      <span className="block h-2 w-2 rounded-full bg-brand-ice/50 animate-pulse [animation-delay:200ms]" />
      <span className="block h-2 w-2 rounded-full bg-brand-ice/50 animate-pulse [animation-delay:400ms]" />
    </div>
  );
}
