"use client";

import { useCallback, useEffect, useRef } from "react";

// Shared streaming-text consumer for `/api/stella/*` routes that return a
// plain-text Response from `streamText().toTextStreamResponse()`.
//
// Callback-driven by design — both StellaChat (which mutates a messages
// array) and StarBubble (which fills a single string) need different state
// shapes, so the hook stays state-agnostic and lets each consumer manage
// its own.
//
// Body shape: pass any JSON-serializable value (objects, primitives) and
// the hook stringifies + sets `Content-Type: application/json`. Pass a
// `FormData` instance for multipart uploads (e.g. /api/stella/upload-resume)
// and the hook forwards it untouched, letting the browser set the
// `multipart/form-data; boundary=...` header automatically.

export interface StreamingTextStartArgs {
  url: string;
  /** JSON-serializable body, OR a FormData instance for multipart uploads. */
  body: unknown;
  /** Fired with the cumulative decoded text on every chunk. */
  onToken: (cumulativeText: string) => void;
  /** Fired once when the stream completes successfully. */
  onDone?: (finalText: string) => void;
  /** Fired once on error. Aborted streams do NOT trigger this. */
  onError?: (errorMessage: string) => void;
}

export interface UseStreamingTextResult {
  start: (args: StreamingTextStartArgs) => Promise<void>;
  abort: () => void;
}

export function useStreamingText(): UseStreamingTextResult {
  const abortRef = useRef<AbortController | null>(null);

  // Cancel any in-flight stream when the consumer unmounts so navigations
  // (or component remounts) don't leak fetches.
  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const start = useCallback(async (args: StreamingTextStartArgs) => {
    // Replace any in-flight stream — calling start() twice means the second
    // call wins. Useful for "Try again" buttons.
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      // Multipart uploads (FormData) need the browser to set the
      // Content-Type header itself so the multipart boundary is included.
      // Setting `Content-Type: application/json` on a FormData payload would
      // produce an unparseable request on the server.
      const isMultipart =
        typeof FormData !== "undefined" && args.body instanceof FormData;

      const response = await fetch(args.url, {
        method: "POST",
        headers: isMultipart ? undefined : { "Content-Type": "application/json" },
        body: isMultipart
          ? (args.body as FormData)
          : JSON.stringify(args.body),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        // Try to lift the JSON `{ error }` payload our handlers return on
        // 4xx/5xx; fall back to the raw status if the body wasn't JSON.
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
        args.onToken(acc);
      }

      args.onDone?.(acc);
    } catch (err) {
      if (controller.signal.aborted) return;
      const message = err instanceof Error ? err.message : "Stream failed.";
      args.onError?.(message);
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  }, []);

  const abort = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  return { start, abort };
}
