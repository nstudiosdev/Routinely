# Phase A — Web Foundation & Routine Generation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A locally-runnable Flutter Web app + Cloudflare Worker where you sign in with Google, enter tasks/obligations (with PDF text), get an AI-generated draft routine (clarifying questions when context is missing), see it validated for conflicts, and accept/regenerate/report-unrealistic — all against `wrangler dev` before anything touches the cloud.

**Architecture:** Flutter Web (client) speaks REST to a Cloudflare Worker (D1 for data, Queues for doc summarization). ALL NIM traffic flows through one `callModel()` chokepoint (local token bucket in dev; AI Gateway sliding window in prod). Documents are extracted client-side; the Worker only ever summarizes pre-extracted text. Deterministic `validateRoutine()` gates every generated routine; a fixer loop capped at 3 iterations repairs violations.

**Tech Stack:** Flutter stable (web), Dart, vitest + @cloudflare/vitest-pool-workers, Wrangler 4.x, Cloudflare D1/Queues/KV, jose (JWT), zod (schema), google_sign_in, http, file_picker, syncfusion_flutter_pdf (pure-Dart, web-compatible), NVIDIA NIM (OpenAI-compatible).

**Spec:** `docs/specs/2026-12-03-context-routine-creator-design.md` — the plan argues from the spec; executors read both.

## Global Constraints

- **Single AI chokepoint:** every NIM call goes through `callModel()` in `src/ai/gateway.ts`. No other file may `fetch` the NIM URL. (spec §2, consideration 3)
- **Fixer hard cap = 3 iterations, exactly.** No unbounded AI loops. (spec §6)
- **No document/HTML parsing in the Worker** (10 ms CPU limit) — text arrives pre-extracted from Flutter. (spec §2)
- **Clarifying questions: max 1 round** per generation request. (spec §4)
- **Routines are versioned; nothing becomes `active` without explicit user Accept.** Regenerate = new version, old preserved. (spec §3, §4)
- **NIM limit = 40 RPM** — local token bucket enforces it in dev; AI Gateway enforces it in prod.
- **Cost target $0** — no paid Cloudflare plans; local dev only in this plan.
- **UI tasks MUST load skills `impeccable` and `ui-ux-pro-max` before writing UI code** (user directive).

## Review Focus

Five failure modes the spec implies that no happy-path test catches; each is pinned to its owning task:

1. **Google rotates its JWKS signing keys** → a previously-valid session verify must refetch keys once on unknown `kid`, not hard-fail. → Task 3 test: token signed with non-current key + refetch-once behavior.
2. **NIM returns malformed/partial JSON** → exactly ONE repair call, then a 422 with a friendly error — never a retry storm. → Task 8 test: mock NIM invalid twice → assert exactly 2 model calls, 422 returned.
3. **Request burst at the 40 RPM boundary** → 41st call inside the window is rejected/deferred by the bucket, and `callModel` never retries internally. → Task 6 test: 41st call throws `RateLimitedError`, call count to upstream == 40.
4. **CORS preflight from the Flutter dev origin** → `OPTIONS` from `http://localhost:*` must return permissive CORS or the browser app silently fails. → Task 3 test: OPTIONS preflight + actual GET with Origin header.
5. **Summarize queue job crashes** → the `task_documents` row must not sit `pending` forever; after retries it becomes `failed` and the UI surfaces it. → Task 7 test: consumer throws → retries → status `failed`.

---

## File Structure

