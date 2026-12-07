# Design — Next.js pivot + Phase B backend

**Date:** 2026-12-07 · **Status:** UI approved (user), backend prep started
**Supersedes (client half of):** `2026-12-03-context-routine-creator-design.md` (worker architecture unchanged and remains binding)
**Approved UI:** `docs/designs/2026-12-06-nextjs-ui-mockup.html` (mockup v2, dark console)

## 1. Decisions

| Decision | Value |
|---|---|
| Client | **Next.js (App Router) web now**; React Native later (user: "Next.js now + React Native later") |
| Worker | Unchanged core (auth, tasks, routines, documents, settings, generation, fixer) + the additions below |
| Database | **Local D1** stays the store (no cloud until deploy phase) |
| Testing | **Important tests only** (user directive, restated) — critical paths, no coverage chasing |
| UI status | **Approved** — build to the mockup, no redesign |

## 2. Client (Next.js)

- Tailwind v4 + CSS-variable tokens ported from the mockup (dark default, light theme, `html.light` overrides), Geist/Geist Mono, standard breakpoints (sm 640 / lg 1024).
- Screens: **Routine** (week grid, drag + border-resize at 15-min resolution), **Daily** (AI milestones, ticks, proof docs), **Tasks** (CRUD, edit dialog, paperclip documents, quick-add), **Off-timings** (multi-frame CRUD), **Account**.
- **AI chat pane**: talks to `POST /api/chat`; **model selector** (dropdown in the chat header) sends `model` with each request.
- Hard constraints carried over: **the client never calls NIM** — every model call goes through the worker's single rate-limited gateway (40 RPM); PDF/asset extraction stays client-side (nothing parses documents in the Worker).

## 3. Backend additions (the "backend prep")

### 3.1 Chat with tools — `POST /api/chat` (new)

The AI gets **all user capabilities as tools** (spec: "the AI can make changes to the routine such that all user capabilities are available to the AI"):

| Group | Tools |
|---|---|
| Routine | `move_block(blockId, day, startTime)` — 15-min snap, push-down on collision, wrap to next day's first open time (server mirror of the UI rules); `resize_block(blockId, startTime?, endTime?)` — 15-min steps, neighbour clamps, 07:00–23:00 bounds, min 15 min; `regenerate_routine()`, `accept_routine()` (the chat-command flows from the approved UI) |
| Tasks | `create_task`, `update_task`, `delete_task` (document attach remains client-side — extraction never runs in the Worker) |
| Off-timings | `create_offtime`, `update_offtime`, `delete_offtime` |
| Daily | `tick_milestone(milestoneId, done)` |
| Settings | `update_available_hours(from, to)` |

- **Context injected per request**: tasks + document summaries, routine blocks with ids, off-time frames, today's milestones, settings, last replan feedback — reused from the generation context builder.
- **Bounded by construction**: max **4 tool rounds** per chat request (spec: no unbounded AI loops); every model call passes the gateway chokepoint.
- **Prompt-injection fencing**: tool results and document content are passed as fenced data, never instructions (spec constraint).
- **Vision**: when the request carries images (base64, capped size/count), the call is routed to the VL model regardless of the selected text model.
- Response: `{ reply, changes: [...] }` — the client re-fetches routine/tasks after `changes` is non-empty.

### 3.2 Model registry + selector

