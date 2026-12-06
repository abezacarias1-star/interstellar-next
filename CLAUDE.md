# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

InternStellar: Next.js 15 (App Router) + React 19 + Supabase (`@supabase/ssr`) + Vercel AI SDK v6 (`ai`, `@ai-sdk/openai`) + Tailwind v4. Two sides: students (`/profile`, `/resume`, `/orbitunity`, `/explore`, `/resources`) and employers (`/employer/*`).

## Commands

```bash
npm run dev                  # needs NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY; Stella routes also need OPENAI_API_KEY
npm run build                # type-checks the whole repo (tests + supabase/seed included) AND runs ESLint; either failing breaks the build
npm run lint                 # eslint over the whole repo (flat config)
npm test                     # vitest run, jsdom; only tests/**/*.test.{ts,tsx} are collected
npx vitest run tests/lib/company.test.ts                     # one file
npx vitest run tests/lib/company.test.ts -t "prepends https"  # one test by name (matches describe + it titles)
npx tsc --noEmit             # typecheck; no npm script exists
npm run db:seed              # upsert INTERNSHIP_SEED (lib/internships.ts) into public.internships
npm run db:seed:students     # create mock student auth users + profiles for the employer Talent Radar (idempotent)
```

Vitest doesn't type-check, so tests can pass while `next build` fails. `tsconfig.json` is strict with `noUncheckedIndexedAccess`, `noUnusedLocals` and `noUnusedParameters`, and it includes `tests/` and `supabase/seed/`. Run `npx tsc --noEmit` after editing tests.

Seed scripts are standalone `tsx` programs. They load `.env` then `.env.local`, use `SUPABASE_SERVICE_ROLE_KEY` (bypasses RLS), and **write to the real remote Supabase project**. Seeded students have no password and can't log in.

## Architecture

### Supabase clients and the `lib/foo.ts` / `lib/foo.server.ts` split
- `getSupabaseServerClient()` (`lib/supabase/server.ts`) is async and builds a fresh cookie-bound client per call. Every lib function calls it itself; clients are never passed as parameters.
- `getSupabaseClient()` (`lib/supabase/client.ts`) is a browser singleton. It's used only by `lib/storage.ts` (direct uploads to the `avatars`/`banners` buckets under `<uid>/…`), `lib/use-auth-session.ts` and `components/nav/AuthButton.tsx` (sign-out is deliberately client-side).
- App code has **no service-role client**. Every query runs as the session user, and RLS decides what's visible.
- `lib/foo.ts` is client-safe: types, validators, parsers, budgets and static data, importable from `"use client"` code, tests and seeds. `lib/foo.server.ts` is anything that must stay off the client. Usually that's Supabase I/O (often a `*_COLUMNS` select string plus a `rowToX` snake_case→camelCase mapper with jsonb coercion), but it's also AI prompts and parsers (`skill-gap`, `upload-resume`, `upload-transcript`, `stella-star`) and `pdf.server.ts`. Only `STELLA_SYSTEM_PROMPT` lives in a client-safe module.
- `.server.ts` is only a naming convention. Most such files are protected by transitively importing `next/headers`. Add `import "server-only"` to new server modules that don't touch `@/lib/supabase/server` (`stella-star.server.ts` currently has no guard). `server-only` isn't an installed package; it resolves only through Next's internal alias and the vitest alias, so the `tsx` seed scripts can't import modules that use it. For the same reason, keep `lib/internships.ts` (imported by the seed by relative path) free of `next/*` and `server-only`.