```
F:\Context_Based_Routine_Creator\
├── AGENTS.md                          (exists — graphify protocol)
├── docs/superpowers/plans/2026-12-03-phase-a-web-foundation.md  (this plan)
├── app/                               # Flutter project (created by flutter create)
│   └── lib/
│       ├── main.dart                  # bootstrap, routing, theme
│       ├── core/
│       │   ├── api_client.dart        # REST client + session attach/401 handling
│       │   ├── session_store.dart     # token persistence (shared_preferences)
│       │   └── theme.dart             # design tokens (impeccable/ui-ux-pro-max)
│       ├── features/
│       │   ├── auth/login_screen.dart
│       │   ├── tasks/tasks_screen.dart, task_editor.dart
│       │   ├── routine/routine_review_screen.dart, week_calendar.dart,
│       │   │        violations_panel.dart
│       │   └── settings/settings_screen.dart   # available-hours window
│       └── data/task_repository.dart, routine_repository.dart
├── worker/                            # Cloudflare Worker project
│   ├── wrangler.toml                  # d1 + queue + kv bindings, main = src/index.ts
│   ├── migrations/0001_init.sql       # Phase A tables ONLY (later phases add migrations)
│   ├── src/
│   │   ├── index.ts                   # router + CORS middleware
│   │   ├── env.ts                     # Env type (bindings + secrets)
│   │   ├── middleware/auth.ts         # Google JWKS verify + session issue/require
│   │   ├── ai/gateway.ts              # THE chokepoint: token bucket + NIM + cache
│   │   ├── ai/prompts.ts              # prompt assembly (facts, constraints, feedback)
│   │   ├── validate/rules.ts          # deterministic Violation[] generator
│   │   ├── validate/fixer.ts          # bounded (3) repair loop
│   │   ├── routes/tasks.ts, routines.ts, documents.ts
│   │   ├── queue/summarize.ts         # doc summarize consumer
│   │   └── db/queries.ts              # typed D1 query functions
│   ├── test/                          # *.test.ts (vitest-pool-workers)
│   └── .dev.vars.example              # NIM_API_KEY, GOOGLE_CLIENT_ID, SESSION_SECRET
└── graphify-out/                      # regenerated after scaffold (graphify . --code-only)
```

**Scope boundary:** `migrations/0001_init.sql` creates ONLY Phase A tables: `profiles`, `tasks`, `task_documents`, `routines`, `schedule_blocks`, `fixed_events`, `replan_feedback`. `disruptions`, `resources`, `proofs`, `alarm_state`, `devices` arrive with their own later migrations (YAGNI).

---

### Task 1: Toolchain + repo scaffold

**Files:**
- Create: `app/` (flutter create), `worker/wrangler.toml`, `worker/src/index.ts`, `worker/src/env.ts`, `worker/vitest.config.ts`, `.gitignore`, `.dev.vars.example`

**Interfaces:**
- Produces: runnable `flutter test` and `npx vitest run` suites; `wrangler dev` serves `GET /api/health → { ok: true }`; `Env` type with bindings `{ DB: D1Database; SUMMARIZE_QUEUE: Queue; SESSION_SECRET: string; GOOGLE_CLIENT_ID: string; NIM_API_KEY: string; AI_GATEWAY_URL?: string }`.

- [ ] **Step 1: Install Flutter SDK (not present on this machine)**

Download Flutter stable for Windows (zip from flutter.dev or `git clone https://github.com/flutter/flutter.git -b stable` to `F:\flutter`), add `F:\flutter\bin` to user PATH, then:
Run: `flutter doctor --web` — Expected: web toolchain OK (Chrome detected or installable). Android toolchain is OUT OF SCOPE for this plan.
Also: `git init` in project root if absent; write `.gitignore` (Flutter `build/`, `.dart_tool/`, `wrangler.lock`, `.dev.vars`, `node_modules/`).

- [ ] **Step 2: Create Flutter web app**

Run: `flutter create --platforms=web app` in project root — Expected: `app/` generated.
Run: `cd app && flutter test` — Expected: PASS (default counter test may be removed/kept; suite green).

- [ ] **Step 3: Scaffold Worker**

Create `worker/wrangler.toml`: `name = "routine-worker"`, `main = "src/index.ts"`, `compatibility_date`, `[[d1_databases]] binding = "DB"`, `[[queues.producers]] binding = "SUMMARIZE_QUEUE"`, queue = `summarize`, `[[kv_namespaces]] binding = "CACHE"` (created via `wrangler kv namespace create CACHE`).
Create `worker/src/index.ts` with a `GET /api/health` route returning `{ ok: true }` and an exported default fetch handler.
Create `worker/src/env.ts` with the `Env` type exactly as in Interfaces.

- [ ] **Step 4: Test harness**

