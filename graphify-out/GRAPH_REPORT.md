# Graph Report - Routinely  (2026-12-18)

## Corpus Check
- 156 files · ~145,004 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1481 nodes · 3140 edges · 83 communities (74 shown, 9 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 20 edges (avg confidence: 0.67)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `fb988ea7`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ClockPicker.tsx
- Context-Based Routine Creator — Design Spec
- account-screen.tsx
- ai/models.ts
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
- PanelController.tsx
- offtimes.test.ts
- 2. Execution checklist (brief Step 3)
- ref_cloudflare_test
- summarize.ts
- ops.ts
- generate.test.ts
- auth-provider.tsx
- README.md
- fixer_route.test.ts
- chat.ts
- Model bake-off — 2026-12-07 (spec §5)
- milestones_routes.test.ts
- bakeoff.mjs
- Review Focus
- Env
- rules.ts
- Product
- route.ts
- BlockDialog.tsx
- reflow.ts
- TaskDialog.tsx
- summarize.test.ts
- chat.test.ts
- OfTimeDialog.tsx
- slots.ts
- Review Focus
- app/layout.tsx
- offtimes.ts
- reflow.test.ts
- fixer.test.ts
- Design — Next.js pivot + Phase B backend
- models.test.ts
- submissions.test.ts
- index.ts
- devDependencies
- Project Rules — Context-Based Routine Creator
- milestones.ts
- ModelSelector.tsx
- context.ts
- Getting started
- runTool
- handleChat
- queries.ts
- web/README.md
- apiRequest
- web/AGENTS.md
- performGeneration
- app/page.tsx
- api.ts
- compilerOptions
- eslint.config.mjs
- routine-grid.test.tsx
- next.config.ts
- ref:stylesheet:web/app/globals.css
- WeekGrid.tsx
- MessageList.tsx
- ref_node_assert
- routines_model.test.ts
- MilestoneList.tsx
- runToolLoop
- 7. Sync + Android alarm architecture (Phase B/C)
- ChatPane.tsx
- 8. Proof-of-work gating
- login/layout.tsx
- tasks/page.tsx
- chat_stream.test.ts

## God Nodes (most connected - your core abstractions)
1. `Env` - 47 edges
2. `apiRequest()` - 38 edges
3. `runTool()` - 25 edges
4. `callModel()` - 24 edges
5. `issueSession()` - 21 edges
6. `HttpError` - 19 edges
7. `requireAuth()` - 19 edges
8. `WeekGrid()` - 18 edges
9. `compilerOptions` - 17 edges
10. `performGeneration()` - 17 edges

## Surprising Connections (you probably didn't know these)
- `createRoutineGridController()` --indirect_call--> `moveBlock()`  [INFERRED]
  web/components/routine/WeekGrid.tsx → worker/src/ai/ops.ts
- `createRoutineGridController()` --indirect_call--> `resizeBlock()`  [INFERRED]
  web/components/routine/WeekGrid.tsx → worker/src/ai/ops.ts
- `createRoutineGridController()` --indirect_call--> `updateTask()`  [INFERRED]
  web/components/routine/WeekGrid.tsx → web/lib/api-tasks.ts
- `listMilestonesRange()` --calls--> `apiRequest()`  [EXTRACTED]
  web/lib/api-milestones.ts → web/lib/api.ts
- `AccountPage()` --calls--> `useAuth()`  [EXTRACTED]
  web/app/account/account-screen.tsx → web/lib/auth-provider.tsx

## Import Cycles
- 3-file cycle: `web/components/routine/DayColumn.tsx -> web/components/routine/RoutineBlock.tsx -> web/components/routine/WeekGrid.tsx -> web/components/routine/DayColumn.tsx`

## Communities (83 total, 9 thin omitted)

### Community 0 - "ClockPicker.tsx"
Cohesion: 0.13
Nodes (19): ClockDial(), ClockPicker(), ClockPickerProps, DialMode, formatTime12(), HOUR_LABELS, parseStartTime(), polar() (+11 more)

### Community 1 - "Context-Based Routine Creator — Design Spec"
Cohesion: 0.10
Nodes (19): 10. Hobby budgeting, 11. Rate-budget snapshot, 12. Phased build order (user-set), 13. Explicitly out of scope (for now), 14. Known risks, 1. Overview, 2. Decided architecture, 3. Data model (D1) (+11 more)

### Community 2 - "account-screen.tsx"
Cohesion: 0.17
Nodes (11): AccountController, AccountDeps, AccountPage(), AccountSnapshot, createAccountController(), INITIAL, initialsFor(), PROFILE (+3 more)

### Community 3 - "ai/models.ts"
Cohesion: 0.13
Nodes (13): DEFAULT_MODEL_ID, DEFAULT_SPEC, ModelSpec, env, TestEnv, EMPTY_PROFILE, env, getSettings() (+5 more)

### Community 4 - "fixer.ts"
Cohesion: 0.17
Nodes (16): ChatMessage, applyPatch(), blockIdSchema, buildFixMessages(), DAY_HELP, fenceSafe(), FixLoopResult, hhmmSchema (+8 more)

### Community 5 - "gateway.ts"
Cohesion: 0.11
Nodes (18): buckets, callModel(), DeltaCallback, fetchWithTimeout(), GENERATION_TIMEOUT_MS, isAbortError(), ModelRequest, RateLimitedError (+10 more)

### Community 6 - "worker/package.json"
Cohesion: 0.10
Nodes (20): @cloudflare/vitest-plugin, @cloudflare/workers-types, jose, vitest, dependencies, jose, zod, devDependencies (+12 more)

### Community 7 - "completion.ts"
Cohesion: 0.17
Nodes (23): hhmm(), hourIsOff(), hourLabel(), scrollBoardTo(), useGridMetrics(), WeekGrid(), weekMasthead(), QuickAdd() (+15 more)

### Community 8 - "File Structure"
Cohesion: 0.11
Nodes (18): File Structure, Global Constraints, Out of Scope (later plans), Phase A — Web Foundation & Routine Generation Implementation Plan, Review Focus, Self-Review Notes, Task 10: Bounded fixer loop, Task 11: Routine review UI (web) (+10 more)

### Community 9 - "tasks.ts"
Cohesion: 0.14
Nodes (24): GenerationContext, deleteTask(), DocFact, getDocsForTasks(), getTask(), listTasks(), patchTask(), setRoutineStatus() (+16 more)

### Community 10 - "prompts.ts"
Cohesion: 0.15
Nodes (18): DAY_END, blockSchema, buildSystemPrompt(), buildUserMessage(), DAY_HELP, fenceSafe(), GenerationOutcome, hardWindow() (+10 more)

### Community 11 - "settings.ts"
Cohesion: 0.20
Nodes (16): setProfileSettings(), chronotypeSchema, contextFor(), dayEndSchema, getSettings(), handleSettings(), hhmmSchema, parseBody() (+8 more)

### Community 12 - "routines.ts"
Cohesion: 0.12
Nodes (42): windowFromSettings(), acceptRoutine(), getProfileSettings(), getRoutine(), getScheduleBlock(), insertReplanFeedback(), listBlockSubmissionsBetween(), listScheduleBlocks() (+34 more)

### Community 13 - "chronotype.ts"
Cohesion: 0.06
Nodes (48): instant, metadata, RoutinePage(), GateState, ProfileGate(), CHRONOTYPES, PlanPreview(), previewRows() (+40 more)

### Community 14 - "PanelController.tsx"
Cohesion: 0.22
Nodes (10): MOBILE_ITEMS, PanelController(), readAssistantPref(), TITLES, initialsFor(), ITEMS, Sidebar(), repaintBackdropLayers() (+2 more)

### Community 15 - "offtimes.test.ts"
Cohesion: 0.22
Nodes (13): createOfftime(), deleteOfftime(), env, FixedEventBody, FixedEventListResponse, FixedEventResponse, getOfftimes(), jsonHeaders() (+5 more)

### Community 16 - "2. Execution checklist (brief Step 3)"
Cohesion: 0.13
Nodes (14): 0. Prerequisites status (what gates the run), 1. Configuration (brief Step 1) + boot (brief Step 2), 2. Execution checklist (brief Step 3), 3. Human-required interactions (controller/user), 4. Sign-off, A. Sign-in, B. Tasks — 3 tasks, one with a real PDF, C. Generate + one clarifying round (+6 more)

### Community 17 - "ref_cloudflare_test"
Cohesion: 0.18
Nodes (8): ref_cloudflare_test, baseEnv, ctx, createTask(), env, headers(), request(), TestEnv

### Community 18 - "summarize.ts"
Cohesion: 0.23
Nodes (12): getDocument(), insertDocumentFact(), markDocumentFailed(), recordDocumentAttempt(), queue(), extractJson(), factsSchema, handleSummarizeBatch() (+4 more)

### Community 19 - "ops.ts"
Cohesion: 0.13
Nodes (27): BlockRow, BOARD_END, BOARD_START, clamp(), createBlock(), DAY_START, DayWindow, DEFAULT_WINDOW (+19 more)

### Community 20 - "generate.test.ts"
Cohesion: 0.15
Nodes (11): buildGenerationMessages(), callModelMock, createTask(), env, jsonHeaders(), post(), PostResult, RoutineRow (+3 more)

### Community 21 - "auth-provider.tsx"
Cohesion: 0.16
Nodes (19): LoginPage(), AuthContext, AuthContextValue, AuthController, AuthProvider(), AuthStateSnapshot, base64UrlDecode(), createAuthState() (+11 more)

### Community 22 - "README.md"
Cohesion: 0.15
Nodes (12): Architecture, Deployment, Design notes, Documentation, Environment variables, Highlights, Project structure, Status (+4 more)

### Community 23 - "fixer_route.test.ts"
Cohesion: 0.13
Nodes (11): callModelMock, createTask(), env, FixerSnapshot, jsonHeaders(), post(), PostResult, RoutineRow (+3 more)

### Community 24 - "chat.ts"
Cohesion: 0.08
Nodes (28): Session, Action, availableHoursSchema, BARE_DAY_LIST, chatBodySchema, ChatChange, checkedRecurRule(), clearEverythingSchema (+20 more)

### Community 25 - "Model bake-off — 2026-12-07 (spec §5)"
Cohesion: 0.18
Nodes (10): Addendum — live registry probe (2026-12-07, Task 6.5), Follow-up diagnostics on the three 0-run candidates, Method, Methodology correction (first, discarded run), Model bake-off — 2026-12-07 (spec §5), Results (real run output), Scoring notes, Vision check (+2 more)

### Community 26 - "milestones_routes.test.ts"
Cohesion: 0.18
Nodes (12): insertMilestone(), Milestone, NewMilestone, DocumentBody, env, ListResponse, MilestoneBody, request() (+4 more)

### Community 27 - "bakeoff.mjs"
Cohesion: 0.12
Nodes (22): ref_node_fs, ref_node_path, ref_node_url, ref_node_zlib, callNim(), crc32(), CRC_TABLE, DAY_MS() (+14 more)

### Community 28 - "Review Focus"
Cohesion: 0.13
Nodes (14): Execution order, Global Constraints, Phase B Backend Prep Implementation Plan, Review Focus, Task 1: Milestones schema + queries, Task 2: Off-timings routes (fixed events CRUD), Task 3: Milestones routes, Task 4: Model registry + settings extension (+6 more)

### Community 29 - "Env"
Cohesion: 0.12
Nodes (15): Env, Context, getGoogleJwks(), GOOGLE_ISSUERS, GOOGLE_JWKS_URL, GoogleProfile, issueSession(), verifyGoogleIdToken() (+7 more)

### Community 30 - "rules.ts"
Cohesion: 0.17
Nodes (12): ALL_DAYS, DAY_OF_WEEK_LABELS, eventSpanMinutes(), MAX_DAY_OF_WEEK, MIN_DAY_OF_WEEK, RRULE_WEEKDAYS, toMinutes(), UserSettings (+4 more)

### Community 31 - "Product"
Cohesion: 0.18
Nodes (10): Accessibility & Inclusion, Capabilities and Constraints, Evidence on Hand, Operating Context, Platform, Positioning, Product, Product Principles (+2 more)

### Community 32 - "route.ts"
Cohesion: 0.33
Nodes (10): BODY_METHODS, DELETE(), GET(), HEAD(), PATCH(), POST(), proxy(), ProxyContext (+2 more)

### Community 33 - "BlockDialog.tsx"
Cohesion: 0.36
Nodes (7): BlockDialog(), hhmm(), parseHHMM(), RolloverDialog(), RolloverDialogProps, dateLabel(), formatDuration()

### Community 34 - "reflow.ts"
Cohesion: 0.26
Nodes (14): listFixedEvents(), fits(), overlaps(), place(), reflowOrder(), ReflowResult, reflowRoutine(), scanDay() (+6 more)

### Community 35 - "TaskDialog.tsx"
Cohesion: 0.07
Nodes (44): useRoutineRefresh(), ConfirmDelete(), ConfirmDeleteProps, QUICK_ADD_ERROR, QuickAddProps, quickCreate(), BASE_FIELDS, ORIGINAL (+36 more)

### Community 36 - "summarize.test.ts"
Cohesion: 0.23
Nodes (11): callModelMock, createTask(), DocRow, env, getRow(), jsonHeaders(), postDocument(), PostResult (+3 more)

### Community 37 - "chat.test.ts"
Cohesion: 0.07
Nodes (36): insertFixedEvent(), insertRoutine(), insertScheduleBlocks(), insertTask(), NewScheduleBlock, callModelMock, Change, env (+28 more)

### Community 38 - "OfTimeDialog.tsx"
Cohesion: 0.06
Nodes (54): byStartTime(), formatMinutes(), OffTimesPage(), weeklyMinutes(), instant, metadata, Composer(), DAY_CHIP_LABELS (+46 more)

### Community 39 - "slots.ts"
Cohesion: 0.11
Nodes (33): bandTime(), DayColumn(), DayColumnProps, Header(), HOURS, OfftimeBand, BlockCallbacks, blockPlacement() (+25 more)

### Community 40 - "Review Focus"
Cohesion: 0.14
Nodes (13): Global Constraints, Next.js Client Implementation Plan, Out of scope, Review Focus, Task 1: Worker — routine read + block save routes, Task 2: Web scaffold — tokens, API client, shell, Task 3: Auth — Google sign-in + route guard, Task 4: Tasks screen — CRUD, edit dialog, client-side documents (+5 more)

### Community 41 - "app/layout.tsx"
Cohesion: 0.20
Nodes (8): geistMono, geistSans, instrumentSerif, metadata, createRefreshController(), RefreshProvider(), RoutineRefresh, RoutineRefreshContext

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
Cohesion: 0.14
Nodes (13): 1. Decisions, 2. Client (Next.js), 3.1 Chat with tools — `POST /api/chat` (new), 3.2 Model registry + selector, 3.3 Off-timings routes (closes the recorded spec-vs-plan gap), 3.4 Daily milestones, 3.5 Generation route, 3. Backend additions (the "backend prep") (+5 more)

### Community 46 - "models.test.ts"
Cohesion: 0.33
Nodes (8): DEFAULT_MODEL, env, getSettings(), jsonHeaders(), putSettings(), SettingsBody, TestEnv, url()

### Community 47 - "submissions.test.ts"
Cohesion: 0.39
Nodes (6): env, headers(), listSubmissions(), putSubmission(), TestEnv, url()

### Community 48 - "index.ts"
Cohesion: 0.17
Nodes (21): insertPendingDocument(), listDocumentsForTask(), corsHeaders(), fetch(), isAllowedOrigin(), withCors(), header(), requireAuth() (+13 more)

### Community 49 - "devDependencies"
Cohesion: 0.06
Nodes (33): eslint, eslint-config-next, next, react, react-dom, tailwindcss, @tailwindcss/turbopack, @types/node (+25 more)

### Community 50 - "Project Rules — Context-Based Routine Creator"
Cohesion: 0.33
Nodes (5): Graphify (token-saving protocol — MANDATORY), Hard constraints (from the spec), Project Rules — Context-Based Routine Creator, Source of truth, Subagent model policy (MANDATORY)

### Community 51 - "milestones.ts"
Cohesion: 0.12
Nodes (32): countMilestonesForDay(), getMilestone(), insertMilestoneDocument(), listMilestoneDocuments(), listMilestoneDocumentsForDay(), listMilestonesBetween(), listMilestonesForDay(), setMilestoneDone() (+24 more)

### Community 52 - "ModelSelector.tsx"
Cohesion: 0.43
Nodes (6): ModelSelector(), OPTION_ID(), shouldLoadModels(), listModels(), ModelInfo, AuthStatus

### Community 53 - "context.ts"
Cohesion: 0.33
Nodes (9): availableHoursOf(), buildGenerationContext(), GenerationContext, REPLAN_FEEDBACK_LIMIT, toUserSettings(), PromptFixedEvent, FixedEventRecord, listReplanFeedback() (+1 more)

### Community 54 - "Getting started"
Cohesion: 0.40
Nodes (5): 1. Install dependencies, 2. Configure and start the worker, 3. Start the web client, Getting started, Prerequisites

### Community 55 - "runTool"
Cohesion: 0.20
Nodes (10): clearAllUserData(), deleteAllRoutines(), toFixedEvent(), updateFixedEvent(), dayLabel(), ok(), parseArgs(), runTool() (+2 more)

### Community 56 - "handleChat"
Cohesion: 0.29
Nodes (8): REGISTRY, resolveModel(), buildSystemPrompt(), contextFor(), currentDateLine(), handleChat(), parseBody(), readModel()

### Community 57 - "queries.ts"
Cohesion: 0.08
Nodes (25): BlockSubmission, ClearedDataCounts, DocFactRow, DocumentRecord, DocumentState, DocumentStateRow, FIXED_EVENT_PATCH_COLUMNS, FixedEventRow (+17 more)

### Community 58 - "web/README.md"
Cohesion: 0.50
Nodes (3): Deploy on Vercel, Getting Started, Learn More

### Community 59 - "apiRequest"
Cohesion: 0.11
Nodes (28): GenerateCTA(), GenerateCTAProps, GenerationHandlers, routeGenerationResult(), QuestionsPanel(), QuestionsPanelProps, apiRequest(), readJsonBody() (+20 more)

### Community 61 - "performGeneration"
Cohesion: 0.25
Nodes (8): blockMinutes(), formatMinutes(), hhmmToMinutes(), invokeFixLoop(), invokeModel(), performGeneration(), sanitizeBlockBounds(), toGeneratedBlockView()

### Community 63 - "api.ts"
Cohesion: 0.10
Nodes (19): ref_node_test, ApiError, events, seen, HttpMethod, acceptRoutine(), deleteTask(), FetchStub (+11 more)

### Community 64 - "compilerOptions"
Cohesion: 0.07
Nodes (29): dom, dom.iterable, esnext, **/*.mts, .next/dev/types/**/*.ts, next-env.d.ts, .next/types/**/*.ts, node_modules (+21 more)

### Community 66 - "routine-grid.test.tsx"
Cohesion: 0.15
Nodes (11): BlockDialogProps, BLOCK_A, BLOCK_B, BOUNDS_CLAMPED, BOUNDS_DROPPED, wireGenerateFlow(), createRoutineGridController(), LatestRoutinePayload (+3 more)

### Community 69 - "WeekGrid.tsx"
Cohesion: 0.11
Nodes (16): bannerFor(), COLUMNS, GenerationViolation, GridStatus, HOURS, INITIAL_SNAPSHOT, MIN_PER_PX, NO_BLOCKS_SURVIVED (+8 more)

### Community 70 - "MessageList.tsx"
Cohesion: 0.28
Nodes (6): ChangesBanner(), ChatPaneSnapshot, MessageList(), Starter, STARTERS, ChatChange

### Community 72 - "routines_model.test.ts"
Cohesion: 0.27
Nodes (8): callModelMock, createTask(), env, jsonHeaders(), post(), PostResult, TestEnv, url()

### Community 73 - "MilestoneList.tsx"
Cohesion: 0.08
Nodes (38): DailyPage(), dayLabel(), MONTHS, WEEKDAYS, instant, metadata, milestoneFixture(), mockDeps() (+30 more)

### Community 74 - "runToolLoop"
Cohesion: 0.29
Nodes (7): actionFromRecord(), canonicalJson(), firstBalancedObject(), invokeModel(), LoopEvents, parseReply(), runToolLoop()

### Community 75 - "7. Sync + Android alarm architecture (Phase B/C)"
Cohesion: 0.33
Nodes (6): 7. Sync + Android alarm architecture (Phase B/C), Alarm flow (Android), Android permissions, Surface roles, Sync (D1 = source of truth), Version-staleness edge case

### Community 76 - "ChatPane.tsx"
Cohesion: 0.10
Nodes (31): mockDeps(), okResult(), activityFor(), ChatMessage, ChatPane(), ChatPaneController, ChatPaneDeps, createChatController() (+23 more)

### Community 77 - "8. Proof-of-work gating"
Cohesion: 0.40
Nodes (5): 8. Proof-of-work gating, Anti-abuse (user is the adversary — acknowledged), Gating loop, Proof types, Rate profile

## Knowledge Gaps
- **534 isolated node(s):** `PROFILE`, `AccountSnapshot`, `INITIAL`, `instant`, `metadata` (+529 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `createRoutineGridController()` connect `routine-grid.test.tsx` to `ops.ts`, `TaskDialog.tsx`, `WeekGrid.tsx`, `completion.ts`?**
  _High betweenness centrality (0.340) - this node is a cross-community bridge._
- **Why does `resizeBlock()` connect `ops.ts` to `chat.ts`, `routine-grid.test.tsx`, `routines.ts`, `runTool`?**
  _High betweenness centrality (0.170) - this node is a cross-community bridge._
- **Why does `moveBlock()` connect `ops.ts` to `chat.ts`, `routine-grid.test.tsx`, `routines.ts`, `runTool`?**
  _High betweenness centrality (0.168) - this node is a cross-community bridge._
- **Are the 7 inferred relationships involving `callModel()` (e.g. with `chat.test.ts` and `fixer_route.test.ts`) actually correct?**
  _`callModel()` has 7 INFERRED edges - model-reasoned connections that need verification._
- **What connects `PROFILE`, `AccountSnapshot`, `INITIAL` to the rest of the system?**
  _534 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `ClockPicker.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.13405797101449277 - nodes in this community are weakly interconnected._
- **Should `Context-Based Routine Creator — Design Spec` be split into smaller, more focused modules?**
  _Cohesion score 0.1 - nodes in this community are weakly interconnected._