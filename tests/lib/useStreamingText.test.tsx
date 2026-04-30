import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";

import { useStreamingText } from "@/hooks/useStreamingText";

// Helper: build a Response whose body streams the given chunks.
function streamingResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { "Content-Type": "text/plain" },
  });
}

describe("useStreamingText — body shape branching", () => {
  let originalFetch: typeof globalThis.fetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("stringifies JSON-shaped bodies and sets application/json", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(streamingResponse(["hello ", "world"]));
    globalThis.fetch = fetchMock as unknown as typeof globalThis.fetch;

    const { result } = renderHook(() => useStreamingText());
    let final = "";
    await act(async () => {
      await result.current.start({
        url: "/api/stella/chat",
        body: { text: "hi there" },
        onToken: () => {},
        onDone: (text) => {
          final = text;
        },
      });
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0]!;
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
    expect(init.body).toBe(JSON.stringify({ text: "hi there" }));
    expect(final).toBe("hello world");
  });

  it("forwards FormData bodies untouched and OMITS Content-Type", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        streamingResponse([
          "Extracting…\n",
          '<data>{"fullName":"Jane"}</data>',
        ]),
      );
    globalThis.fetch = fetchMock as unknown as typeof globalThis.fetch;

    const formData = new FormData();
    formData.set("file", new File(["pdf bytes"], "resume.pdf"));

    const { result } = renderHook(() => useStreamingText());
    await act(async () => {
      await result.current.start({
        url: "/api/stella/upload-resume",
        body: formData,
        onToken: () => {},
      });
    });

    const [, init] = fetchMock.mock.calls[0]!;
    // Critical: do NOT set application/json on multipart payloads — the
    // browser must inject the boundary in Content-Type itself.
    expect(init.headers).toBeUndefined();
    expect(init.body).toBe(formData);
  });

  it("surfaces server JSON errors via onError on non-OK responses", async () => {
    const errorBody = JSON.stringify({
      error: "File is too large (5 MB limit).",
      code: "validation",
    });
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(errorBody, {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }),
    ) as unknown as typeof globalThis.fetch;

    const { result } = renderHook(() => useStreamingText());
    let captured: string | null = null;
    await act(async () => {
      await result.current.start({
        url: "/api/stella/upload-resume",
        body: new FormData(),
        onToken: () => {},
        onError: (msg) => {
          captured = msg;
        },
      });
    });

    expect(captured).toBe("File is too large (5 MB limit).");
  });
});