### Auth, routing and roles
- `middleware.ts` only calls `auth.getUser()` to refresh the session cookie. It **never redirects**. Don't narrow it or its matcher.
- Route protection lives in layouts. `app/(app)/layout.tsx` redirects signed-out users to `/signin` and covers `/profile`, `/resume` and `/orbitunity`. `/`, `/explore` and `/resources` are public and must handle a null user. A new authenticated page goes under `app/(app)/` or `app/employer/`.
- The page shell differs by area. `(app)/layout.tsx` adds only `<TopNav/>`, so each `(app)` client wraps itself in `<div className="page-shell"><main className="page-content">`. `app/employer/layout.tsx` already provides `.page-shell` + `EmployerTopNav`, so employer pages render only `<main className="page-content">`.
- The role is `profiles.account_type` (`'student' | 'employer'`, default student, migration 0010). Signup always creates a student, and nothing in the app promotes one. The `protect_account_type` trigger (0012) rejects role changes made with a user JWT, so promote accounts with SQL or the service role. Only `/employer/*` checks the role: employers can use every student page and Stella route. No student nav links to the portal; enter at `/employer/dashboard`.
- Employer gates: `app/employer/layout.tsx` sends signed-out users to `/signin` and non-employers to `/profile` (a failed lookup counts as `'student'`). `app/employer/(portal)/layout.tsx` sends users without a company membership to `/employer/onboarding`, which sits outside `(portal)` to avoid a redirect loop.
- A student appears on the Talent Radar only if `account_type='student'`, `discoverable` is true (the default) and `name` is non-empty (`rowToTalentProfile` drops nameless rows).
- Layout redirects are UX only; RLS is the real authorization (SECURITY DEFINER helpers `is_employer()` and `is_company_admin()`). Server actions are public POST endpoints, so re-check inside the action anything a layout gate implies (see `createCompanyAction`).
- **RLS is row-level only.** `profiles_update_own` (0001) has no column restrictions, so a user can write *any* column of their own `profiles` row from the browser (e.g. `discoverable`). Only `account_type` is protected, by the `protect_account_type` trigger (0012; 0017 extended it to INSERT and dropped the insert/delete-own policies). Server-authoritative data needs its own trigger or table, which is why the upload counters moved to `usage_quotas` (0017). Conversely, `talent_directory_select` (0015) exposes the **whole row** of discoverable students to employers (`TALENT_COLUMNS` narrows only in app code), so don't put anything on `profiles` that employers mustn't see.
- `companies_select_authenticated` lets any signed-in user read any company. Find "my company" through `company_members`, as `fetchMyCompany()` does.

### Mutations and the error contract (`docs/error-contract.md`, `lib/errors.ts`)
- Actions live in colocated `actions.ts` files (plus `app/(app)/resume/stella-actions.ts`). They validate input and call `auth.getUser()` in either order: profile and resume saves authenticate first. With no user they return `errorResult(null, "unauthenticated")`. The lib call uses the session `user.id` inside try/catch and returns `errorResult(err, "persist_failed", msg?)` on failure, then `revalidatePath`, then `{ ok: true, … }`. Actions **never throw across the boundary and never forward `err.message`**. `redirect()` goes after the try/catch so `NEXT_REDIRECT` isn't swallowed.
- There are two input styles; match the neighbouring action. Student actions (`updateProfileAction`, `saveResumeAction`) take `FormData` with arrays and objects JSON-stringified into single fields. Profile updates are partial: an absent key leaves its column untouched. Employer and orbit actions take typed objects or positional args.
- Ownership ids (user, company, conversation) always come from the server session, never from client input.
- Route handlers return `Response.json(errorJson(...).body, { status })` using `statusForCode`: validation 400, unauthenticated 401, rate_limited 429, upstream_failed 502, not_configured 503, and persist_failed/parse_failed/internal 500.
- Pure validators (e.g. `lib/company.ts`) return `{ok, value} | {ok:false, error, field}`. Actions pass `field` through so forms can set `aria-invalid`. Clients call actions in `startTransition` and branch on `"error" in result`.
- The lib layer fails in two styles; match the neighbouring code. Student data modules and all employer *writes* throw. Employer and RBAC *reads* log a `[module]` tag and fail closed (`'student'`, `false`, `null`, `[]` or an empty `Set`).
- Older code predates the contract: the auth actions and `toggleMilestoneAction` return raw messages without a `code`. Only `/explore`, `/resources` and `/orbitunity` have an `error.tsx` (rendering `components/ui/ErrorPanel`), and there's no `global-error.tsx`.

### Pages and cross-page data coupling
- Data pages set `export const dynamic = "force-dynamic"`. `/profile`, `/resume` and `/explore` export a sync page that renders `<Suspense fallback={<XLoadingFallback/>}>` around an async `XData` component. That component `Promise.all`s the `getCurrentUserX()` reads (null or `[]` when signed out) and passes plain props to a colocated `"use client"` `XClient.tsx`, which also exports the fallback. `/orbitunity` and `/resources` are async pages with a `loading.tsx`. Employer portal pages are async server components rendering client leaf components directly.
- Clients seed `useState` from props **once**, so revalidation doesn't reset in-progress edits, and it doesn't deliver server-side changes either.
- `saveResumeAction` copies non-empty resume fields one way into `profiles` (`buildProfilePatch`: name, summary→bio, school→university, degree→major, gpa, first cert; failures are only logged). A resume save therefore overwrites profile edits to those fields.
- `/resources` Mission Control is computed from profile and resume data, so profile and resume writes also revalidate `/resources`.
- `/explore` reads the `internships` table, not the TS array: edits to `INTERNSHIP_SEED` appear only after `npm run db:seed`. `RESOURCES` (`lib/resources.ts`) is used directly and never stored.
- Resume "Download PDF" is `window.print()` with no PDF library. `@media print` in `globals.css` hides everything except the `.resume-printable` subtree, so new resume-preview content must sit inside it.

