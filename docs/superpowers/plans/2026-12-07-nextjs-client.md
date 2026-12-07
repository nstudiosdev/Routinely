# Next.js Client Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the approved mockup as the production Next.js web client (`web/`) against the Phase-B-complete worker, including the two worker routes the approved Routine screen requires (read latest routine, persist human block edits) and a model-registry read route the selector requires.

**Architecture:** Standalone Next.js App Router app in `web/`, same-origin through Next `rewrites` proxying `/api/*` → `http://localhost:8787` (no CORS anywhere). A thin typed fetch client + per-domain hooks; all state server-derived via explicit refresh (chat `changes` triggers re-fetch). Two small worker completions reuse the already-tested `ai/ops.ts` move/resize functions verbatim — the UI rules and their server mirror are the same code path.

**Tech Stack:** Next.js (App Router, TypeScript, npm), Tailwind v4 + CSS-variable tokens ported from the mockup, Geist/Geist Mono via `next/font`, Vitest + @testing-library/react + jsdom, `pdfjs-dist` (client-side PDF extraction only), Google Identity Services (script tag, no SDK dep).

**Spec:** `docs/specs/2026-12-07-nextjs-pivot-backend-design.md` (binding) · **Approved UI (no redesign):** `docs/designs/2026-12-06-nextjs-ui-mockup.html` · worker contracts: `worker/src/routes/*` (graph-first before reading).

## Global Constraints