Install `vitest` + `@cloudflare/vitest-pool-workers` in `worker/`; `vitest.config.ts` uses the workers pool with `miniflare` bindings for DB/queue.
Write `worker/test/health.test.ts`: asserts `GET /api/health` → 200 `{ ok: true }`.

- [ ] **Step 5: Run both suites**

Run: `npx vitest run` (in `worker/`) — Expected: PASS.
Run: `flutter test` (in `app/`) — Expected: PASS.

- [ ] **Step 6: Regenerate graph**

Run: `graphify . --code-only` — Expected: `graphify-out/graph.json` created with nodes.

- [ ] **Step 7: Commit**

```bash
git add -A && git commit -m "chore: scaffold flutter web app and cloudflare worker with test harness"
```

---

### Task 2: D1 schema + typed query layer

**Files:**
- Create: `worker/migrations/0001_init.sql`, `worker/src/db/queries.ts`
- Test: `worker/test/tasks_db.test.ts`

**Interfaces:**
- Produces: tables per spec §3 (Phase A subset) and query functions:
  - `insertTask(env, draft: TaskDraft): Promise<Task>`
  - `listTasks(env): Promise<Task[]>`, `getTask(env, id): Promise<Task | null>`
  - `patchTask(env, id, patch: Partial<Task>): Promise<Task>`, `deleteTask(env, id): Promise<void>`
  - `insertRoutine(env, r: NewRoutine): Promise<Routine>`, `setRoutineStatus(env, id, status): Promise<void>`
  - `insertDocumentFact(env, doc: DocFact): Promise<void>`, `getDocsForTasks(env, taskIds): Promise<DocFact[]>`
  - `insertReplanFeedback(env, f: { blockId: string; reason: string }): Promise<void>`
  - `Task` fields exactly: `id, title, description, type ('obligation'|'hobby'), source ('manual'|'education'|'work'), weight (1-5|null), estHoursPerWeek, estMinutesPerDay, deadline (ISO|null), acceptanceCriteria (string|null), proofType (string|null), verificationMode ('full'|'acknowledge'), createdAt`.

- [ ] **Step 1: Write the failing migration test**

`worker/test/tasks_db.test.ts`: insert a task draft via `insertTask`, read it via `listTasks`, assert every field round-trips; `patchTask` changes `weight` to 3; `deleteTask` removes it.

