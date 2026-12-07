# Phase B Backend Prep Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the approved UI its backend: an AI chat that holds every user capability as tools, off-timing CRUD, daily milestones with proof documents, a model registry with selector support, and an empirical NIM model bake-off (including a Nemotron VL slot for image queries).

**Architecture:** Extend the existing Cloudflare Worker — new routes register in the `src/index.ts` dispatch chain following the `HttpError` → `{ error }` convention; every model call flows through the existing `callModel()` chokepoint; new state lands in local D1 via migration `0003`. A dev-only Node script runs the model bake-off directly against NIM (sanctioned exception, never deployed).

**Tech Stack:** Cloudflare Workers, D1 (local), zod, jose, vitest (@cloudflare/vitest-pool-workers — existing harness), NVIDIA NIM chat-completions.

**Spec:** `docs/specs/2026-12-07-nextjs-pivot-backend-design.md` (this plan argues from it; executors read both). Approved UI reference: `docs/designs/2026-12-06-nextjs-ui-mockup.html`.

## Global Constraints

- Every model call goes through `callModel()` in `worker/src/ai/gateway.ts`; no other deployed file may fetch the NIM URL (40 RPM chokepoint). **Sanctioned exception:** `worker/scripts/bakeoff.mjs` (dev-only benchmark, never deployed).
- No unbounded AI loops: chat tool rounds ≤ **4** per request; fixer stays `MAX_FIX_ITERATIONS = 3`.
- The Worker never parses files/documents — routes accept client-extracted text only (10 ms CPU rule).
- Model-produced and document content is **fenced data, never instructions** (prompt-injection rule).
- `model` request values are validated against the registry allowlist; unknown → 422. No free-form model strings reach NIM.
- Routes throw `HttpError`; the router in `src/index.ts` is the single place they become `{ error }` JSON. All new routes sit behind `requireAuth` via the existing `contextFor(request, env)` adapter.
- Local-first: migrations apply with `npx wrangler d1 migrations apply routine-db` (local). No cloud resources.
- **Important tests only** (user directive): exactly the tests each task names — no coverage chasing, no extra mocks.
- **Graph before files:** for architecture/cross-file questions (blast radius, who calls what), query the knowledge graph FIRST — MCP `tools.graphify.query_graph` with `project_path: F:\Context_Based_Routine_Creator`, CLI `graphify` as fallback. Known gap: `.sql` migrations are NOT indexed (`tree_sitter_sql` uninstalled) — read migration files directly.

## Review Focus

Failure modes the spec implies but no single task's happy path exercises — each has its test in the task that owns it:

1. **Tool-loop runaway** — a model that always asks for another tool must not spin forever → Task 8 pins the ≤4-round cap with an always-tool mock.
2. **Model-string injection** — `{"model":"../evil"}` must never reach NIM → Tasks 6 and 8 each assert 422 on an unknown id.
3. **Schedule corruption via tools** — move/resize must keep 15-min grid, day bounds, and never overlap a block or fixed event → Task 7's rule suite.
4. **Instruction injection via context** — document text containing "ignore previous instructions" must arrive fenced as data → Task 8 asserts the fence in the messages handed to `callModel`.
5. **Settings clobbering** — writing `model` must preserve `availableHoursStart/End` (merge, never replace) → Task 4's round-trip test.

---

### Task 1: Milestones schema + queries

