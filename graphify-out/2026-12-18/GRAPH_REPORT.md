# Graph Report - Routinely  (2026-12-18)

## Corpus Check
- 156 files · ~144,111 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1478 nodes · 3134 edges · 79 communities (71 shown, 8 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 20 edges (avg confidence: 0.67)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `fb988ea7`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ClockPicker.tsx
- Context-Based Routine Creator — Design Spec
- GenerateCTA.tsx
- settings_routes.test.ts
- fixer.ts
- gateway.ts
- worker/package.json
- completion.ts
- File Structure
- tasks.ts
- prompts.ts
- settings.ts
- routines.ts
- chronotype.ts
- app/layout.tsx
- offtimes.test.ts
- 2. Execution checklist (brief Step 3)
- Env
- summarize.ts
- ops.test.ts
- generate.test.ts
- auth-provider.tsx
- README.md
- fixer_route.test.ts
- chat.ts
- Model bake-off — 2026-12-07 (spec §5)
- milestones_routes.test.ts
- bakeoff.mjs
- Review Focus
- middleware/auth.ts
- api-settings.ts
- Product
- route.ts
- BlockDialog.tsx
- tasks_db.test.ts
- TaskDialog.tsx
- summarize.test.ts
- chat.test.ts
- OfTimeDialog.tsx
- slots.ts
- Review Focus
- routine_read.test.ts
- offtimes.ts
- reflow.test.ts
- fixer.test.ts
- Design — Next.js pivot + Phase B backend
- HttpError
- submissions.test.ts
- index.ts
- devDependencies
- Project Rules — Context-Based Routine Creator
- milestones.ts
- ModelSelector.tsx
- 3. Backend additions (the "backend prep")
- Getting started
- Next.js Client Implementation Plan
- Phase B Backend Prep Implementation Plan
- queries.ts
- web/README.md
- apiRequest
- web/AGENTS.md
- milestones_generate.test.ts
- app/page.tsx
- chat-pane.test.tsx
- compilerOptions
- eslint.config.mjs
- routine-grid.test.tsx
- next.config.ts
- ref:stylesheet:web/app/globals.css
- WeekGrid.tsx
- api-chat.ts
- ref_node_assert
- routines_model.test.ts
- MilestoneList.tsx
- ChatPane.tsx
- login/layout.tsx
- tasks/page.tsx

## God Nodes (most connected - your core abstractions)
1. `Env` - 47 edges
2. `apiRequest()` - 38 edges
3. `runTool()` - 25 edges
4. `callModel()` - 24 edges
5. `issueSession()` - 21 edges
6. `HttpError` - 19 edges
7. `requireAuth()` - 19 edges
8. `WeekGrid()` - 17 edges
9. `compilerOptions` - 17 edges
10. `performGeneration()` - 17 edges

## Surprising Connections (you probably didn't know these)
- `createRoutineGridController()` --indirect_call--> `moveBlock()`  [INFERRED]
  web/components/routine/WeekGrid.tsx → worker/src/ai/ops.ts
- `createRoutineGridController()` --indirect_call--> `resizeBlock()`  [INFERRED]
  web/components/routine/WeekGrid.tsx → worker/src/ai/ops.ts
- `listMilestonesRange()` --calls--> `apiRequest()`  [EXTRACTED]
  web/lib/api-milestones.ts → web/lib/api.ts
- `AccountPage()` --calls--> `useAuth()`  [EXTRACTED]
  web/app/account/account-screen.tsx → web/lib/auth-provider.tsx
- `DailyPage()` --calls--> `useAuth()`  [EXTRACTED]
  web/app/daily/daily.tsx → web/lib/auth-provider.tsx

## Import Cycles
- 3-file cycle: `web/components/routine/DayColumn.tsx -> web/components/routine/RoutineBlock.tsx -> web/components/routine/WeekGrid.tsx -> web/components/routine/DayColumn.tsx`

## Communities (79 total, 8 thin omitted)

### Community 0 - "ClockPicker.tsx"
Cohesion: 0.13
Nodes (18): ClockDial(), ClockPicker(), ClockPickerProps, DialMode, formatTime12(), HOUR_LABELS, parseStartTime(), polar() (+10 more)

### Community 1 - "Context-Based Routine Creator — Design Spec"
Cohesion: 0.06
Nodes (30): 10. Hobby budgeting, 11. Rate-budget snapshot, 12. Phased build order (user-set), 13. Explicitly out of scope (for now), 14. Known risks, 1. Overview, 2. Decided architecture, 3. Data model (D1) (+22 more)

### Community 2 - "GenerateCTA.tsx"
Cohesion: 0.26
Nodes (11): GenerateCTA(), GenerateCTAProps, GenerationHandlers, routeGenerationResult(), QuestionsPanel(), QuestionsPanelProps, RoutineGridController, generateRoutine() (+3 more)

### Community 3 - "settings_routes.test.ts"
Cohesion: 0.27
Nodes (8): EMPTY_PROFILE, env, getSettings(), jsonHeaders(), putSettings(), SettingsBody, TestEnv, url()

### Community 4 - "fixer.ts"
Cohesion: 0.10
Nodes (28): ChatMessage, applyPatch(), blockIdSchema, buildFixMessages(), DAY_HELP, fenceSafe(), FixLoopResult, hhmmSchema (+20 more)

### Community 5 - "gateway.ts"
Cohesion: 0.21
Nodes (12): buckets, callModel(), DEFAULT_MODEL, DeltaCallback, fetchWithTimeout(), isAbortError(), ModelRequest, RateLimitedError (+4 more)

### Community 6 - "worker/package.json"
Cohesion: 0.10
Nodes (20): @cloudflare/vitest-plugin, @cloudflare/workers-types, jose, vitest, dependencies, jose, zod, devDependencies (+12 more)

### Community 7 - "completion.ts"
Cohesion: 0.17
Nodes (23): hhmm(), hourIsOff(), hourLabel(), useGridMetrics(), WeekGrid(), weekMasthead(), QuickAdd(), SchedulePicker() (+15 more)

### Community 8 - "File Structure"
Cohesion: 0.11
Nodes (18): File Structure, Global Constraints, Out of Scope (later plans), Phase A — Web Foundation & Routine Generation Implementation Plan, Review Focus, Self-Review Notes, Task 10: Bounded fixer loop, Task 11: Routine review UI (web) (+10 more)

### Community 9 - "tasks.ts"
Cohesion: 0.23
Nodes (15): deleteTask(), getTask(), listTasks(), patchTask(), toTask(), contextFor(), createBodySchema, createTask() (+7 more)

### Community 10 - "prompts.ts"
Cohesion: 0.13
Nodes (21): DAY_END, DAY_START, blockSchema, buildGenerationMessages(), buildSystemPrompt(), buildUserMessage(), DAY_HELP, fenceSafe() (+13 more)

### Community 11 - "settings.ts"
Cohesion: 0.16
Nodes (19): setProfileSettings(), Session, ToolContext, chronotypeSchema, contextFor(), dayEndSchema, getSettings(), handleSettings() (+11 more)

### Community 12 - "routines.ts"
Cohesion: 0.05
Nodes (97): availableHoursOf(), buildGenerationContext(), GenerationContext, REPLAN_FEEDBACK_LIMIT, toUserSettings(), BlockRow, BOARD_END, BOARD_START (+89 more)

### Community 13 - "chronotype.ts"
Cohesion: 0.07
Nodes (47): AccountController, AccountDeps, AccountPage(), AccountSnapshot, createAccountController(), INITIAL, initialsFor(), PROFILE (+39 more)

### Community 14 - "app/layout.tsx"
Cohesion: 0.11
Nodes (18): geistMono, geistSans, instrumentSerif, metadata, createRefreshController(), RefreshProvider(), RoutineRefresh, RoutineRefreshContext (+10 more)

### Community 15 - "offtimes.test.ts"
Cohesion: 0.22
Nodes (13): createOfftime(), deleteOfftime(), env, FixedEventBody, FixedEventListResponse, FixedEventResponse, getOfftimes(), jsonHeaders() (+5 more)

### Community 16 - "2. Execution checklist (brief Step 3)"
Cohesion: 0.13
Nodes (14): 0. Prerequisites status (what gates the run), 1. Configuration (brief Step 1) + boot (brief Step 2), 2. Execution checklist (brief Step 3), 3. Human-required interactions (controller/user), 4. Sign-off, A. Sign-in, B. Tasks — 3 tasks, one with a real PDF, C. Generate + one clarifying round (+6 more)

### Community 17 - "Env"
Cohesion: 0.07
Nodes (20): ref_cloudflare_test, GENERATION_TIMEOUT_MS, Env, env, baseEnv, ctx, BASE_TIME, env (+12 more)

### Community 18 - "summarize.ts"
Cohesion: 0.23
Nodes (12): getDocument(), insertDocumentFact(), markDocumentFailed(), recordDocumentAttempt(), queue(), extractJson(), factsSchema, handleSummarizeBatch() (+4 more)

### Community 19 - "ops.test.ts"
Cohesion: 0.27
Nodes (13): insertFixedEvent(), insertReplanFeedback(), insertRoutine(), insertScheduleBlocks(), insertTask(), seedEverything(), seedFixture(), seedTwoRoutineVersions() (+5 more)

### Community 20 - "generate.test.ts"
Cohesion: 0.16
Nodes (9): callModelMock, createTask(), env, jsonHeaders(), post(), PostResult, RoutineRow, TestEnv (+1 more)

### Community 21 - "auth-provider.tsx"
Cohesion: 0.10
Nodes (26): LoginPage(), AuthContext, AuthContextValue, AuthController, AuthProvider(), AuthStateSnapshot, base64UrlDecode(), createAuthState() (+18 more)

### Community 22 - "README.md"
Cohesion: 0.15
Nodes (12): Architecture, Deployment, Design notes, Documentation, Environment variables, Highlights, Project structure, Status (+4 more)

### Community 23 - "fixer_route.test.ts"
Cohesion: 0.13
Nodes (11): callModelMock, createTask(), env, FixerSnapshot, jsonHeaders(), post(), PostResult, RoutineRow (+3 more)

### Community 24 - "chat.ts"
Cohesion: 0.05
Nodes (49): clearAllUserData(), deleteAllRoutines(), toFixedEvent(), updateFixedEvent(), Action, actionFromRecord(), availableHoursSchema, BARE_DAY_LIST (+41 more)

### Community 25 - "Model bake-off — 2026-12-07 (spec §5)"
Cohesion: 0.18
Nodes (10): Addendum — live registry probe (2026-12-07, Task 6.5), Follow-up diagnostics on the three 0-run candidates, Method, Methodology correction (first, discarded run), Model bake-off — 2026-12-07 (spec §5), Results (real run output), Scoring notes, Vision check (+2 more)

### Community 26 - "milestones_routes.test.ts"
Cohesion: 0.20
Nodes (10): Milestone, NewMilestone, DocumentBody, env, ListResponse, MilestoneBody, request(), TestEnv (+2 more)

### Community 27 - "bakeoff.mjs"
Cohesion: 0.12
Nodes (22): ref_node_fs, ref_node_path, ref_node_url, ref_node_zlib, callNim(), crc32(), CRC_TABLE, DAY_MS() (+14 more)

### Community 28 - "Review Focus"
Cohesion: 0.18
Nodes (11): Review Focus, Task 1: Milestones schema + queries, Task 2: Off-timings routes (fixed events CRUD), Task 3: Milestones routes, Task 4: Model registry + settings extension, Task 5: Model bake-off + VL check, Task 6.5 (AMENDMENT, user-approved 2026-12-07): Registry → nemotron-only, Task 6: Generation route model parameter (+3 more)

### Community 29 - "middleware/auth.ts"
Cohesion: 0.16
Nodes (12): Context, getGoogleJwks(), GOOGLE_ISSUERS, GOOGLE_JWKS_URL, GoogleProfile, issueSession(), verifyGoogleIdToken(), handleAuthSession() (+4 more)

### Community 30 - "api-settings.ts"
Cohesion: 0.22
Nodes (9): GateState, ProfileGate(), ChatSettings, getSettings(), putSettings(), PutSettingsPatch, seen, SeenRequest (+1 more)

### Community 31 - "Product"
Cohesion: 0.18
Nodes (10): Accessibility & Inclusion, Capabilities and Constraints, Evidence on Hand, Operating Context, Platform, Positioning, Product, Product Principles (+2 more)

### Community 32 - "route.ts"
Cohesion: 0.33
Nodes (10): BODY_METHODS, DELETE(), GET(), HEAD(), PATCH(), POST(), proxy(), ProxyContext (+2 more)

### Community 33 - "BlockDialog.tsx"
Cohesion: 0.20
Nodes (12): BlockDialog(), hhmm(), parseHHMM(), RolloverDialog(), RolloverDialogProps, dateLabel(), ANSWER_MAX, COMMITMENT_TITLE_MAX (+4 more)

### Community 34 - "tasks_db.test.ts"
Cohesion: 0.24
Nodes (9): GenerationContext, DocFact, getDocsForTasks(), setRoutineStatus(), Task, TaskDraft, dbEnv, draft (+1 more)

### Community 35 - "TaskDialog.tsx"
Cohesion: 0.07
Nodes (40): instant, metadata, RoutinePage(), ConfirmDelete(), ConfirmDeleteProps, BASE_FIELDS, ORIGINAL, deadlineLabel() (+32 more)

### Community 36 - "summarize.test.ts"
Cohesion: 0.23
Nodes (11): callModelMock, createTask(), DocRow, env, getRow(), jsonHeaders(), postDocument(), PostResult (+3 more)

### Community 37 - "chat.test.ts"
Cohesion: 0.14
Nodes (11): callModelMock, Change, env, fixtureDraft, jsonHeaders(), post(), postRaw(), PostResult (+3 more)

### Community 38 - "OfTimeDialog.tsx"
Cohesion: 0.07
Nodes (46): byStartTime(), formatMinutes(), OffTimesPage(), weeklyMinutes(), instant, metadata, DAY_CHIP_LABELS, DayChips() (+38 more)

### Community 39 - "slots.ts"
Cohesion: 0.12
Nodes (30): bandTime(), DayColumn(), DayColumnProps, Header(), HOURS, OfftimeBand, BlockCallbacks, blockPlacement() (+22 more)

### Community 40 - "Review Focus"
Cohesion: 0.20
Nodes (10): Review Focus, Task 1: Worker — routine read + block save routes, Task 2: Web scaffold — tokens, API client, shell, Task 3: Auth — Google sign-in + route guard, Task 4: Tasks screen — CRUD, edit dialog, client-side documents, Task 5: Routine grid — render, drag, resize, persistence, Task 6: AI chat pane + model selector (+ worker `GET /api/models`), Task 7: Daily milestones screen (+2 more)

### Community 41 - "routine_read.test.ts"
Cohesion: 0.28
Nodes (7): draft, env, get(), HttpResult, patch(), TestEnv, url()

### Community 42 - "offtimes.ts"
Cohesion: 0.24
Nodes (15): deleteFixedEvent(), assertRecurRule(), contextFor(), createBodySchema, createEvent(), handleOfftimes(), hhmmSchema, listEvents() (+7 more)

### Community 43 - "reflow.test.ts"
Cohesion: 0.29
Nodes (6): applyWindow(), env, jsonHeaders(), putSettings(), TestEnv, url()

### Community 44 - "fixer.test.ts"
Cohesion: 0.22
Nodes (8): MAX_FIX_ITERATIONS, block(), callModelMock, env, FIXED, overlappingBlocks(), SETTINGS, TIGHT_SETTINGS

### Community 45 - "Design — Next.js pivot + Phase B backend"
Cohesion: 0.25
Nodes (7): 1. Decisions, 2. Client (Next.js), 4. Data model, 5. Model bake-off (empirical, user-mandated), 6. Testing doctrine — important tests only, 7. Out of scope, Design — Next.js pivot + Phase B backend

### Community 46 - "HttpError"
Cohesion: 0.16
Nodes (18): DEFAULT_MODEL_ID, DEFAULT_SPEC, ModelSpec, REGISTRY, resolveModel(), header(), HttpError, requireAuth() (+10 more)

### Community 47 - "submissions.test.ts"
Cohesion: 0.39
Nodes (6): env, headers(), listSubmissions(), putSubmission(), TestEnv, url()

### Community 48 - "index.ts"
Cohesion: 0.23
Nodes (16): insertPendingDocument(), listDocumentsForTask(), corsHeaders(), fetch(), isAllowedOrigin(), withCors(), contextFor(), createBodySchema (+8 more)

### Community 49 - "devDependencies"
Cohesion: 0.06
Nodes (33): eslint, eslint-config-next, next, react, react-dom, tailwindcss, @tailwindcss/turbopack, @types/node (+25 more)

### Community 50 - "Project Rules — Context-Based Routine Creator"
Cohesion: 0.33
Nodes (5): Graphify (token-saving protocol — MANDATORY), Hard constraints (from the spec), Project Rules — Context-Based Routine Creator, Source of truth, Subagent model policy (MANDATORY)

### Community 51 - "milestones.ts"
Cohesion: 0.11
Nodes (34): countMilestonesForDay(), getMilestone(), insertMilestone(), insertMilestoneDocument(), listMilestoneDocuments(), listMilestoneDocumentsForDay(), listMilestonesBetween(), listMilestonesForDay() (+26 more)

### Community 52 - "ModelSelector.tsx"
Cohesion: 0.43
Nodes (6): ModelSelector(), OPTION_ID(), shouldLoadModels(), listModels(), ModelInfo, AuthStatus

### Community 53 - "3. Backend additions (the "backend prep")"
Cohesion: 0.33
Nodes (6): 3.1 Chat with tools — `POST /api/chat` (new), 3.2 Model registry + selector, 3.3 Off-timings routes (closes the recorded spec-vs-plan gap), 3.4 Daily milestones, 3.5 Generation route, 3. Backend additions (the "backend prep")

### Community 54 - "Getting started"
Cohesion: 0.40
Nodes (5): 1. Install dependencies, 2. Configure and start the worker, 3. Start the web client, Getting started, Prerequisites

### Community 55 - "Next.js Client Implementation Plan"
Cohesion: 0.50
Nodes (3): Global Constraints, Next.js Client Implementation Plan, Out of scope

### Community 56 - "Phase B Backend Prep Implementation Plan"
Cohesion: 0.50
Nodes (3): Execution order, Global Constraints, Phase B Backend Prep Implementation Plan

### Community 57 - "queries.ts"
Cohesion: 0.08
Nodes (24): BlockSubmission, ClearedDataCounts, DocFactRow, DocumentRecord, DocumentState, DocumentStateRow, FIXED_EVENT_PATCH_COLUMNS, FixedEventRow (+16 more)

### Community 58 - "web/README.md"
Cohesion: 0.50
Nodes (3): Deploy on Vercel, Getting Started, Learn More

### Community 59 - "apiRequest"
Cohesion: 0.09
Nodes (28): wireGenerateFlow(), createRoutineGridController(), QUICK_ADD_ERROR, QuickAddProps, quickCreate(), apiRequest(), readJsonBody(), applyWindow() (+20 more)

### Community 61 - "milestones_generate.test.ts"
Cohesion: 0.18
Nodes (8): callModelMock, env, fixtureDraft, GeneratedMilestone, post(), PostResult, TestEnv, url()

### Community 63 - "chat-pane.test.tsx"
Cohesion: 0.12
Nodes (15): ref_node_test, mockDeps(), okResult(), ApiError, ChatStreamEvent, events, seen, HttpMethod (+7 more)

### Community 64 - "compilerOptions"
Cohesion: 0.07
Nodes (29): dom, dom.iterable, esnext, **/*.mts, .next/dev/types/**/*.ts, next-env.d.ts, .next/types/**/*.ts, node_modules (+21 more)

### Community 66 - "routine-grid.test.tsx"
Cohesion: 0.18
Nodes (8): BlockDialogProps, BLOCK_A, BLOCK_B, BOUNDS_CLAMPED, BOUNDS_DROPPED, LatestRoutinePayload, RoutineGridSnapshot, RoutineBlock

### Community 69 - "WeekGrid.tsx"
Cohesion: 0.11
Nodes (16): bannerFor(), COLUMNS, GenerationViolation, GridStatus, HOURS, INITIAL_SNAPSHOT, MIN_PER_PX, NO_BLOCKS_SURVIVED (+8 more)

### Community 70 - "api-chat.ts"
Cohesion: 0.13
Nodes (15): ChangesBanner(), ChatPaneSnapshot, MessageList(), Starter, STARTERS, applyStreamEvent(), chatBody(), ChatChange (+7 more)

### Community 72 - "routines_model.test.ts"
Cohesion: 0.27
Nodes (8): callModelMock, createTask(), env, jsonHeaders(), post(), PostResult, TestEnv, url()

### Community 73 - "MilestoneList.tsx"
Cohesion: 0.08
Nodes (38): DailyPage(), dayLabel(), MONTHS, WEEKDAYS, instant, metadata, milestoneFixture(), mockDeps() (+30 more)

### Community 76 - "ChatPane.tsx"
Cohesion: 0.14
Nodes (22): activityFor(), ChatMessage, ChatPane(), ChatPaneController, ChatPaneDeps, createChatController(), errorFor(), INITIAL_SNAPSHOT (+14 more)

## Knowledge Gaps
- **534 isolated node(s):** `PROFILE`, `AccountSnapshot`, `INITIAL`, `instant`, `metadata` (+529 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `createRoutineGridController()` connect `apiRequest` to `routine-grid.test.tsx`, `routines.ts`, `WeekGrid.tsx`, `completion.ts`?**
  _High betweenness centrality (0.327) - this node is a cross-community bridge._
- **Why does `resizeBlock()` connect `routines.ts` to `chat.ts`, `ops.test.ts`, `apiRequest`?**
  _High betweenness centrality (0.164) - this node is a cross-community bridge._
- **Why does `moveBlock()` connect `routines.ts` to `chat.ts`, `ops.test.ts`, `apiRequest`?**
  _High betweenness centrality (0.164) - this node is a cross-community bridge._
- **Are the 7 inferred relationships involving `callModel()` (e.g. with `chat.test.ts` and `fixer_route.test.ts`) actually correct?**
  _`callModel()` has 7 INFERRED edges - model-reasoned connections that need verification._
- **What connects `PROFILE`, `AccountSnapshot`, `INITIAL` to the rest of the system?**
  _534 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `ClockPicker.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.13043478260869565 - nodes in this community are weakly interconnected._
- **Should `Context-Based Routine Creator — Design Spec` be split into smaller, more focused modules?**
  _Cohesion score 0.06451612903225806 - nodes in this community are weakly interconnected._