- [ ] **Step 2: Run test → FAIL** (functions don't exist): `npx vitest run test/tasks_db.test.ts`

- [ ] **Step 3: Write `0001_init.sql`**

Tables: `profiles`, `tasks`, `task_documents`, `routines` (`version INTEGER`, `status TEXT CHECK IN ('draft','active','superseded')`, `generated_from TEXT` JSON), `schedule_blocks` (`routine_id, task_id, day_of_week INTEGER, start_time TEXT 'HH:MM', end_time TEXT 'HH:MM', kind`), `fixed_events`, `replan_feedback`. FKs + indexes on `tasks(type)`, `schedule_blocks(routine_id)`. `routines.version` unique per creation (monotonic: `MAX(version)+1` at insert).

- [ ] **Step 4: Implement `queries.ts`** with the exact signatures above (parameterized SQL only — no string interpolation of user input).

- [ ] **Step 5: Run test → PASS**, then commit: `feat: d1 schema and typed query layer for phase a`

---

### Task 3: Middleware — CORS + Google auth + sessions

**Files:**
- Create: `worker/src/middleware/auth.ts`
- Test: `worker/test/auth.test.ts`, `worker/test/cors.test.ts`

**Interfaces:**
- Produces:
  - `verifyGoogleIdToken(idToken: string, env: Env): Promise<GoogleProfile>` where `GoogleProfile = { sub: string; email: string; name?: string }` — throws `HttpError(401)` on invalid/expired/wrong-audience.
  - `issueSession(profile: GoogleProfile, env: Env): Promise<string>` — HS256 JWT, 7-day expiry, secret `env.SESSION_SECRET`.
  - `requireAuth(c: Context): Promise<Session>` — reads `Authorization: Bearer`, verifies session JWT, throws `HttpError(401)` on failure.
  - CORS: middleware applying `Access-Control-Allow-Origin: <echo request Origin if in allowlist (localhost ports + configured prod origin)>`, `Allow-Headers: Authorization, Content-Type`, `Allow-Methods: GET,POST,PATCH,DELETE,OPTIONS`; `OPTIONS` → 204 with headers.

- [ ] **Step 1: Write failing CORS tests**

Preflight: `OPTIONS /api/tasks` with `Origin: http://localhost:12345` → 204 + `access-control-allow-origin: http://localhost:12345`.
Actual: `GET /api/tasks` with that Origin → response carries the same header. Unknown origin (e.g. `https://evil.example`) → header absent.

- [ ] **Step 2: Write failing auth tests** (mock JWKS via injected fetch or local keypair):

Valid token (signed with current mock key, correct `aud`/`iss`/`exp`) → profile returned.
Expired token → `HttpError 401`. Wrong `aud` → 401.
**Key rotation (Review Focus 1):** verify with a JWKS containing only key A; then a token signed with new key B whose `kid` is absent from cached set → assert exactly ONE refetch, then success.
`requireAuth` with no/ malformed/ expired session JWT → 401.

- [ ] **Step 3: Run both test files → FAIL** (`npx vitest run test/auth.test.ts test/cors.test.ts`)

- [ ] **Step 4: Implement** — use `jose` (`createRemoteJWKSet` against `https://www.googleapis.com/oauth2/v3/certs`, in-isolate cache honoring `Cache-Control`, refetch-once on unknown `kid`); `issuer` must accept `accounts.google.com` and `https://accounts.google.com`; `audience = env.GOOGLE_CLIENT_ID`.
  *(Amended 2026-12-06, controller: the original text said `v1/certs` — wrong; the legacy endpoint serves a `{kid: jwk}` map that jose rejects with `JWKSInvalid`, so every live verification 401'd. Found by the live E2E run, fixed in `feda38a`.)*

- [ ] **Step 5: Run → PASS**; commit `feat: cors middleware and google id token verification with session issuance`

---

### Task 4: Flutter API client + login screen

**Files:**
- Create: `app/lib/core/api_client.dart`, `app/lib/core/session_store.dart`, `app/lib/core/theme.dart`, `app/lib/features/auth/login_screen.dart`
- Test: `app/test/api_client_test.dart`, `app/test/login_screen_test.dart`

**Interfaces:**
- Consumes: Task 3 endpoints (`POST /api/auth/session` will be added in this task's worker route: `{ id_token } → { session_token }`; router adds `requireAuth` to `/api/tasks` etc. in Task 5).
- Produces:
  - `class ApiClient { ApiClient({required String baseUrl, required http.Client http, required SessionStore store}); }` with `Future<T> _request<T>(String method, String path, {Object? body})` — attaches `Authorization`, on 401 clears session and throws `SessionExpiredException`.
  - `class SessionStore { Future<String?> read(); Future<void> write(String t); Future<void> clear(); }` (shared_preferences).
  - `Future<void> signInWithGoogle()` — `google_sign_in` plugin; returns ID token → `POST /api/auth/session` → store session token.
- **UI requirement: load `impeccable` + `ui-ux-pro-max` skills before writing `login_screen.dart` and `theme.dart`.**

- [ ] **Step 1: Add worker route** `POST /api/auth/session` (verify Google token → `issueSession`) + test: valid mocked token → 200 `{ session_token }`; invalid → 401. Run → PASS.
- [ ] **Step 2: Write failing `api_client_test.dart`** — mocked `http.Client`: attaches bearer token; 401 → `SessionExpiredException` + store cleared; parses `{ session_token }`.
- [ ] **Step 3: Run `flutter test test/api_client_test.dart` → FAIL**; implement `ApiClient` + `SessionStore`; Run → PASS.
- [ ] **Step 4: Build `login_screen.dart` + `theme.dart` per the two UI skills** (design tokens in `theme.dart`; login screen: brand header, Google sign-in button, loading/error states, responsive for desktop widths).
- [ ] **Step 5: Widget test `login_screen_test.dart`** — renders sign-in button; tapping calls `signInWithGoogle` (mocked); error state renders on `SessionExpiredException`.
- [ ] **Step 6: Run `flutter test` → PASS**; commit `feat: api client, session store, google login screen`

*Manual check (web):* `wrangler dev` + `flutter run -d chrome` → login completes, lands on empty tasks screen (placeholder OK).

---

### Task 5: Task CRUD — worker routes + Flutter task list/editor

**Files:**
- Create: `worker/src/routes/tasks.ts`, `app/lib/data/task_repository.dart`, `app/lib/features/tasks/tasks_screen.dart`, `app/lib/features/tasks/task_editor.dart`
- Test: `worker/test/tasks_routes.test.dart→.ts`, `app/test/tasks_screen_test.dart`

**Interfaces:**
- Consumes: `queries.ts` (Task 2), `requireAuth` (Task 3).
- Produces (REST, all `requireAuth`):
  - `GET /api/tasks → { tasks: Task[] }`
  - `POST /api/tasks` body `TaskDraft { title, description?, type, source?, estHoursPerWeek?, estMinutesPerDay?, deadline?, acceptanceCriteria?, proofType? } → 201 { task }`
  - `PATCH /api/tasks/:id` body partial → `{ task }`
  - `DELETE /api/tasks/:id → 204`
  - Flutter: `class TaskRepository { Future<List<Task>> fetchAll(); Future<Task> create(TaskDraft d); Future<Task> update(String id, TaskPatch p); Future<void> remove(String id); }` and `TasksScreen` (list grouped by type, empty state, FAB → `TaskEditor` dialog: title, type toggle, hours/week, minutes/day, deadline picker, acceptance-criteria field).

- [ ] **Step 1: Failing worker tests** — CRUD roundtrip with auth header; unauthenticated `GET /api/tasks` → 401; `POST` with empty title → 422. Run → FAIL.
- [ ] **Step 2: Implement routes** (zod validation on bodies; `HttpError` → JSON `{ error }` mapping in router). Run → PASS.
- [ ] **Step 3: Failing Flutter repository test** — mocked http: create → parses Task; server 422 → `ValidationException(message)`. Run → FAIL; implement → PASS.
- [ ] **Step 4: Build `TasksScreen`/`TaskEditor` with UI skills loaded**; widget test: renders 3 seeded tasks, opens editor, submit calls `create` with form values.
- [ ] **Step 5: `flutter test` + `npx vitest run` → PASS**; commit `feat: task crud endpoints and task management ui`

---

### Task 6: AI chokepoint — token bucket + NIM + cache

**Files:**
- Create: `worker/src/ai/gateway.ts`
- Test: `worker/test/gateway.test.ts`

**Interfaces:**
- Produces (the ONLY file allowed to call NIM):
  - `interface ChatMessage { role: 'system' | 'user' | 'assistant'; content: string }`
  - `interface ModelRequest { messages: ChatMessage[]; cacheKey?: string; model?: string; maxTokens?: number }`
  - `class RateLimitedError extends Error {}`
  - `async function callModel(req: ModelRequest, env: Env): Promise<string>` — flow: `cacheKey` hit in `env.CACHE` → return; **local token bucket (40 permits/60s window, in-isolate Map, reject → `RateLimitedError`, NO internal retry)** → `fetch(env.AI_GATEWAY_URL ?? 'https://integrate.api.nvidia.com/v1/chat/completions', { headers: { Authorization: Bearer env.NIM_API_KEY, ...(env.AI_GATEWAY_URL ? { 'cf-aig-byok': ... } : {}) }, body })` → on upstream 429 throw `RateLimitedError` (no retry) → success body cached under `cacheKey` (TTL from `cf-aig-cache-ttl` in prod / 300s locally) → return content string.

- [ ] **Step 1: Failing tests** — (a) 40 sequential calls succeed, 41st within window throws `RateLimitedError` and upstream fetch count == 40 (Review Focus 3); (b) second identical `cacheKey` → upstream fetch count stays 1; (c) upstream 429 → `RateLimitedError`, exactly 1 upstream attempt (no internal retry).
- [ ] **Step 2: Run → FAIL**; implement bucket as module-level `Map<number, number[]>` windowing by epoch-minute, sized 40.
- [ ] **Step 3: Run → PASS**; commit `feat: single rate-limited nim chokepoint with response cache`

---

### Task 7: Document intake — client extraction + summarize queue

**Files:**
- Create: `worker/src/routes/documents.ts`, `worker/src/queue/summarize.ts`, `app/lib/data/document_uploader.dart`, `app/lib/features/tasks/attach_document_sheet.dart`
- Test: `worker/test/summarize.test.ts`

**Interfaces:**
- Consumes: `callModel` (Task 6 — tests `vi.mock` the gateway module), `insertDocumentFact` (Task 2).
- Produces:
  - `POST /api/tasks/:id/documents` body `{ filename, text }` → `202 { documentId, status: 'pending' }` — inserts `task_documents(status='pending')`, enqueues `{ documentId, taskId, filename, text }`. **Worker never parses files — text only.**
  - Queue consumer `summarize.ts`: exactly ONE `callModel` call producing `{ summary: string, facts: { weight?, hours?, deadlines?: string[], topics: string[] } }` (zod-validated) → `status='cached'`; on failure after 3 delivery attempts → `status='failed', error TEXT`.
  - Flutter: `DocumentUploader.extractAndUpload(File file, String taskId)` — file_picker → **syncfusion_flutter_pdf** text extraction client-side → POST text. `attach_document_sheet`: pick file, show progress, show per-task document chips (cached/failed/pending).

- [ ] **Step 1: Failing queue test** — enqueue doc; run queue; `vi.mock`ed `callModel` returns facts JSON → row `cached` with stored summary. Then: mock throws → advance delivery attempts → row `failed` with error (Review Focus 5). Run → FAIL.
- [ ] **Step 2: Implement route + consumer** (3 attempts via queue retry settings; zod facts schema). Run → PASS.
- [ ] **Step 3: Flutter uploader unit test** (mock extractor + http) → FAIL → implement → PASS.
- [ ] **Step 4: Attach sheet UI with UI skills**; widget test: picking file triggers extract+POST; failed chip shows retry affordance (retry = re-POST same text, idempotent by filename hash).
- [ ] **Step 5: Full suites → PASS**; commit `feat: client-side pdf extraction with queued ai summarization`

---

### Task 8: Generation endpoint — clarifying questions + schema validation

**Files:**
- Create: `worker/src/routes/routines.ts`, `worker/src/ai/prompts.ts`
- Test: `worker/test/generate.test.ts`

**Interfaces:**
- Consumes: `callModel` (6), `insertRoutine`/`getDocsForTasks`/`insertReplanFeedback` (2), `validateRoutine` (9 — call it after parse; if Task 9 not yet merged, inline minimal overlap check and refactor in Task 9).
- Produces:
  - `POST /api/routines/generate` → `200 { routineId, version, status: 'draft' | 'needs_questions', questions?: string[], violations: Violation[] }`
  - `POST /api/routines/:id/regenerate` → same shape; new `version`, old routine untouched.
  - `POST /api/routines/:id/accept → 204` (status `active`; previous active → `superseded`).
  - `POST /api/routines/:id/blocks/:blockId/unrealistic` body `{ reason }` → `202` — inserts `replan_feedback` row.
  - Prompt contract (`prompts.ts`): system prompt embeds (1) structured facts from `task_documents`/task rows — NEVER raw file text, (2) fixed events + commute buffers, (3) user restrictions from `profiles.settings`, (4) last N `replan_feedback` reasons, (5) available-hours window; **one** pre-generation sufficiency check prompt → either `{ questions: string[] }` (max 1 round) or `{ blocks: [{ taskId, day, start, end, kind }] }`.
  - zod `RoutineDraft` schema: `blocks[]` with `day ∈ 0..6`, `start/end` `HH:MM`, `kind ∈ fixed|flexible`, `taskId` must exist in input task set.

- [ ] **Step 1: Failing tests** (all with mocked `callModel`):
  (a) mock returns valid blocks JSON → 200 `draft`, row in `d1.routines`, blocks in `schedule_blocks`, `violations` computed.
  (b) mock returns `{ questions }` → 200 `needs_questions`, NO routine row.
  (c) mock returns invalid JSON twice → **exactly 2** `callModel` invocations, 422 `{ error: 'generation_failed' }` (Review Focus 2).
  (d) `regenerate` → new version = old+1, old row still readable.
  (e) `accept` → active; second accept → first becomes `superseded`.
  (f) `unrealistic` → `replan_feedback` row exists.
- [ ] **Step 2: Run → FAIL**; implement prompts + route (repair = single re-call with "output valid JSON matching schema" appended; then stop).
- [ ] **Step 3: Run → PASS**; commit `feat: routine generation with single-round clarifying questions and versioned drafts`

---

### Task 9: Deterministic validation rules

**Files:**
- Create: `worker/src/validate/rules.ts`
- Test: `worker/test/rules.test.ts`

**Interfaces:**
- Produces: `validateRoutine(blocks: ScheduleBlock[], fixed: FixedEvent[], tasks: Task[], settings: UserSettings): Violation[]`
  - `Violation = { rule: 'overlap' | 'fixed_collision' | 'capacity' | 'deadline' | 'orphan'; blockId: string; message: string }`
  - `UserSettings = { availableHoursStart: string; availableHoursEnd: string }` (HH:MM, from `profiles.settings`)
  - Rules: overlapping flexible blocks same day; block intersecting a fixed event (or its `buffer_before/after`); sum of block minutes per day exceeding available window (minus fixed events); task with `deadline` scheduled after deadline date; block whose `task_id` no longer exists.
  - Empty input → `[]`. Pure function — no I/O.

- [ ] **Step 1: Failing tests** — one test per rule with exact fixtures (e.g. two blocks 09:00–10:00 & 09:30–11:00 day 1 → exactly one `overlap` violation naming the second block; capacity fixture where 07:00–23:00 window with 17h of blocks → `capacity`); plus happy-path → `[]`. Run → FAIL.
- [ ] **Step 2: Implement** (sort by day/start, single sweep — O(n log n)); Run → PASS.
- [ ] **Step 3: Commit** `feat: deterministic routine validation rules`

---

### Task 10: Bounded fixer loop

**Files:**
- Create: `worker/src/validate/fixer.ts`
- Test: `worker/test/fixer.test.ts`

**Interfaces:**
- Consumes: `validateRoutine` (9), `callModel` (6).
- Produces: `runValidationLoop(blocks, fixed, tasks, settings, env): Promise<{ blocks: ScheduleBlock[]; residual: Violation[]; iterations: number }>`
  - Loop: validate → clean? return. Else `callModel` with violations + context asking for a JSON patch `{ moves: [{ blockId, day?, start?, end? }], drops: [blockId] }` → apply → re-validate.
  - **Hard stop at `iterations === 3`** → return current blocks + `residual` (graceful degradation — spec §6: surface to user, never loop forever, never silently accept).

- [ ] **Step 1: Failing tests** — (a) converging mock (fixes on iter 1) → `iterations: 1`, `residual: []`, exactly 1 `callModel`; (b) never-converging mock → **exactly 3** `callModel` calls, `residual` non-empty, function returns (does not hang); (c) already-valid input → `iterations: 0`, **zero** `callModel` calls.
- [ ] **Step 2: Run → FAIL**; implement with a `for (let i = 0; i < 3; i++)` — no `while`.
- [ ] **Step 3: Run → PASS**; commit `feat: validation fixer loop hard-capped at three iterations`

---

### Task 11: Routine review UI (web)

**Files:**
- Create: `app/lib/features/routine/routine_review_screen.dart`, `week_calendar.dart`, `violations_panel.dart`, `app/lib/features/settings/settings_screen.dart`, `app/lib/data/routine_repository.dart`
- Test: `app/test/routine_review_test.dart`

**Interfaces:**
- Consumes: Task 8 endpoints; `Violation` shape (mirror in Dart: `rule/blockId/message`).
- Produces: `RoutineRepository { Future<GenerateResult> generate(); Future<GenerateResult> regenerate(String id); Future<void> accept(String id); Future<void> reportUnrealistic(String id, String blockId, String reason); }`
  - `RoutineReviewScreen`: week grid (Mon–Sun × available-hours window), draft blocks colored by task type, header actions `[Accept] [Regenerate]`, per-block overflow menu → "This block was unrealistic…" (reason dialog → `reportUnrealistic`), `ViolationsPanel` listing residual violations with the fixer's suggestions when `residual` non-empty (spec §6 degradation UX).
  - `SettingsScreen`: edit `availableHoursStart/End` → saved to `profiles.settings` (add `GET/PUT /api/settings` worker route + test in this task).
  - **UI skills `impeccable` + `ui-ux-pro-max` REQUIRED before writing these files.**

- [ ] **Step 1: Worker settings route** — `GET/PUT /api/settings` with zod `{ availableHoursStart, availableHoursEnd }` HH:MM; failing test → implement → PASS.
- [ ] **Step 2: Failing `routine_repository_test.dart`** — mocked http for generate/regenerate/accept/unrealistic shapes → FAIL → implement → PASS.
- [ ] **Step 3: Build screens per UI skills**; widget tests: (a) draft renders 3 blocks on correct days; (b) Accept calls `accept` and transitions to active state; (c) `residual` violations render in panel with messages; (d) unrealistic flow posts reason.
- [ ] **Step 4: `flutter test` → PASS**; commit `feat: routine review calendar with accept regenerate and unrealistic reporting`

---

### Task 12: Local web end-to-end verification

**Files:**
- Create: `docs/checklists/2026-12-03-phase-a-local-web.md`

**Interfaces:**
- Consumes: everything. Produces: signed-off checklist proving Phase A works locally on web.

- [ ] **Step 1: Configuration** — copy `.dev.vars.example` → `.dev.vars` with real `NIM_API_KEY`, `SESSION_SECRET`, `GOOGLE_CLIENT_ID` (Google Cloud console: OAuth client ID, type Web, authorized origin `http://localhost:8787` + Flutter dev origin; note: Flutter `google_sign_in` web needs the same client ID in `app/web/index.html` config). **Manual step — document exact console clicks in the checklist.**
- [ ] **Step 2: Boot both servers** — `npx wrangler dev` (worker, port 8787) + `flutter run -d chrome` (web, port rendering to the worker via configured `baseUrl`).
- [ ] **Step 3: Execute checklist** — Google login → create 3 tasks (one with a real PDF attached) → wait for doc chip `cached` → Generate → answer one clarifying round → draft calendar renders → violations panel shows/clears → Accept → Regenerate (verify version bump) → report a block unrealistic → reason appears in next generation. Attach observed NIM call counts (should be ≤ 4 per generation).
- [ ] **Step 4: Full suites + graph refresh** — `npx vitest run`, `flutter test`, `graphify update .` — all green.
- [ ] **Step 5: Commit** `test: phase a local web verification checklist (signed)`

---

## Out of Scope (later plans)

Delta/offline sync + Drift mirror (Plan 2), Android alarms + FCM (Plan 3), proof gating (Plan 4), scraping + hobbies (Plan 5), disruption patches (§5 spec — rides with Plan 2/3), Cloudflare production deploy (after local web + local mobile verification, per user's sequence), iOS.

## Self-Review Notes

- **Spec coverage (Phase A):** §3 Phase A tables → T2; §4 intake/generation/questions/accept → T5/T6/T8/T11; §5 feedback capture (`replan_feedback` write) → T8 (full disruption patch deferred, listed out-of-scope); §6 validator+fixer → T9/T10; §2 chokepoint/10ms/no-parsing → T6/T7; auth → T3/T4. Gaps closed: settings route folded into T11; graph upkeep folded into T1/T12.
- **Type consistency:** `Violation`, `Task`, `ModelRequest`, `GenerateResult` defined once (T2/T7/T8) and referenced thereafter.
- **Proportion:** bodies appear only where undeterminable (bucket windowing, JWKS refetch-once, prompt contract); everything else is signature + test.