### Stella AI (`app/api/stella/*`)
- Five Route Handlers: `chat`, `skill-gap`, `star-rewrite`, `upload-resume` and `upload-transcript`. Each declares `runtime = "nodejs"`, hardcodes `openai("gpt-4o-mini")` (there's no shared model config, so changing the model means editing all five) and returns 503 when `OPENAI_API_KEY` is missing.
- Four stream via `streamText(...).toTextStreamResponse()` and are consumed on the client through `hooks/useStreamingText.ts`, whose `onToken` receives the *full text so far*. `upload-transcript` uses `generateText` and is called with a plain `fetch` (`uploadTranscriptForGpa` in `lib/upload-transcript.ts`). `generateObject` is avoided because it doesn't stream.
- Structured output: chat, upload-resume and upload-transcript ask for a `<data>{json}</data>` block inside the prose, parsed leniently field by field. Chat parses it with `parseDataBlock` (`lib/stella.ts`) on both sides (see below), upload-resume on the client (`parseUploadedResumeData`) and upload-transcript on the server. Skill-gap asks for bare JSON (`parseSkillGapJson` in `lib/skill-gap.ts`, used by both the route and `SkillGapPanel`). star-rewrite streams plain text.
- Post-stream side effects run in `onFinish` and never reach the client. Each step (chat's message save and merge, skill-gap's save) is wrapped separately and only logged.
- Chat applies `<data>` on both sides with the same rules from `lib/stella.ts`. The route's `onFinish` writes it with `mergeStellaResumeData`. `StellaChat` parses the first closed block as it streams and calls `onMerged`, which `ResumeClient` applies with `mergeStellaPartial`. Keep the two in sync: `ResumeClient` never re-reads the resume from props, so its state is what the next `saveResumeAction` (which rewrites every scalar and deletes and re-inserts experience and projects) writes.
- Uploads parse and then discard the document (unpdf via `lib/pdf.server.ts`, with text wrapped in delimiters against prompt injection). Upload results are never auto-saved; the user reviews and saves them.
- Limits: 50 messages per chat conversation (Reset Chat starts a fresh one), and `UPLOAD_DAILY_CAP` (5) document uploads per UTC day, shared by both upload routes. The route spends the slot before extraction via `consumeDailyQuota()` (`lib/usage-quota.server.ts`), which calls the `consume_daily_quota` RPC, an atomic `auth.uid()`-keyed check-and-increment on `usage_quotas` (users can read it but not write it). Add a new daily cap as a new bucket (widen `usage_quotas_bucket_check`), not as a `profiles` column.
- Adding a resume field means editing duplicated key lists by hand in `lib/stella.ts` (`SCALAR_KEYS`), `lib/upload-resume*.ts`, `lib/resume.server.ts` and `app/(app)/resume/actions.ts`. If it should mark a saved skill-gap analysis stale, also add it to `pickFingerprintInputs` (`lib/skill-gap.ts`). Mapping `major` to a category exists three times with regexes that already disagree (`detectUserCategory` in `lib/resources.ts`, `detectPath` in `lib/roadmap.definitions.ts`, `themeForMajor` in `lib/talent.server.ts`); update all three.

### Database
- `supabase/migrations/` holds hand-numbered, idempotent SQL (`0001`–`0018`) applied to the remote project by hand. Apply a migration and the app code that depends on it together; for example, without 0017 both upload routes return 500. It isn't a Supabase CLI project (no `config.toml`). Use `if not exists`, `drop policy if exists` + `create`, and `create or replace`. New SECURITY DEFINER helpers set `search_path` and revoke execute from `public`/`anon`; `get_public_orbit` (0007) is deliberately callable by `anon`. Trigger functions get the same revoke (0018 did it for `handle_new_user`), and every function pins `search_path`. Index new foreign-key columns, as 0018 did for the ones the Supabase advisor flagged. `0007` codifies drift made directly on the live DB.
- `handle_new_user` (latest in 0007) seeds `profiles`, `resumes` and `orbit_layout` on signup. Older accounts may lack `orbit_layout`, which is why `saveOrbitLayout` upserts. Reads still null-check (`getProfile`/`getResume` return null). `updateProfile`/`updateResume` use `update().single()` and throw if the row is missing.
- `lib/supabase/database.types.ts` is Supabase-generated with no regenerate script. Older student modules cast write payloads `as never`, so type drift isn't caught there.

### Canvas engines (`lib/orbitunity.js`, `lib/starfield.js`)
- Plain JS ported from a legacy prototype, not type-checked (`allowJs`, no `checkJs`). `initX()` finds its DOM with `document.getElementById` and returns one cleanup function, which React calls from a `useEffect`.
- `OrbitunityClient.tsx` must render the exact element ids the engine expects, with uncontrolled inputs. Don't give React children to containers the engine fills via `innerHTML`. Icons in that HTML are inline SVG strings, not `<Icon>`.
- Orbit actions deliberately skip `revalidatePath`, because re-rendering re-initializes the engine from a stale layout snapshot and teleports the nodes. Company node positions are keyed `c{i}` by index into the hardcoded `COMPANIES` array, so reordering it scrambles every saved layout.
- `<Starfield/>` is mounted once in the root layout; don't add per-page background canvases. It and the CSS animations honour `prefers-reduced-motion`, and new animation should too.

### Design system
- Tokens live in the Tailwind v4 `@theme` block at the top of `app/globals.css`; there's no `tailwind.config`. That file (~12k lines) is the only stylesheet, with page-prefixed semantic classes. Find its sections with `grep -n '^/\* ====' app/globals.css`.
- **`globals.css` rules are un-layered, and Tailwind utilities are in `@layer utilities`, so any global rule beats a utility on the same property regardless of specificity.** For example, the global `h1–h6` rule overrides `font-*`/`tracking-*` utilities. If a utility has no effect, change the global rule instead of adding `!important`.
- New UI uses the tokens (`var(--color-*)`, `--radius-*`, `--shadow-*`, single accent `--color-accent`), not literals. Much existing CSS still uses literals, so don't copy it. `brand-*` aliases are legacy. The overridden `@theme` keys also change what `rounded-lg`/`shadow-sm` produce.
- Font Awesome is gone. Use lucide via `<Icon icon={Rocket} />` (`components/ui/Icon.tsx`), which renders `<i class="icon">` sized and coloured from the parent's font-size and colour. Icon names stored in data or the DB stay `fa-*` strings rendered with `faIcon(name)` (`components/ui/icon-map.ts`). Add new names to `FA_ICONS`: unmapped ones fall back to a circle, and `tests/components/icon-map.test.ts` fails if any `fa-*` name in source is unmapped.
- Modals must `createPortal(…, document.body)` behind a `mounted` guard. `.fade-in-up` animates `transform` with fill-mode `both`, which makes every panel using it a containing block that clips `position: fixed` children. Follow `CandidateModal`: portal, Esc to close, body scroll lock and focus restore.
- Keep DOM ids and classes that tests assert on (`.login-btn`, `.logout-btn`, `.nav-active`, `statCard*` ids).

## Testing

- Tests run under jsdom, never load `.env.local`, and live only in `tests/lib` and `tests/components` (tests placed next to source files are silently skipped). `server-only` is aliased to `tests/stubs/server-only.ts`.
- **Always import `describe`/`it`/`expect`/`vi` from `vitest`.** `globals: true` lets a test without the import pass `npm test`, but tsconfig lacks `vitest/globals` types, so `next build` fails. Use `!` on indexed mock lookups (`buildersByTable.profiles![0]!`) for `noUncheckedIndexedAccess`.
- Data-layer tests mock `@/lib/supabase/server` with the Proxy fake from `tests/lib/_supabase-mock.ts`. `makeClient(tableResults, authUser)` records every chained call in `.calls`, and awaiting resolves to one `{data, error}`; pass an array per table to queue one result per `from(table)` call. It has only `from` and `auth.getUser` (no `rpc` or `storage`; RPC callers use a one-method fake, as in `tests/lib/usage-quota.server.test.ts`), and error fixtures need a `.message`.
- Component tests mock `next/navigation`, `@/lib/supabase/client` and `@/app/employer/actions`.
- Only the chat route has a route test (`tests/lib/stella-chat.route.test.ts`, which mocks `ai` and `@ai-sdk/openai`). Other tested AI code is the pure parse and merge helpers plus `useStreamingText` (via `renderHook` with a stubbed `globalThis.fetch`). `app/` actions have no unit tests.
- Style: app, lib and components use double quotes and semicolons (`.prettierrc`; Prettier itself isn't installed). Most tests use single quotes and no semicolons, so match the file you're in.
- Commits use Conventional Commits with a scope, e.g. `feat(design): phase 4 — …`.