- **Client NEVER calls NIM** — every model invocation goes through `POST /api/chat` / generate routes on the worker (single 40 RPM chokepoint). No model hostnames, keys, or SDKs in `web/`.
- **No document parsing in the Worker** — extraction (txt/md/pdf) runs client-side; the worker only receives `{ filename, text }`.
- **Important tests only** (user directive): exactly the tests each task names — no coverage chasing, no extra mocks.
- **Build to the mockup, no redesign** (user: "UI approved"). Mockup markup/CSS classes are the visual source of truth; the plan never re-specifies visuals.
- **Day convention: 0 = Sunday … 6 = Saturday** (`worker/src/validate/rules.ts` is the single source of truth). Week-column display ORDER copies the mockup's header row verbatim.
- **Time grid:** 07:00–23:00 (420–1380 minutes), 15-minute snap everywhere (grid, drag, resize, forms).
- **API limits mirrored client-side:** chat history ≤ 10, images ≤ 3, image data ≤ 1 000 000 base64 chars; settings PUT body always carries BOTH `availableHoursStart`/`availableHoursEnd` (strings, strict `HH:MM`) plus optional `model`.
- **Tailwind v4 + CSS-variable tokens**, dark default, `html.light` overrides, Geist/Geist Mono, breakpoints sm 640 / lg 1024 (spec §2).
- Ports: worker `8787` (already running), web dev `8080` (`next dev -p 8080` — 8080 is the Google-authorized origin in `worker/.dev.vars`'s client config). Never commit secrets; `NEXT_PUBLIC_GOOGLE_CLIENT_ID` mirrors the worker's `GOOGLE_CLIENT_ID`.
- Every task touches ONLY its listed files; `app/` (Flutter), `docs/specs`, and `worker/` outside a task's list stay untouched. No new deps except where a task pins them.

## Review Focus

Spec-implied conditions no single task's happy-path exercises — each pinned to the task that owns it:

1. **Browser-origin proxying** — if the `rewrites` proxy isn't exactly `/api/:path*` → `:8787`, EVERY screen fails opaquely. → Task 2 Step 4 proves `curl http://localhost:8080/api/health` → 200 through the dev server.
2. **Expired session mid-use** (7-day JWT) — a 401 during any call must land on login without a redirect loop. → Task 3 test: expired-token 401 → `/login`, token cleared, second attempt does not loop.
3. **Generation `needs_questions` / `429 rate_limited` / `502 generation_failed` arms** — the grid must render a questions panel or inline error, never a blank page or spinner-forever. → Task 5 tests render both arms from mocked responses.
4. **Stale-version writes** — after regenerate/accept/chat-refetch, an optimistic drag PATCH may 404/422 against a superseded block; UI must roll back to server truth, not keep the ghost. → Task 5 test: PATCH rejects → row returns to fetched position, error surfaced.
5. **Milestone auto-generate loop** — a day that generates `[]` (201, zero rows) would re-trigger on every open; guard is per-session per-day. → Task 7 test: empty-result day does not re-call the gateway on second mount.
6. **Client-side limit rejections before network** — oversize image (>1 000 000 chars), >3 images, >10 history entries, multi-day recurrence impossible. → Task 6 (images/history) and Task 8 (recursion) tests.

---

### Task 1: Worker — routine read + block save routes

**Files:**
- Modify: `worker/src/routes/routines.ts` (two handlers + dispatch), `worker/src/index.ts` (none — `ROUTINES_PATH` already matches; verify only)
- Test: `worker/test/routine_read.test.ts`

**Interfaces:**
- Consumes: `requireAuth` pattern in `handleRoutines`; `ai/ops.ts` `moveBlock(env, blockId, day, startMinutes)` / `resizeBlock(env, blockId, startMinutes?, endMinutes?)`; existing routine/block queries (`latestRoutine` used by chat, `getScheduleBlock`, whatever `ops.ts` loads with — graph-first; append ONE read-only list query if none lists blocks of a routine).
- Produces (exact HTTP contract the client's Task 5 relies on):
  - `GET /api/routines/latest` → `200 { routineId: string, version: number, status: "draft" | "active" | "superseded", blocks: Array<{ id, taskId, day, start, end, kind }> }` — `start`/`end` are **minutes from midnight**, same mapper/shape as generate's `blocks`; **no routine exists → `200 { routineId: null, version: null, status: "none", blocks: [] }`** (empty state, NOT 404).
  - `PATCH /api/routines/:id/blocks/:blockId` body `{ day: number, startMinutes: number }` → move, or `{ startMinutes?: number, endMinutes?: number }` (at least one, no `day`) → resize; requires ≥ one of the two shapes (422 otherwise). → `200 { block }` with the FULL row re-read after the ops write. 404 unknown routine / unknown block / block not in that routine; ops `422` (e.g. "no open slot this week") propagates; 401 unauthenticated.

- [x] **Step 1: Write the failing test** — `worker/test/routine_read.test.ts`: seed a routine + blocks (same fixture style as `ops.test.ts`); cases: GET latest returns the seeded row with minutes-shaped blocks and true `status` · no routine → `status: "none"`, `blocks: []`, 200 · PATCH move `{day, startMinutes}` → 200, re-read shows moved row · PATCH resize `{endMinutes}` → 200, re-read shows new end · PATCH both-shapes-invalid (e.g. `{}`) → 422 · PATCH unknown block → 404 · block-of-another-routine → 404 · unauthenticated → 401 (both routes).
- [x] **Step 2: Run to verify failure** — `cd worker && npx vitest run routine_read` → FAIL (404/undefined-handler).
- [x] **Step 3: Implement** — in `handleRoutines`: accept `GET` when `pathname === "/api/routines/latest"` (the existing `throw 404` for GET becomes a guarded branch); add `BLOCK_PATCH_PATH = /^\/api\/routines\/([^/]+)\/blocks\/([^/]+)$/` for PATCH; zod-dispatch the body shape; call `moveBlock`/`resizeBlock` (never reimplement the rules); re-read via `getScheduleBlock`. If no list-blocks query exists, append one (append-only, Task 7's style).
- [x] **Step 4: Run to verify pass** — `npx vitest run routine_read` → PASS; `npx vitest run` → full suite green (152 + new).
- [x] **Step 5: Commit** — `feat: routine read and block save routes`

---

### Task 2: Web scaffold — tokens, API client, shell

**Files:**
- Create: `web/` (create-next-app), `web/app/globals.css` (token port), `web/lib/api.ts`, `web/lib/token-store.ts`, `web/app/layout.tsx`, `web/components/shell/*` (Sidebar, ThemeToggle, PanelController per mockup)
- Test: `web/lib/api.test.ts`

**Interfaces:**
- Produces (everything later tasks consume):
  - `apiRequest<T>(method, path, body?, opts?): Promise<T>` — attaches `Authorization: Bearer <token>` from `token-store`, base `/api` (rewrite-proxied), parses `{ error }` → throws `ApiError { status, message }`; a 401 clears the token store and emits the `auth:unauthorized` event (Task 3 listens).
  - `token-store.ts`: `getToken(): string | null`, `setToken(t)`, `clearToken()` (localStorage key `rc-session`).
  - Shell: sidebar nav (Routine · Daily · Tasks · Off-timings · Account), theme toggle (localStorage `rc-theme`, `html.light`, View Transition guarded), lg ≥1024 fixed panels / <1024 retractable drawers — copy mockup markup/classes.

- [x] **Step 1: Scaffold + write failing API-client tests** — `npx create-next-app@latest web --ts --app --tailwind --eslint --import-alias "@/*" --no-src-dir --use-npm --skip-install`… then install. Write `web/lib/api.test.ts` first: bearer header present when token set · `{error}` body → `ApiError` with status · 401 → token cleared + `auth:unauthorized` dispatched · JSON parse of success body. Run → FAIL (module missing).
- [x] **Step 2: Wire config** — `next.config.ts` rewrites `{"source":"/api/:path*", "destination":"http://localhost:8787/api/:path*"}`; `dev` script `next dev -p 8080`; Tailwind v4 already active via create-next-app — extend with the mockup's CSS-variable tokens in `globals.css` (dark `:root`, `html.light` overrides, Geist/Geist_Mono via `next/font/google`); breakpoints 640/1024.
- [x] **Step 3: Implement `apiRequest` + token store + shell** (layout with Sidebar/ThemeToggle/PanelController; placeholder `<Outlet>` pages for the five routes so nav renders).
- [x] **Step 4: Verify proxy + tests** — `npm test` → GREEN; start `npm run dev` and `curl http://localhost:8080/api/health` → **200** (proves the rewrite — Review Focus #1); paste both outputs; stop the dev server you started.
- [x] **Step 5: Commit** — `feat: next.js scaffold with tokens, api client, shell`

---

### Task 3: Auth — Google sign-in + route guard

**Files:**
- Create: `web/app/login/page.tsx`, `web/lib/auth-provider.tsx`
- Modify: `web/app/layout.tsx` (wrap provider), `web/components/shell/Sidebar` (identity + logout slot)
- Test: `web/lib/auth-provider.test.tsx`

**Interfaces:**
- Consumes: `apiRequest` + `auth:unauthorized` event + token-store (Task 2); worker `POST /api/auth/session` `{ id_token }` → `{ session_token }`.
- Produces: `useAuth(): { profile: {email, name?} | null, signInWithGoogle(): Promise<void>, signOut(): void, status: "loading" | "anonymous" | "authenticated" }`; the `(app)` layout renders children only when authenticated, else router-pushes `/login`.

- [x] **Step 1: Write failing tests** — `auth-provider.test.tsx`: (a) `signInWithGoogle` with mocked GIS callback → POSTs `{ id_token }`, stores `session_token`, status authenticated; (b) dispatched `auth:unauthorized` → token cleared, status anonymous; (c) anonymous mount → attempts redirect to `/login`, and a second render does NOT re-dispatch (no loop — Review Focus #2).
- [x] **Step 2: Run to verify failure** — `cd web && npx vitest run auth-provider` → FAIL.
- [x] **Step 3: Implement** — load `https://accounts.google.com/gsi/client` script (once, promise-guarded), `google.accounts.id.initialize` with `NEXT_PUBLIC_GOOGLE_CLIENT_ID` + callback, `signIn` → exchange via `apiRequest("POST", "/auth/session", { id_token })`. Guard component per Interfaces.
- [x] **Step 4: Run to verify pass** — GREEN; full `npm test` green.
- [x] **Step 5: Commit** — `feat: google sign-in and session guard`

---

### Task 4: Tasks screen — CRUD, edit dialog, client-side documents

**Files:**
- Create: `web/app/tasks/page.tsx`, `web/components/tasks/*` (TaskList, TaskCard, TaskDialog, QuickAdd, ConfirmDelete), `web/lib/api-tasks.ts`, `web/lib/extract.ts`
- Modify: `package.json` (add `pdfjs-dist` ONLY)
- Test: `web/lib/extract.test.ts`, `web/components/tasks/task-dialog.test.tsx`

**Interfaces:**
- Consumes: `apiRequest` (Task 2), shell (Task 2).
- Produces:
  - `api-tasks.ts`: `listTasks(): Promise<{tasks: Task[]}>`, `createTask(input)`, `updateTask(id, patch)`, `deleteTask(id): Promise<void>`, `listTaskDocuments(taskId)`, `addTaskDocument(taskId, {filename, text})` — mirrors worker `routes/tasks.ts` (graph-first for exact bodies).
  - `extract.ts`: `extractDocument(file: File): Promise<{ filename: string; text: string }>` — `.txt/.md` via `file.text()`; `.pdf` via `pdfjs-dist` (`getTextContent`, no worker thread needed); reject others with a typed error. **Never runs in the Worker** (spec constraint).
- Mockup carries visuals: dialog fields, paperclip affordance, animated delete, quick-add.

- [x] **Step 1: Write failing tests** — `extract.test.ts`: text file → `{filename, text}` verbatim; non-extractable type → thrown error. `task-dialog.test.tsx`: empty title blocks submit; valid submit → `createTask` called with exact body; edit mode → `updateTask` called with patch.
- [x] **Step 2: Run to verify failure** — `npx vitest run extract task-dialog` → FAIL.
- [x] **Step 3: Implement** — `TaskDialog` field set = worker's `createBodySchema` fields (graph-first; render only fields the mockup shows, map the rest to schema defaults); delete with mockup's animated removal (FLIP or CSS class), call `deleteTask` after the confirm; paperclip → `extractDocument` → `addTaskDocument`.
- [x] **Step 4: Run to verify pass** — GREEN; full `npm test` green.
- [x] **Step 5: Commit** — `feat: tasks screen with dialog and documents`

---

### Task 5: Routine grid — render, drag, resize, persistence

**Files:**
- Create: `web/lib/slots.ts`, `web/lib/api-routine.ts`, `web/app/routine/page.tsx`, `web/components/routine/*` (WeekGrid, DayColumn, RoutineBlock, GenerateCTA, QuestionsPanel, StatusChip, RefreshBar)
- Test: `web/lib/slots.test.ts`, `web/components/routine/routine-grid.test.tsx`

**Interfaces:**
- Consumes: Task 1 routes (`GET /api/routines/latest`, `PATCH …/blocks/:id`), `apiRequest`, shell; worker generate contract (`POST /api/routines/generate` → `{routineId, version, status:'draft'|'needs_questions', blocks|questions, violations, …}`).
- Produces:
  - `slots.ts` (pure): `snap15(min): number`, `DAY_BOUNDS = [420, 1380]`, `clampToDay(min, duration): number`, `slotKey(day, min): string` (grid occupancy key `col:minutes`, mockup convention), `DAY_LABELS` derived from the same 0=Sunday order (assert in test), neighbour-clamp helper `clampResize(edge: 'start'|'end', proposed, occupants): number`.
  - `api-routine.ts`: `getLatestRoutine()`, `patchBlock(routineId, blockId, body)`, `generateRoutine()`, `regenerateRoutine(routineId)`, `acceptRoutine(routineId)`.
  - `RefreshProvider` with `useRoutineRefresh(): { version: number, refresh(): void }` — Task 6 calls `refresh()` after chat `changes`.
- Mockup carries visuals (columns, block cards, drag affordances, chip, CTA).

- [x] **Step 1: Write failing tests** — `slots.test.ts`: `snap15(607) === 615`, `clampToDay` respects 420/1380, `slotKey` format, **day labels start Sunday (`DAY_LABELS[0] === 'Sunday'`)**, resize clamp stops at occupant quarter (10:00-occupant → proposed 09:45 start clamps to 615+... exact: start edge clamp yields the first free quarter). `routine-grid.test.tsx`: GET-latest fixture renders blocks at correct grid slots · `status:'none'` renders GenerateCTA · `needs_questions` renders QuestionsPanel (Review Focus #3) · 429 error renders inline banner (not blank) · drag end → `patchBlock` called with `{day, startMinutes}` snapped · PATCH rejects 422 → block returns to fetched position (Review Focus #4) · refresh() triggers refetch.
- [x] **Step 2: Run to verify failure** — `npx vitest run slots routine-grid` → FAIL.
- [x] **Step 3: Implement** — pointer-event drag on blocks (15-min snap + column clamp) and edge-resize handles (`clampResize` mirror of `ops.ts` rules); optimistic `patchBlock` then reconcile with response `{ block }`; Generate/Regenerate/Accept buttons → routes; column order = mockup header verbatim.
- [x] **Step 4: Run to verify pass** — GREEN; full `npm test` green.
- [x] **Step 5: Commit** — `feat: routine grid with drag, resize and persistence`

---

### Task 6: AI chat pane + model selector (+ worker `GET /api/models`)

**Files:**
- Create: `web/components/chat/*` (ChatPane, MessageList, Composer, ModelSelector, ChangesBanner, ImageAttach), `web/lib/api-chat.ts`, `web/lib/api-settings.ts`, `worker/src/routes/models.ts`
- Modify: `worker/src/index.ts` (one branch), `web/app/layout.tsx` (mount ChatPane in shell)
- Test: `worker/test/models_route.test.ts`, `web/components/chat/chat-pane.test.tsx`, `web/lib/api-settings.test.ts`

**Interfaces:**
- Consumes: Task 1/5 contracts, `apiRequest`, `RefreshProvider` (Task 5), settings GET/PUT `{settings:{availableHoursStart, availableHoursEnd, model?}}`.
- Produces:
  - Worker: `GET /api/models` → `200 { models: Array<{id,label,kind}>, default: string }` (from `REGISTRY`/`DEFAULT_MODEL_ID`), 401 unauth.
  - `api-settings.ts`: `getSettings(): Promise<{settings: {availableHoursStart, availableHoursEnd, model?}}>` and `putSettings(patch: {availableHoursStart?, availableHoursEnd?, model?})` — implementation GETs current settings first and merges hours+model before PUT (PUT 422s without hours; smoke-proven contract). Created here because the selector is its first consumer; Task 9 imports it unchanged.
  - `api-chat.ts`: `sendChat({ message, history?, model?, images? })` → `{ reply, changes: Array<{tool, summary}> }`; client keeps full UI transcript, SENDS last ≤ 10 entries; on `changes.length > 0` → `refresh()` (routine) — Tasks 5's provider.
  - `ModelSelector`: dropdown (mockup header slot) listing `GET /api/models`; selection persists via settings PUT **sending current hours + chosen model together** (PUT requires hours — mirror rule in Global Constraints), then uses `model` on each chat request.
  - `ImageAttach`: ≤3 files, each ≤1 000 000 base64 chars post-encode — rejected inline BEFORE network (Review Focus #6).

- [x] **Step 1: Write failing tests** — worker `models_route.test.ts`: 200 shape (both kinds present, `default` = ultra id), 401. Client `chat-pane.test.tsx`: payload includes model + history capped at 10 (11-entry transcript sends 10) · oversize image rejected with inline error and `sendChat` NOT called · >3 images rejected · non-empty `changes` triggers `refresh()` · 429 renders inline error, composer enabled after. `api-settings.test.ts`: `putSettings({model})` GETs current settings first and PUTs BOTH hours + model (the smoke-proven merge contract) · hours-only change keeps stored `model` in the PUT body.
- [x] **Step 2: Run to verify failure** — `npx vitest run models_route` (worker) and `npx vitest run chat-pane api-settings` (web) → FAIL.
- [x] **Step 3: Implement** — worker route (mirror `settings.ts` route shape) + dispatch branch; ChatPane with typing state (server calls run 5–75 s), ChangesBanner listing `changes[].summary`, ModelSelector per Interfaces.
- [x] **Step 4: Run to verify pass** — both GREEN; `cd worker && npx vitest run` green; `cd web && npm test` green.
- [x] **Step 5: Commit** — `feat: ai chat pane with model selector`

---

### Task 7: Daily milestones screen

**Files:**
- Create: `web/app/daily/page.tsx`, `web/components/daily/*` (MilestoneList, MilestoneRow, ProofAttach, DayNav, GenerationGuard), `web/lib/api-milestones.ts`
- Test: `web/components/daily/daily-screen.test.tsx`

**Interfaces:**
- Consumes: `apiRequest`, `extractDocument` (Task 4), shell; worker `GET /api/milestones?day=`, `PATCH /:id`, `POST/GET /:id/documents`, `POST /api/milestones/generate` `{day?, model?}` → `201 {milestones, created:true}` | `200 {…, created:false}` | `422 malformed milestone output`.
- Produces: `api-milestones.ts`: `listMilestones(dayISO)`, `setMilestoneDone(id, done)`, `addMilestoneDocument(id, {filename, text})`, `listMilestoneDocuments(id)`, `generateMilestones(dayISO?)`; `GenerationGuard` module-level `Set<string>` of `userId+':'+dayISO` attempted this session (Review Focus #5).

- [x] **Step 1: Write failing tests** — `daily-screen.test.tsx`: today + empty list → exactly ONE `generateMilestones` call then list refetched (second mount → zero additional calls, incl. the 201-zero-rows case) · tick toggles optimistically and rolls back on PATCH 422 · proof file → `extractDocument` then `addMilestoneDocument` with `{filename, text}` · `source` rendered verbatim (provenance line) · malformed-generation 422 → inline error, guard marks attempted (no loop) · non-today day NEVER auto-generates.
- [x] **Step 2: Run to verify failure** — `npx vitest run daily-screen` → FAIL.
- [x] **Step 3: Implement** — DayNav sends explicit `YYYY-MM-DD` (UTC date string); progress = done/total; empty non-today state = "No milestones" (no CTA — generation is today-only per spec §3.4).
- [x] **Step 4: Run to verify pass** — GREEN; full `npm test` green.
- [x] **Step 5: Commit** — `feat: daily milestones with generation and proof`

---

### Task 8: Off-timings screen

**Files:**
- Create: `web/app/offtimes/page.tsx`, `web/components/offtimes/*` (OfTimeList, OfTimeDialog, DayChips), `web/lib/api-offtimes.ts`, `web/lib/rrule.ts`
- Test: `web/lib/rrule.test.ts`, `web/components/offtimes/offtime-dialog.test.tsx`

**Interfaces:**
- Consumes: `apiRequest`, shell; worker `GET/POST /api/offtimes`, `PATCH/DELETE /api/offtimes/:id` (`{title, recurRule, startTime, durationMinutes, bufferBeforeMinutes?, bufferAfterMinutes?}`).
- Produces:
  - `rrule.ts` (pure): `buildRecurRule(days: number[]): string` — `FREQ=WEEKLY;BYDAY=` + the `SU,MO,…,SA` codes for day numbers **0=Sunday…6=Saturday** (same mapping as the worker's `RRULE_WEEKDAY_CODES`); empty selection → `null` (form blocks submit — mirrors worker's 1–7 rule, Review Focus #6).
  - `api-offtimes.ts`: `listOfftimes()`, `createOfftime(input)`, `updateOfftime(id, patch)`, `deleteOfftime(id)`.
  - `OfTimeDialog`: strict `HH:MM` inputs, duration ≥ 1, day chips 1–7 required.

- [x] **Step 1: Write failing tests** — `rrule.test.ts`: `[0] → "FREQ=WEEKLY;BYDAY=SU"`, `[0,6] → "…BYDAY=SU,SA"`, `[1,3,5] → "MO,WE,FR"`, `[] → null`. `offtime-dialog.test.tsx`: no days → submit blocked · `startTime: "9"` → inline error (strict HH:MM) · valid → `createOfftime` exact body · edit → `updateOfftime` patch · worker 422 body rendered inline (e.g. `recurRule: must name 1-7 days`) after mocked rejection.
- [x] **Step 2: Run to verify failure** — `npx vitest run rrule offtime-dialog` → FAIL.
- [x] **Step 3: Implement** — list + dialog per mockup (multi-frame CRUD, animated delete).
- [x] **Step 4: Run to verify pass** — GREEN; full `npm test` green.
- [x] **Step 5: Commit** — `feat: off-timings screen`

---

### Task 9: Account screen + settings + close-out

**Files:**
- Create: `web/app/account/page.tsx`
- Test: `web/app/account/account-screen.test.tsx`

**Interfaces:**
- Consumes: `useAuth` (Task 3), `getSettings`/`putSettings` (Task 6 — imports unchanged), shell (Task 2).

- [x] **Step 1: Write failing test** — `account-screen.test.tsx`: renders identity from auth, hours inputs pre-filled from `getSettings`, save → `putSettings` called and round-trips (hours change keeps stored `model` — merge lives in `api-settings.ts`, already covered by Task 6 tests), logout clears token and lands on `/login`.
- [x] **Step 2: Run to verify failure** — `npx vitest run account-screen` → FAIL.
- [x] **Step 3: Implement** — Account screen per mockup (profile, hours, logout); merge helper lives in `api-settings.ts` (NOT in components).
- [x] **Step 4: Run to verify pass** — GREEN; full `web` suite green; `cd worker && npx vitest run` still green (no worker change expected — if a worker file changed here, STOP and report).
- [x] **Step 5: Controller close-out (hand back to controller, not an implementer step):** full suites both sides, `graphify update .`, live walkthrough against `wrangler dev` (browser: all five screens, theme toggle, drawers <1024, one real chat round, one drag persist), then record in the SDD ledger.
- [x] **Step 6: Commit** — `feat: account screen and settings`

---

## Out of scope

- Flutter `app/` deletion (separate controller commit after this plan), React Native, cloud deploy, scraping/hobbies (spec §7), `validate/days.ts` refactor + other Phase-B backlog items (ledger-recorded), PDF OCR (text-layer extraction only).
- **"Unrealistic block" / replan-feedback UI** — the worker's `POST /api/routines/:id/blocks/:id/unrealistic` endpoint exists (Phase A, first-class feedback) but the approved mockup v2 contains no such affordance, so this plan does not build one; revisit only if the user asks for it (chat has no feedback tool either).