- Code-level **allowlist** `REGISTRY = [{ id, label, kind: 'text' | 'vision' }]`; an unknown `model` → 422. No free-form model strings reach NIM.
- Default = bake-off winner (§5); incumbent `nvidia/nemotron-3-ultra-550b-a55b` until then.
- Vision slot: `nvidia/nemotron-3.5-super-vl-120b-a12b` (confirmed available on the account's endpoint).
- User preference persisted in `profiles.settings` (`{ availableHours, model }`), read/written via the existing settings route (extended).

### 3.3 Off-timings routes (closes the recorded spec-vs-plan gap)

`GET/POST /api/offtimes`, `PATCH/DELETE /api/offtimes/:id` — auth-guarded, validated (recurring rule, time windows, collision sanity). Uses the existing `fixed_events` table.

### 3.4 Daily milestones

- **Migration `0003_milestones.sql`**: `milestones (id, task_id NULL, day, title, due_time, source, done, created_at)` + `milestone_documents` (mirrors `task_documents`; client-side extraction pipeline reused for proof docs).
- Routes: `GET /api/milestones?day=`, `PATCH /api/milestones/:id` (tick), `POST/GET /api/milestones/:id/documents` (202 pattern like task documents).
- **AI generation**: `POST /api/milestones/generate` — one bounded gateway call deriving today's milestones from available context (acceptance criteria, document summaries, deadlines, routine block times) with provenance per milestone (the `from …` line in the UI). Invoked on first Daily open of the day when none exist for today.

### 3.5 Generation route

- Accepts optional `model` (allowlist §3.2). No other behavior change.

## 4. Data model

- `0003_milestones.sql` — as §3.4. `profiles.settings` extended (JSON — no migration). `fixed_events`/`tasks`/`routines`/`task_documents` unchanged.

## 5. Model bake-off (empirical, user-mandated)

- **Text candidates** (all confirmed on `integrate.api.nvidia.com`): `nemotron-3-ultra-550b-a55b` (incumbent), `nemotron-3.5-lightning-30b-a3b`, `nemotron-3-nano-omni-30b-a3b-reasoning`, `google/gemma-3-12b-it`, `mistralai/mistral-large-4-1t-a52b`, `z-ai/glm-5.3-flash` (± `kimi-k3.1-pro`, `minimax-m3.1-flash` if budget allows).
- **Harness**: run the *real* generation prompt with the E2E context (3 tasks, 1 doc summary, off-times, settings) per model ×2, plus one chat turn and one document-summarize smoke. Score: JSON parses → validator passes → constraint adherence (hour budgets, deadline, off-time collisions) → latency/tokens. Winner becomes the default.
- **Vision check**: `nemotron-3.5-super-vl-120b-a12b` answers a real image query (test image) — gates the VL slot.
- Output: `docs/designs/…bake-off-report` (results table) + registry default update.

**Outcome (2026-12-07, real NIM run — `docs/designs/2026-12-07-model-bakeoff.md`):**
- Winner: `nvidia/nemotron-3-ultra-550b-a55b` (2/2 passed, median 73.4 s) over `nvidia/nemotron-3.5-lightning-30b-a3b` (2/2, median 81.9 s — tie broken on latency); `nemotron-3-nano-omni-30b-a3b-reasoning` 1/2 (fixed-event overlap in run 1); `google/gemma-3-12b-it` 0/2 (chat route 404s though listed in `/v1/models`); `mistralai/mistral-large-4-1t-a52b` 0/2 and `z-ai/glm-5.3-flash` 0/2 (both timed out at 300 s on the real prompt; glm also times out on a trivial prompt).
- Vision slot **confirmed**: `nvidia/nemotron-3.5-super-vl-120b-a12b` described the deterministic 64×64 red test PNG in 1.95 s ("…bright red color…").
- The winner is the incumbent, so `DEFAULT_MODEL` in `worker/src/ai/gateway.ts` is unchanged (already `nvidia/nemotron-3-ultra-550b-a55b`).

**Registry amendment — nemotron-only (Task 6.5, user-approved 2026-12-07):**
- **Candidate list after the amendment (5):** `nvidia/nemotron-3-ultra-550b-a55b` (text, **remains the default** — bake-off winner), `nvidia/nemotron-3.5-lightning-30b-a3b` (text), `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` (text), `nvidia/nemotron-3.5-bolt-e4b` (text, **added** — active on the account and previously missing from the registry), `nvidia/nemotron-3.5-super-vl-120b-a12b` (vision, unchanged).
- **Dead entries removed:** `google/gemma-3-12b-it` (chat route 404 ×2 on live probe), `mistralai/mistral-large-4-1t-a52b` and `z-ai/glm-5.3-flash` (300 s timeout ×2 each on a trivial prompt). All three are non-nemotron.
- **Probe date:** 2026-12-07 (`GET /v1/models` → 9 nemotron models, each general-purpose nemotron chat model test-called and responding; evidence in the session ledger's 2026-12-07 nemotron probe entry; addendum in `docs/designs/2026-12-07-model-bakeoff.md`).
- `DEFAULT_MODEL_ID` stays `nvidia/nemotron-3-ultra-550b-a55b` — no logic change beyond the candidate set.

## 6. Testing doctrine — important tests only

New unit tests limited to: chat route (mocked gateway: bounded tool loop, allowlist rejection, fencing), milestones routes, off-timings routes, model preference round-trip. Existing 99 tests stay green. No coverage targets, no mock gold-plating.

## 7. Out of scope

React Native client, cloud deployment, scraping/hobbies (later phases per original build order).
