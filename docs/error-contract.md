# InternStellar Server Error Contract

Stable shape every server action and route handler returns to the client. The
goal is for the frontend to render a clear, accessible message without ever
seeing raw Supabase, OpenAI, or stack-trace strings.

## Codes

| Code              | HTTP | Meaning                                                       |
| ----------------- | ---- | ------------------------------------------------------------- |
| `unauthenticated` | 401  | No active session.                                            |
| `validation`      | 400  | Input failed a server-side check (length, shape, enum).       |
| `rate_limited`    | 429  | Per-resource cap reached (e.g. Stella turn limit).            |
| `not_configured`  | 503  | Feature requires env (e.g. `OPENAI_API_KEY`) and it's missing.|
| `upstream_failed` | 502  | Anthropic/OpenAI/Supabase upstream call failed.               |
| `persist_failed`  | 500  | Write to Supabase failed after the request validated.         |
| `parse_failed`    | 500  | Model output couldn't be parsed into the expected shape.      |
| `internal`        | 500  | Catch-all. Never include the raw error message.               |

## Server actions (`"use server"` functions)

Wire shape — backwards compatible with the existing `{ ok: true } | { error }`
pattern:

```ts
type ActionResult<T = void> =
  | { ok: true } & (T extends void ? unknown : { data: T })
  | { error: string; code: ErrorCode };
```

Rules:
- **Always** return — never throw across the action boundary.
- The `error` string is safe to render verbatim: it's been redacted via
  `toAppError()`. The `code` lets the UI branch on intent (e.g. show a
  "Sign in again" CTA on `unauthenticated`).
- On success, additional payload fields (`connection`, `data`, etc.) live
  alongside `ok: true`.

Example (resume save):
```ts
const result = await saveResumeAction(formData);
if ("error" in result) {
  // result.error is human-readable; result.code is one of the codes above.
}
```

## Route handlers (`app/api/**/route.ts`)

Non-streaming responses use `Response.json(...)`:
```json
{ "error": "We couldn't save your changes. Please try again.", "code": "persist_failed" }
```
with the HTTP status from `statusForCode(code)`.

## Streaming endpoints

Streaming endpoints (`/api/stella/skill-gap`, `/api/stella/star-rewrite`,
`/api/stella/chat`) use plain text/event-stream from
`streamText(...).toTextStreamResponse()`.

- **Pre-stream errors** (auth, validation, missing config, upstream connect
  failure) return the JSON envelope above with the matching status. The
  client distinguishes pre-stream errors via `response.ok === false` and
  parses the JSON body.
- **Mid-stream errors** are handled by the AI SDK and surface as the stream
  ending. If `onFinish` post-processing fails (parse / persist), the user
  has already received the streamed reply; we log server-side and don't
  attempt to surface a sentinel — the chat reply itself already succeeded.
- **Post-stream parse failure on the client** (e.g. JSON-mode skill-gap
  output couldn't be coerced) is the client's responsibility: it surfaces
  a user-facing error with `code: "parse_failed"` semantics.

## Implementation

Helpers live in `lib/errors.ts`:

- `toAppError(err, code?, publicMessage?)` — log + redact.
- `errorResult(err, code?, publicMessage?)` — for server actions.
- `errorJson(err, code?, publicMessage?)` — `{ body, status }` for route handlers.
- `statusForCode(code)` — code → HTTP status.

When adding a new endpoint or action: pick the code that best describes the
failure, choose the public message (or accept the default in
`DEFAULT_MESSAGES`), and never forward `err.message` directly.
