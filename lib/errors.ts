// Shared error helpers for server actions and route handlers.
//
// Goals:
//   1. Never leak raw Supabase / model / stack-trace strings to the client.
//   2. Give the client a stable shape it can render: { code, message }.
//   3. Keep the wire format the client already consumes: action results stay
//      `{ ok: true } | { error: string }`; route handlers stay
//      `{ error: string }` (with an optional `code`).
//
// Pair with `docs/error-contract.md` for the full contract.

export type ErrorCode =
  | "unauthenticated"
  | "validation"
  | "rate_limited"
  | "not_configured"
  | "upstream_failed"
  | "persist_failed"
  | "parse_failed"
  | "internal";

export interface AppError {
  code: ErrorCode;
  message: string;
  /** Optional internal detail — never serialized to the client. */
  internalCause?: unknown;
}

const FALLBACK_MESSAGE = "Something went wrong. Please try again.";

/** User-facing default messages, keyed by code. */
const DEFAULT_MESSAGES: Record<ErrorCode, string> = {
  unauthenticated: "You're not signed in.",
  validation: "Some of the input wasn't accepted.",
  rate_limited: "Too many requests — slow down a moment.",
  not_configured: "This feature isn't configured on the server yet.",
  upstream_failed: "An upstream service didn't respond. Please try again.",
  persist_failed: "We couldn't save your changes. Please try again.",
  parse_failed: "We couldn't make sense of the response.",
  internal: FALLBACK_MESSAGE,
};

/**
 * Map an arbitrary thrown value to a redacted AppError. Supabase and
 * @ai-sdk errors carry messages like "duplicate key value violates unique
 * constraint \"…\"" — useful for logs, harmful for end users.
 */
export function toAppError(
  err: unknown,
  fallbackCode: ErrorCode = "internal",
  publicMessage?: string,
): AppError {
  // Logged so engineering still has full diagnostics.
  if (err) console.error("[toAppError]", err);

  return {
    code: fallbackCode,
    message: publicMessage ?? DEFAULT_MESSAGES[fallbackCode],
    internalCause: err,
  };
}

/** Quick helper for action returns: `return errorResult(err, "persist_failed")`. */
export function errorResult(
  err: unknown,
  code: ErrorCode = "internal",
  publicMessage?: string,
): { error: string; code: ErrorCode } {
  const app = toAppError(err, code, publicMessage);
  return { error: app.message, code: app.code };
}

/** HTTP status mapping for route handlers. */
export function statusForCode(code: ErrorCode): number {
  switch (code) {
    case "unauthenticated":
      return 401;
    case "validation":
      return 400;
    case "rate_limited":
      return 429;
    case "not_configured":
      return 503;
    case "upstream_failed":
      return 502;
    case "persist_failed":
    case "parse_failed":
    case "internal":
    default:
      return 500;
  }
}

/** Build a NextResponse-compatible JSON body for route handlers. */
export function errorJson(
  err: unknown,
  code: ErrorCode = "internal",
  publicMessage?: string,
): { body: { error: string; code: ErrorCode }; status: number } {
  const app = toAppError(err, code, publicMessage);
  return {
    body: { error: app.message, code: app.code },
    status: statusForCode(app.code),
  };
}