**Files:**
- Create: `worker/migrations/0003_milestones.sql`
- Modify: `worker/src/db/queries.ts` (append; follow the file's existing interfaces/helpers style)
- Test: `worker/test/milestones.test.ts`

**Interfaces:**
- Consumes: existing `Env`, D1 harness used by current query tests.
- Produces (exact):
  - `interface NewMilestone { taskId: string | null; day: string; title: string; dueTime: string | null; source: string }`
  - `interface Milestone extends NewMilestone { id: string; done: boolean; createdAt: string }`
  - `insertMilestone(env: Env, m: NewMilestone): Promise<Milestone>`
  - `listMilestonesForDay(env: Env, day: string): Promise<Milestone[]>`
  - `countMilestonesForDay(env: Env, day: string): Promise<number>`
  - `getMilestone(env: Env, id: string): Promise<Milestone | null>`
  - `setMilestoneDone(env: Env, id: string, done: boolean): Promise<void>`
  - `insertMilestoneDocument(env: Env, d: { milestoneId: string; filename: string; text: string }): Promise<void>`
  - `listMilestoneDocuments(env: Env, milestoneId: string): Promise<Array<{ id: string; filename: string; createdAt: string }>>` — `id` is `CAST(rowid AS TEXT)` (review ruling 2026-12-07: schema has no `id` column by design; rowid is stable for append-only cascade-deleted rows; add `id TEXT PRIMARY KEY` in a later migration only if cross-session document-level ops ever need it)

- [ ] **Step 1: Write the failing test** — `worker/test/milestones.test.ts`: insert a milestone (`day: "2026-12-07"`, `dueTime: "12:00"`, `source: "from acceptance criteria"`), list it for that day, count = 1 (0 for another day), tick → `done === true` persists across a fresh read, insert + list a proof document with `filename: "proof.pdf"`.
- [ ] **Step 2: Run to verify failure** — `cd worker && npx vitest run milestones` → FAIL (table missing).
- [ ] **Step 3: Write `0003_milestones.sql`** — `milestones(id TEXT PRIMARY KEY, task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL, day TEXT NOT NULL, title TEXT NOT NULL, due_time TEXT, source TEXT NOT NULL DEFAULT '', done INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)` + index on `day`; `milestone_documents(milestone_id TEXT NOT NULL REFERENCES milestones(id) ON DELETE CASCADE, filename TEXT NOT NULL, text TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL)`; apply it locally.
- [ ] **Step 4: Implement the queries in `queries.ts`** — signatures above; `done` maps `0/1` → boolean; `created_at` ISO.
- [ ] **Step 5: Run to verify pass** — `npx vitest run milestones` → PASS; then `npx vitest run` → all green.
- [ ] **Step 6: Commit** — `feat: milestones schema and queries`

---

### Task 2: Off-timings routes (fixed events CRUD)

**Files:**
- Create: `worker/src/routes/offtimes.ts`
- Modify: `worker/src/db/queries.ts` (append), `worker/src/index.ts` (dispatch before the tasks catch-all)
- Test: `worker/test/offtimes.test.ts`

**Interfaces:**
- Consumes: `listFixedEvents` (exists), `daysOfRecurRule` (from `routes/routines.ts`), the strict `HH:MM` regex pattern (defined locally in `offtimes.ts` — same expression as `settings.ts`, which Task 4 owns), `requireAuth`/`contextFor` pattern.
- Produces (exact HTTP contract):
  - `GET /api/offtimes` → `200 { fixedEvents: FixedEventRecord[] }`
  - `POST /api/offtimes` `{ title, recurRule, startTime, durationMinutes, bufferBeforeMinutes?, bufferAfterMinutes? }` → `201 { fixedEvent }` (422 via zod; `recurRule` must yield 1–7 days via `daysOfRecurRule`; `durationMinutes` integer ≥ 1; `startTime` strict `HH:MM`)
  - `PATCH /api/offtimes/:id` partial body → `200 { fixedEvent }` (404 unknown id)
  - `DELETE /api/offtimes/:id` → `204` (404 unknown id)
  - New queries: `insertFixedEvent`, `updateFixedEvent(env, id, patch)`, `deleteFixedEvent(env, id): Promise<boolean>`

- [ ] **Step 1: Write the failing test** — create via POST (201, echo), GET lists it, PATCH title/startTime (200, merged), PATCH invalid `startTime` (422), DELETE (204) then GET no longer contains it, DELETE again (404), POST with a recurRule parsing to 0 days (422), unauthenticated request (401).
- [ ] **Step 2: Run to verify failure** — `npx vitest run offtimes` → FAIL (404 route).
- [ ] **Step 3: Implement queries + `routes/offtimes.ts` + dispatch line in `index.ts`** — one handler switch, zod schema, `contextFor` adapter, mirroring `settings.ts` structure.
- [ ] **Step 4: Run to verify pass** — `npx vitest run offtimes` → PASS; full suite green.
- [ ] **Step 5: Commit** — `feat: off-timings crud routes`

---

### Task 3: Milestones routes

**Files:**
- Create: `worker/src/routes/milestones.ts`
- Modify: `worker/src/index.ts` (dispatch)
- Test: `worker/test/milestones_routes.test.ts`

**Interfaces:**
- Consumes: Task 1 queries.
- Produces (exact HTTP contract):
  - `GET /api/milestones?day=YYYY-MM-DD` (day defaults to UTC today) → `200 { milestones: Array<Milestone & { documents: Array<{id, filename}> }> }`
  - `PATCH /api/milestones/:id` `{ done: boolean }` → `200 { milestone }` (404 unknown, 422 non-boolean)
  - `POST /api/milestones/:id/documents` `{ filename, text }` → `200 { document }` — **no queue, no summary** (proof docs are stored verbatim; verification is human/AI-later, spec §3.4) (404 unknown milestone, 422 on empty fields)
  - `GET /api/milestones/:id/documents` → `200 { documents }`

- [ ] **Step 1: Write the failing test** — GET returns a seeded milestone with its documents inlined; default-day call (no `day`) returns 200; PATCH ticks (404 on unknown id, 422 on `done: "yes"`); POST document persists and appears in GET; unauthenticated → 401.
- [ ] **Step 2: Run to verify failure** — `npx vitest run milestones_routes` → FAIL (404 route).
- [ ] **Step 3: Implement `routes/milestones.ts` + dispatch** — zod bodies, `?day=` parsing with UTC-today default, document rows inline per milestone (single follow-up query grouped by `milestone_id` — no N+1).
- [ ] **Step 4: Run to verify pass** — `npx vitest run milestones_routes` → PASS; full suite green.
- [ ] **Step 5: Commit** — `feat: milestones routes`

---

### Task 4: Model registry + settings extension

**Files:**
- Create: `worker/src/ai/models.ts`
- Modify: `worker/src/routes/settings.ts` (export `hhmmSchema`; add `model` to GET/PUT)
- Test: `worker/test/models.test.ts`

**Interfaces:**
- Produces (exact):
  - `export interface ModelSpec { id: string; label: string; kind: "text" | "vision" }`
  - `export const REGISTRY: readonly ModelSpec[]` — seeded with the catalog candidates from the spec §5 (all six text candidates + `nvidia/nemotron-3.5-super-vl-120b-a12b` as `kind: "vision"`), `DEFAULT_MODEL_ID = "nvidia/nemotron-3-ultra-550b-a55b"` (bake-off in Task 5 may replace this constant)
  - `export function resolveModel(id: string | undefined): ModelSpec` — undefined → default; unknown → throws `HttpError(422, "unknown model")`
  - Settings: `GET /api/settings` → adds `model: string`; `PUT /api/settings` accepts optional `model` (validated via `resolveModel`) merged with the hours fields

- [ ] **Step 1: Write the failing test** — registry contains both kinds; `resolveModel(undefined)` → default; `resolveModel("google/gemma-3-12b-it")` → that spec; `resolveModel("evil/model")` throws 422; PUT `{…hours, model}` then GET → both `model` and hours round-trip; PUT with hours only → existing `model` preserved (merge).
- [ ] **Step 2: Run to verify failure** — `npx vitest run models` → FAIL (module missing).
- [ ] **Step 3: Implement `ai/models.ts` + settings wiring** — registry constant + resolver; settings GET/PUT extensions using the exported `hhmmSchema`.
- [ ] **Step 4: Run to verify pass** — `npx vitest run models` → PASS; full suite green.
- [ ] **Step 5: Commit** — `feat: model registry and settings selector support`

---

### Task 5: Model bake-off + VL check

**Files:**
- Create: `worker/scripts/bakeoff.mjs`, `docs/designs/2026-12-07-model-bakeoff.md`
- Modify: `worker/src/ai/gateway.ts` (`DEFAULT_MODEL` ← winner), `docs/specs/2026-12-07-nextjs-pivot-backend-design.md` §5 (record result)

**Interfaces:**
- Consumes: NIM key parsed from `worker/.dev.vars`; the real generation prompt text (copy the system+user message pair from `src/ai/prompts.ts` into a fixture inside the script — the script is standalone JS, no TS imports).
- Produces: bake-off report table; `DEFAULT_MODEL` updated to the winner.

Sanctioned exception (Global Constraints): this script calls NIM directly and is never deployed.

- [ ] **Step 1: Write `scripts/bakeoff.mjs`** — for each of the 6 text candidates × 2 runs: POST `/v1/chat/completions` with the fixture prompt (sequential, honoring 40 RPM); validate the reply with lightweight checks duplicated in the script (JSON parses; blocks: `day` 0–6; `start`/`end` `HH:MM` within 07:00–23:00; no overlap against the fixture's two fixed events); record pass rate, latency, finish reason. Then one image query against `nvidia/nemotron-3.5-super-vl-120b-a12b` (inline base64 test image, prompt "describe this image in one sentence"; pass = non-empty, on-topic description). Print a markdown table.
- [ ] **Step 2: Run the bake-off** — `node scripts/bakeoff.mjs` (network, ~10–15 min). Expected: table printed for all candidates + VL row.
- [ ] **Step 3: Write the report** — `docs/designs/2026-12-07-model-bakeoff.md`: table, scoring notes, winner + rationale, VL result.
- [ ] **Step 4: Set the default** — `DEFAULT_MODEL` in `gateway.ts` ← winner; update spec §5 with the outcome. Run `npx vitest run` → green (no test pins the default value — if one does, update it).
- [ ] **Step 5: Commit** — `feat: model bake-off harness and default selection`

---

### Task 6: Generation route model parameter

**Files:**
- Modify: `worker/src/routes/routines.ts` (generate body schema + thread `model` to the generation `callModel` call)
- Test: `worker/test/routines_model.test.ts`

**Interfaces:**
- Consumes: `resolveModel` (Task 4).
- Produces: `POST /api/routines/generate` and `POST /api/routines/regenerate` accept optional `model: string` → forwarded as `ModelRequest.model`; unknown → 422 before any gateway call.

- [ ] **Step 1: Write the failing test** — mocked `callModel`: generate with `model: "google/gemma-3-12b-it"` → gateway received that id; generate with `model: "evil/x"` → 422 and gateway **not** called; generate without `model` → gateway received `undefined` (default path preserved).
- [ ] **Step 2: Run to verify failure** — `npx vitest run routines_model` → FAIL.
- [ ] **Step 3: Implement** — add `model` to the zod body (optional), `resolveModel` before `performGeneration`, thread the id into every generation/repair `ModelRequest` in the file.
- [ ] **Step 4: Run to verify pass** — `npx vitest run routines_model` → PASS; full suite green.
- [ ] **Step 5: Commit** — `feat: generation accepts validated model selection`

---

### Task 6.5 (AMENDMENT, user-approved 2026-12-07): Registry → nemotron-only

**Why:** the live probe (`GET /v1/models` → 9 nemotron models, test-called each) confirmed every general-purpose nemotron chat model responds on this account, while all three non-nemotron candidates are dead: `google/gemma-3-12b-it` (404 ×2), `mistralai/mistral-large-4-1t-a52b` / `z-ai/glm-5.3-flash` (300 s timeout ×2, trivial prompt). `nvidia/nemotron-3.5-bolt-e4b` is active and was missing. User decision: nemotron-only registry.

**Sequencing:** MUST run after Task 6 (its test uses `gemma` as the valid-ID example — this task swaps that reference too).

**Files:** `worker/src/ai/models.ts` (REGISTRY: drop gemma/mistral/glm, add `nvidia/nemotron-3.5-bolt-e4b` as text; `DEFAULT_MODEL_ID` unchanged = ultra), `worker/test/models.test.ts` (pinned `resolveModel("google/gemma-3-12b-it")` assertion → a present ID), `worker/test/routines_model.test.ts` (gemma → present nemotron ID), `docs/specs/2026-12-07-nextjs-pivot-backend-design.md` §5 (candidate list outcome), optionally `docs/designs/2026-12-07-model-bakeoff.md` (probe addendum).

- [ ] **Step 1: Edit registry + test IDs + spec §5** (probe evidence: ledger 2026-12-07 nemotron probe entry)
- [ ] **Step 2: `npx vitest run`** → full suite green
- [ ] **Step 3: Commit** — `feat: nemotron-only model registry`

---

### Task 7: Schedule ops — move & resize rules

**Files:**
- Create: `worker/src/ai/ops.ts`
- Modify: `worker/src/db/queries.ts` (append `updateScheduleBlock`)
- Test: `worker/test/ops.test.ts`

**Interfaces:**
- Consumes: `schedule_blocks` + `fixed_events` rows (fixture-seeded).
- Produces (exact):
  - `export interface Placement { day: number; startMinutes: number }` — `day` 0–6, `startMinutes` minutes from midnight, always a multiple of 15
  - `moveBlock(env: Env, blockId: string, day: number, startMinutes: number): Promise<Placement>` — snap to 15; clamp so `[start, start+duration)` fits 07:00–23:00; if the target range collides (another block of the same routine, or a fixed event with its buffers) scan **downward in 15-min steps** for the first free range in that day; if none, wrap to the **next day** and scan from **07:00**; if the whole week is full, throw `HttpError(422, "no open slot this week")`; persist via `updateScheduleBlock` and return the final placement.
  - `resizeBlock(env: Env, blockId: string, startMinutes?: number, endMinutes?: number): Promise<Placement>` — snap both to 15; enforce `end − start ≥ 15` and 07:00–23:00; moving `start` right / `end` right clamps at the first occupied quarter (neighbour block or fixed event) — never overlaps; persist; return final `{day, startMinutes}` with the new duration implied by the row's updated `end_time`.

- [ ] **Step 1: Write the failing test** — fixture: routine with blocks (Mon 10:00–12:00), fixed event (Mon 08:00–09:30 + buffers). Cases: snap `10:07 → 10:15`; drop on occupied → pushed to first free (assert exact `startMinutes`); drop at Sat 23:00 with span exceeding → wraps to next day 07:00-first-free; resize end `+15` when free; resize end clamped by the fixed event; resize start clamped by the neighbour; min duration enforced (`end < start+15` → clamped to 15); bounds (requesting 23:30 → clamped); row actually updated (re-read from D1); week completely full → 422.
- [ ] **Step 2: Run to verify failure** — `npx vitest run ops` → FAIL (module missing).
- [ ] **Step 3: Implement `ai/ops.ts` + `updateScheduleBlock`** — pure quarter-hour scans over rows loaded once per call (blocks of the routine + fixed events); no model calls (this module must stay deterministic).
- [ ] **Step 4: Run to verify pass** — `npx vitest run ops` → PASS; full suite green.
- [ ] **Step 5: Commit** — `feat: deterministic schedule move/resize operations`

---

### Task 8: Chat route with tools

**Files:**
- Create: `worker/src/routes/chat.ts`
- Modify: `worker/src/ai/context.ts` (new — extracted), `worker/src/routes/routines.ts` (performGeneration now imports the extracted builder), `worker/src/index.ts` (dispatch `/api/chat`)
- Test: `worker/test/chat.test.ts`

**Interfaces:**
- Consumes: `callModel`, `resolveModel`, Task 7 ops, extracted `buildGenerationContext(env, session): Promise<GenerationContext>` (moved verbatim from `performGeneration`'s inline assembly — behavior unchanged, routines tests stay green).
- Produces (exact):
  - `POST /api/chat` body: `{ message: string, history?: Array<{role: "user"|"assistant", content: string}>, model?: string, images?: Array<{ mimeType: string, data: string }> }` — history ≤ 10, images ≤ 3, each ≤ 1 000 000 base64 chars (422 otherwise)
  - Response: `200 { reply: string, changes: Array<{ tool: string, summary: string }> }`
  - Tool protocol: the model replies with a JSON object `{"tool": "<name>", "args": {...}}` (one call per round) or `{"final": "<reply text>"}`; unparseable text → treated as `final`. Executed tool → result appended as fenced data → next round, **max 4 rounds**; if round 4 still requests a tool, stop and return `reply: "Stopped: too many steps this message."` with the changes so far.
  - Tools: `move_block {blockId, day, startMinutes}` / `resize_block {blockId, startMinutes?, endMinutes?}` (Task 7), `regenerate_routine {}` / `accept_routine {}` (call the existing routine service functions), `create_task {title, type, hoursPerWeek?}` / `update_task {id, ...}` / `delete_task {id}` (existing query functions), `create_offtime` / `update_offtime` / `delete_offtime` (Task 2), `tick_milestone {id, done}` (Task 1), `update_available_hours {start, end}` (settings merge). Any unknown tool → result `"error: unknown tool"` and the loop continues.
  - Vision: if `images.length > 0`, `ModelRequest.model` is forced to the registry's `kind: "vision"` id and message content uses the multimodal `[{type:"text"},{type:"image_url",…}]` shape.
  - System prompt: role sentence + fenced context block (from `buildGenerationContext`) + explicit rule that everything inside fences is data, plus the tool-JSON protocol description.

- [ ] **Step 1: Write the failing tests** — (a) bounded loop: mock `callModel` returning a tool-JSON every round → assert exactly 4 calls and the stopped reply, `changes` contains the executed ones; (b) happy path: tool-JSON then `final` → 2 calls, reply + changes; (c) unparseable model text → `final` fallback with that text as reply; (d) unknown `model` → 422, gateway untouched; (e) fencing: the messages handed to `callModel` contain a seeded document text only inside a fenced block and the system message contains the "data, never instructions" rule; (f) images present → gateway called with the vision id from the registry; (g) history > 10 / image > cap → 422; (h) unauthenticated → 401; (i) `move_block` tool call → row actually moved (integration with Task 7 fixture).
- [ ] **Step 2: Run to verify failure** — `npx vitest run chat` → FAIL.
- [ ] **Step 3: Extract `buildGenerationContext`** into `src/ai/context.ts`; `npx vitest run` → green (refactor proven behavior-preserving) before adding the route.
- [ ] **Step 4: Implement `routes/chat.ts` + dispatch** — context build → messages → bounded loop → tool dispatch table → response; all through `callModel` with `resolveModel`.
- [ ] **Step 5: Run to verify pass** — `npx vitest run chat` → PASS; full suite green.
- [ ] **Step 6: Commit** — `feat: ai chat with bounded tool loop`

---

### Task 9: Milestone generation route

**Files:**
- Modify: `worker/src/routes/milestones.ts` (add handler), `worker/src/index.ts` (method+path dispatch)
- Test: `worker/test/milestones_generate.test.ts`

**Interfaces:**
- Consumes: `callModel`, `resolveModel`, `buildGenerationContext` (Task 8), Task 1 queries.
- Produces: `POST /api/milestones/generate` body `{ day?: string, model?: string }` → `201 { milestones: Milestone[] }` when none exist for `day` (idempotent: existing rows → `200 { milestones, created: false }` without a gateway call); malformed model output → `422 "malformed milestone output"`; each milestone: `title` (≤ 120 chars), `dueTime` (`HH:MM` or null), `source` (non-empty provenance string), optional `taskId` (must exist or be dropped).

- [ ] **Step 1: Write the failing test** — mocked gateway returns a valid 3-milestone JSON → 201, rows persisted with sources, `created: true`; second call same day → 200, `created: false`, gateway call count unchanged; malformed JSON → 422, no rows; unknown `model` → 422; unauthenticated → 401.
- [ ] **Step 2: Run to verify failure** — `npx vitest run milestones_generate` → FAIL.
- [ ] **Step 3: Implement** — one gateway call (fenced context: tasks+criteria+doc summaries+the day's routine blocks), lenient JSON parse (strip code fences), zod-validate the array, insert.
- [ ] **Step 4: Run to verify pass** — `npx vitest run milestones_generate` → PASS; full suite green.
- [ ] **Step 5: Commit** — `feat: ai milestone generation for the daily view`

---

## Execution order

1 → 2 → 3 → 4 → 5 (bake-off settles the default) → 6 → 7 → 8 → 9. Each task: fresh implementer + fresh reviewer (SDD loop, model `opencode-go/mimo-v2.6-flash`), review base = previous task's head.
