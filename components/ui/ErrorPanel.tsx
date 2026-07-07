"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";

import Button from "@/components/ui/Button";
import { RotateCw, TriangleAlert } from "lucide-react";
import Icon from "@/components/ui/Icon";

interface ErrorPanelProps {
  /** Short headline shown above the description (e.g. "Lost Signal"). */
  title: string;
  /** Sentence-level description of what went wrong. */
  description: ReactNode;
  /** The Error instance handed to a Next.js error boundary. */
  error: Error & { digest?: string };
  /** The boundary's `reset` callback — re-attempts the segment render. */
  reset: () => void;
  /** Tag prefix used in console logs so we can grep for the failing route. */
  logTag: string;
  /** Optional secondary navigation target (defaults to home). */
  homeHref?: string;
  homeLabel?: string;
}

/**
 * Shared "something went wrong" card used by every route-level error.tsx.
 * Logs the error to the console with a route tag, displays a friendly
 * headline + description, surfaces the digest for support, and offers
 * a primary Try Again (reset) and a ghost Back to Home action.
 */
export default function ErrorPanel({
  title,
  description,
  error,
  reset,
  logTag,
  homeHref = "/",
  homeLabel = "Back to Home",
}: ErrorPanelProps) {
  useEffect(() => {
    console.error(`[${logTag}]`, error);
  }, [error, logTag]);

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="
        mx-auto w-full max-w-md
        rounded-2xl border border-white/10
        bg-[rgba(8,13,32,0.7)] p-8 text-center
        shadow-[0_0_24px_rgba(30,109,255,0.08)] backdrop-blur
      "
    >
      <div
        aria-hidden="true"
        className="
          mx-auto mb-5 inline-flex h-14 w-14 items-center justify-center
          rounded-full bg-red-500/10 ring-1 ring-red-400/30
        "
      >
        <Icon icon={TriangleAlert} className="text-xl text-red-300" />
      </div>

      <h2 className="mb-2 text-xl font-semibold text-white">{title}</h2>

      <p className="mb-5 text-sm leading-relaxed text-white/70">
        {description}
      </p>

      {error.digest ? (
        <p className="mb-5 font-mono text-[11px] tracking-wider text-white/40">
          ref: {error.digest}
        </p>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Button
          variant="primary"
          size="md"
          onClick={reset}
          leftIcon={<Icon icon={RotateCw} />}
        >
          Try Again
        </Button>
        {/* Home action stays a real <a>/<Link> for correct semantics —
            wrapping a <button> inside a Link is invalid nesting. The class
            list mirrors Button's `ghost` + `md` variants. */}
        <Link
          href={homeHref}
          className="
            inline-flex h-11 items-center justify-center gap-2
            rounded-[10px] border border-transparent bg-transparent
            px-4 text-base font-semibold tracking-tight text-[#9bd5ff]
            transition-[transform,box-shadow,opacity,background-color,border-color]
            duration-200 ease-out
            hover:bg-[rgba(0,207,255,0.08)] hover:text-white
            focus-visible:outline-none focus-visible:ring-2
            focus-visible:ring-[#00cfff] focus-visible:ring-offset-2
            focus-visible:ring-offset-[#010d17]
          "
        >
          {homeLabel}
        </Link>
      </div>
    </div>
  );
}
