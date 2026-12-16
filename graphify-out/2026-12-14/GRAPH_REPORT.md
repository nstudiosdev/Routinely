# Graph Report - Routinely  (2026-12-14)

## Corpus Check
- 152 files · ~141,262 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1457 nodes · 3101 edges · 76 communities (69 shown, 7 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 20 edges (avg confidence: 0.67)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- GenerateCTA.tsx
- Context-Based Routine Creator — Design Spec
- chat.test.ts
- Env
- fixer.ts
- rules.ts
- worker/package.json
- gateway.ts
- File Structure
- index.ts
- prompts.ts
- settings.ts
- routines.ts
- chronotype.ts
- milestones_routes.test.ts
- offtimes.test.ts
- 2. Execution checklist (brief Step 3)
- env.ts
- summarize.ts
- milestones_generate.test.ts
- generate.test.ts
- auth-provider.tsx
- README.md
- fixer_route.test.ts
- chat.ts
- Model bake-off — 2026-12-07 (spec §5)
- account-screen.tsx
- bakeoff.mjs
- Review Focus
- middleware/auth.ts
- ops.test.ts
- Product
- route.ts
- layout.tsx
- runTool
- TaskDialog.tsx
- summarize.test.ts
- routine_read.test.ts
- OfTimeDialog.tsx
- slots.ts
- Review Focus
- fixer.test.ts
- offtimes.ts
- reflow.test.ts
- BlockDialog.tsx
- Design — Next.js pivot + Phase B backend
- models.test.ts
- submissions.test.ts
- ModelSelector.tsx
- devDependencies
- Project Rules — Context-Based Routine Creator
- milestones.ts
- routines_model.test.ts
- 3. Backend additions (the "backend prep")
- Getting started
- Next.js Client Implementation Plan
- Phase B Backend Prep Implementation Plan
- queries.ts
- web/README.md
- apiRequest
- web/AGENTS.md
- routine-grid.test.tsx
- app/page.tsx
- auth-provider.test.tsx
- compilerOptions
- eslint.config.mjs
- WeekGrid.tsx
- next.config.ts
- ref:stylesheet:web/app/globals.css
- completion.ts
- ChatPane.tsx
- ref_node_assert
- runToolLoop
- MilestoneList.tsx
- chat_stream.test.ts
- api-chat.ts

## God Nodes (most connected - your core abstractions)
1. `Env` - 47 edges
2. `apiRequest()` - 42 edges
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
- `BlockDialogProps` --references--> `RoutineBlock`  [EXTRACTED]
  web/components/routine/BlockDialog.tsx → web/lib/api-routine.ts
- `listMilestonesRange()` --calls--> `apiRequest()`  [EXTRACTED]
  web/lib/api-milestones.ts → web/lib/api.ts
- `AccountPage()` --calls--> `useAuth()`  [EXTRACTED]
  web/app/account/account-screen.tsx → web/lib/auth-provider.tsx

## Import Cycles
- 3-file cycle: `web/components/routine/DayColumn.tsx -> web/components/routine/RoutineBlock.tsx -> web/components/routine/WeekGrid.tsx -> web/components/routine/DayColumn.tsx`

## Communities (76 total, 7 thin omitted)

### Community 0 - "GenerateCTA.tsx"
Cohesion: 0.29
Nodes (10): GenerateCTA(), GenerateCTAProps, GenerationHandlers, routeGenerationResult(), QuestionsPanel(), QuestionsPanelProps, generateRoutine(), GenerateRoutineResult (+2 more)

### Community 1 - "Context-Based Routine Creator — Design Spec"
Cohesion: 0.06
Nodes (30): 10. Hobby budgeting, 11. Rate-budget snapshot, 12. Phased build order (user-set), 13. Explicitly out of scope (for now), 14. Known risks, 1. Overview, 2. Decided architecture, 3. Data model (D1) (+22 more)

### Community 2 - "chat.test.ts"
Cohesion: 0.14
Nodes (11): callModelMock, Change, env, fixtureDraft, jsonHeaders(), post(), postRaw(), PostResult (+3 more)

### Community 3 - "Env"
Cohesion: 0.12
Nodes (17): DEFAULT_MODEL_ID, DEFAULT_SPEC, ModelSpec, Env, Context, contextFor(), handleModels(), env (+9 more)

### Community 4 - "fixer.ts"
Cohesion: 0.18
Nodes (15): applyPatch(), blockIdSchema, buildFixMessages(), DAY_HELP, fenceSafe(), FixLoopResult, hhmmSchema, Move (+7 more)

### Community 5 - "rules.ts"
Cohesion: 0.21
Nodes (10): ALL_DAYS, eventSpanMinutes(), MIN_DAY_OF_WEEK, RRULE_WEEKDAYS, toMinutes(), UserSettings, validateRoutine(), ViolationRule (+2 more)

### Community 6 - "worker/package.json"
Cohesion: 0.10
Nodes (20): @cloudflare/vitest-plugin, @cloudflare/workers-types, jose, vitest, dependencies, jose, zod, devDependencies (+12 more)

### Community 7 - "gateway.ts"
Cohesion: 0.11
Nodes (17): buckets, callModel(), DeltaCallback, fetchWithTimeout(), isAbortError(), ModelRequest, RateLimitedError, readEventStream() (+9 more)

### Community 8 - "File Structure"
Cohesion: 0.11
Nodes (18): File Structure, Global Constraints, Out of Scope (later plans), Phase A — Web Foundation & Routine Generation Implementation Plan, Review Focus, Self-Review Notes, Task 10: Bounded fixer loop, Task 11: Routine review UI (web) (+10 more)

### Community 9 - "index.ts"
Cohesion: 0.12
Nodes (32): getTask(), insertPendingDocument(), listDocumentsForTask(), patchTask(), corsHeaders(), fetch(), isAllowedOrigin(), withCors() (+24 more)

### Community 10 - "prompts.ts"
Cohesion: 0.11
Nodes (24): ChatMessage, DAY_END, DAY_START, blockSchema, buildSystemPrompt(), buildUserMessage(), DAY_HELP, fenceSafe() (+16 more)

### Community 11 - "settings.ts"
Cohesion: 0.17
Nodes (20): REGISTRY, resolveModel(), setProfileSettings(), handleChat(), chronotypeSchema, contextFor(), dayEndSchema, getSettings() (+12 more)

### Community 12 - "routines.ts"
Cohesion: 0.05
Nodes (97): availableHoursOf(), buildGenerationContext(), GenerationContext, REPLAN_FEEDBACK_LIMIT, toUserSettings(), BlockRow, BOARD_END, BOARD_START (+89 more)

### Community 13 - "chronotype.ts"
Cohesion: 0.08
Nodes (45): GateState, ProfileGate(), CHRONOTYPES, PlanPreview(), previewRows(), ProfileSetup(), ProfileSetupProps, ChatSettings (+37 more)

### Community 14 - "milestones_routes.test.ts"
Cohesion: 0.22
Nodes (8): DocumentBody, env, ListResponse, MilestoneBody, request(), TestEnv, url(), UTC_TODAY

### Community 15 - "offtimes.test.ts"
Cohesion: 0.22
Nodes (13): createOfftime(), deleteOfftime(), env, FixedEventBody, FixedEventListResponse, FixedEventResponse, getOfftimes(), jsonHeaders() (+5 more)

### Community 16 - "2. Execution checklist (brief Step 3)"
Cohesion: 0.13
Nodes (14): 0. Prerequisites status (what gates the run), 1. Configuration (brief Step 1) + boot (brief Step 2), 2. Execution checklist (brief Step 3), 3. Human-required interactions (controller/user), 4. Sign-off, A. Sign-in, B. Tasks — 3 tasks, one with a real PDF, C. Generate + one clarifying round (+6 more)

### Community 17 - "env.ts"
Cohesion: 0.11
Nodes (11): ref_cloudflare_test, env, baseEnv, ctx, createTask(), env, headers(), request() (+3 more)

### Community 18 - "summarize.ts"
Cohesion: 0.23
Nodes (12): getDocument(), insertDocumentFact(), markDocumentFailed(), recordDocumentAttempt(), queue(), extractJson(), factsSchema, handleSummarizeBatch() (+4 more)

### Community 19 - "milestones_generate.test.ts"
Cohesion: 0.18
Nodes (8): callModelMock, env, fixtureDraft, GeneratedMilestone, post(), PostResult, TestEnv, url()

### Community 20 - "generate.test.ts"
Cohesion: 0.13
Nodes (13): buildGenerationMessages(), DAY_OF_WEEK_LABELS, MAX_DAY_OF_WEEK, callModelMock, createTask(), env, jsonHeaders(), post() (+5 more)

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
Nodes (27): Session, Action, availableHoursSchema, buildSystemPrompt(), chatBodySchema, ChatChange, clearEverythingSchema, contextFor() (+19 more)

### Community 25 - "Model bake-off — 2026-12-07 (spec §5)"
Cohesion: 0.18
Nodes (10): Addendum — live registry probe (2026-12-07, Task 6.5), Follow-up diagnostics on the three 0-run candidates, Method, Methodology correction (first, discarded run), Model bake-off — 2026-12-07 (spec §5), Results (real run output), Scoring notes, Vision check (+2 more)

### Community 26 - "account-screen.tsx"
Cohesion: 0.19
Nodes (10): AccountController, AccountDeps, AccountPage(), AccountSnapshot, createAccountController(), INITIAL, initialsFor(), PROFILE (+2 more)

### Community 27 - "bakeoff.mjs"
Cohesion: 0.12
Nodes (22): ref_node_fs, ref_node_path, ref_node_url, ref_node_zlib, callNim(), crc32(), CRC_TABLE, DAY_MS() (+14 more)

### Community 28 - "Review Focus"
Cohesion: 0.18
Nodes (11): Review Focus, Task 1: Milestones schema + queries, Task 2: Off-timings routes (fixed events CRUD), Task 3: Milestones routes, Task 4: Model registry + settings extension, Task 5: Model bake-off + VL check, Task 6.5 (AMENDMENT, user-approved 2026-12-07): Registry → nemotron-only, Task 6: Generation route model parameter (+3 more)

### Community 29 - "middleware/auth.ts"
Cohesion: 0.18
Nodes (10): getGoogleJwks(), GOOGLE_ISSUERS, GOOGLE_JWKS_URL, GoogleProfile, issueSession(), verifyGoogleIdToken(), handleAuthSession(), env (+2 more)

### Community 30 - "ops.test.ts"
Cohesion: 0.30
Nodes (12): insertFixedEvent(), insertRoutine(), insertScheduleBlocks(), insertTask(), seedEverything(), seedFixture(), seedTwoRoutineVersions(), dbEnv (+4 more)

### Community 31 - "Product"
Cohesion: 0.18
Nodes (10): Accessibility & Inclusion, Capabilities and Constraints, Evidence on Hand, Operating Context, Platform, Positioning, Product, Product Principles (+2 more)

### Community 32 - "route.ts"
Cohesion: 0.33
Nodes (10): BODY_METHODS, DELETE(), GET(), HEAD(), PATCH(), POST(), proxy(), ProxyContext (+2 more)

### Community 33 - "layout.tsx"
Cohesion: 0.11
Nodes (17): geistMono, geistSans, instrumentSerif, metadata, createRefreshController(), RefreshProvider(), RoutineRefresh, RoutineRefreshContext (+9 more)

### Community 34 - "runTool"
Cohesion: 0.15
Nodes (13): clearAllUserData(), deleteAllRoutines(), BARE_DAY_LIST, checkedRecurRule(), dayLabel(), findLatestRoutine(), latestRoutine(), normalizeRecurRule() (+5 more)

### Community 35 - "TaskDialog.tsx"
Cohesion: 0.07
Nodes (42): instant, RoutinePage(), ConfirmDelete(), ConfirmDeleteProps, BASE_FIELDS, ORIGINAL, deadlineLabel(), factsFor() (+34 more)

### Community 36 - "summarize.test.ts"
Cohesion: 0.23
Nodes (11): callModelMock, createTask(), DocRow, env, getRow(), jsonHeaders(), postDocument(), PostResult (+3 more)

### Community 37 - "routine_read.test.ts"
Cohesion: 0.28
Nodes (7): draft, env, get(), HttpResult, patch(), TestEnv, url()

### Community 38 - "OfTimeDialog.tsx"
Cohesion: 0.07
Nodes (47): byStartTime(), formatMinutes(), OffTimesPage(), weeklyMinutes(), instant, DAY_CHIP_LABELS, DayChips(), DayChipsProps (+39 more)

### Community 39 - "slots.ts"
Cohesion: 0.12
Nodes (31): bandTime(), DayColumn(), DayColumnProps, Header(), HOURS, OfftimeBand, BlockCallbacks, blockPlacement() (+23 more)

### Community 40 - "Review Focus"
Cohesion: 0.20
Nodes (10): Review Focus, Task 1: Worker — routine read + block save routes, Task 2: Web scaffold — tokens, API client, shell, Task 3: Auth — Google sign-in + route guard, Task 4: Tasks screen — CRUD, edit dialog, client-side documents, Task 5: Routine grid — render, drag, resize, persistence, Task 6: AI chat pane + model selector (+ worker `GET /api/models`), Task 7: Daily milestones screen (+2 more)

### Community 41 - "fixer.test.ts"
Cohesion: 0.22
Nodes (8): MAX_FIX_ITERATIONS, block(), callModelMock, env, FIXED, overlappingBlocks(), SETTINGS, TIGHT_SETTINGS

### Community 42 - "offtimes.ts"
Cohesion: 0.21
Nodes (17): deleteFixedEvent(), toFixedEvent(), updateFixedEvent(), assertRecurRule(), contextFor(), createBodySchema, createEvent(), handleOfftimes() (+9 more)

### Community 43 - "reflow.test.ts"
Cohesion: 0.29
Nodes (6): applyWindow(), env, jsonHeaders(), putSettings(), TestEnv, url()

### Community 44 - "BlockDialog.tsx"
Cohesion: 0.17
Nodes (14): BlockDialog(), BlockDialogProps, hhmm(), parseHHMM(), RolloverDialog(), RolloverDialogProps, dateLabel(), ACCEPTANCE_MAX (+6 more)

### Community 45 - "Design — Next.js pivot + Phase B backend"
Cohesion: 0.25
Nodes (7): 1. Decisions, 2. Client (Next.js), 4. Data model, 5. Model bake-off (empirical, user-mandated), 6. Testing doctrine — important tests only, 7. Out of scope, Design — Next.js pivot + Phase B backend

### Community 46 - "models.test.ts"
Cohesion: 0.33
Nodes (8): DEFAULT_MODEL, env, getSettings(), jsonHeaders(), putSettings(), SettingsBody, TestEnv, url()

### Community 47 - "submissions.test.ts"
Cohesion: 0.39
Nodes (6): env, headers(), listSubmissions(), putSubmission(), TestEnv, url()

### Community 48 - "ModelSelector.tsx"
Cohesion: 0.43
Nodes (6): ModelSelector(), OPTION_ID(), shouldLoadModels(), listModels(), ModelInfo, AuthStatus

### Community 49 - "devDependencies"
Cohesion: 0.06
Nodes (35): eslint, eslint-config-next, next, pdfjs-dist, react, react-dom, tailwindcss, @tailwindcss/turbopack (+27 more)

### Community 50 - "Project Rules — Context-Based Routine Creator"
Cohesion: 0.33
Nodes (5): Graphify (token-saving protocol — MANDATORY), Hard constraints (from the spec), Project Rules — Context-Based Routine Creator, Source of truth, Subagent model policy (MANDATORY)

### Community 51 - "milestones.ts"
Cohesion: 0.10
Nodes (34): GENERATION_TIMEOUT_MS, countMilestonesForDay(), getMilestone(), insertMilestone(), insertMilestoneDocument(), listMilestoneDocuments(), listMilestoneDocumentsForDay(), listMilestonesBetween() (+26 more)

### Community 52 - "routines_model.test.ts"
Cohesion: 0.27
Nodes (8): callModelMock, createTask(), env, jsonHeaders(), post(), PostResult, TestEnv, url()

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
Cohesion: 0.06
Nodes (35): BlockSubmission, ClearedDataCounts, deleteTask(), DocFactRow, DocumentRecord, DocumentState, DocumentStateRow, FIXED_EVENT_PATCH_COLUMNS (+27 more)

### Community 58 - "web/README.md"
Cohesion: 0.50
Nodes (3): Deploy on Vercel, Getting Started, Learn More

### Community 59 - "apiRequest"
Cohesion: 0.12
Nodes (22): wireGenerateFlow(), createRoutineGridController(), apiRequest(), HttpMethod, readJsonBody(), applyWindow(), ApplyWindowResult, BlockSubmission (+14 more)

### Community 61 - "routine-grid.test.tsx"
Cohesion: 0.20
Nodes (7): BLOCK_A, BLOCK_B, BOUNDS_CLAMPED, BOUNDS_DROPPED, LatestRoutinePayload, RoutineGridSnapshot, RoutineBlock

### Community 63 - "auth-provider.test.tsx"
Cohesion: 0.10
Nodes (18): ref_node_test, ApiError, events, seen, acceptRoutine(), deleteTask(), FetchStub, DEV_SESSION_JWT (+10 more)

### Community 64 - "compilerOptions"
Cohesion: 0.07
Nodes (29): dom, dom.iterable, esnext, **/*.mts, .next/dev/types/**/*.ts, next-env.d.ts, .next/types/**/*.ts, node_modules (+21 more)

### Community 66 - "WeekGrid.tsx"
Cohesion: 0.09
Nodes (19): bannerFor(), COLUMNS, GenerationViolation, GridStatus, hhmm(), hourIsOff(), hourLabel(), HOURS (+11 more)

### Community 69 - "completion.ts"
Cohesion: 0.17
Nodes (23): WeekGrid(), QUICK_ADD_ERROR, QuickAdd(), QuickAddProps, quickCreate(), createBlock(), CreateBlockInput, createTask() (+15 more)

### Community 70 - "ChatPane.tsx"
Cohesion: 0.11
Nodes (23): ChangesBanner(), activityFor(), ChatMessage, ChatPane(), ChatPaneController, ChatPaneSnapshot, createChatController(), errorFor() (+15 more)

### Community 72 - "runToolLoop"
Cohesion: 0.29
Nodes (7): actionFromRecord(), canonicalJson(), firstBalancedObject(), invokeModel(), LoopEvents, parseReply(), runToolLoop()

### Community 73 - "MilestoneList.tsx"
Cohesion: 0.06
Nodes (50): DailyPage(), dayLabel(), MONTHS, WEEKDAYS, instant, milestoneFixture(), mockDeps(), addDaysISO() (+42 more)

### Community 77 - "api-chat.ts"
Cohesion: 0.14
Nodes (16): mockDeps(), okResult(), ChatPaneDeps, applyStreamEvent(), chatBody(), ChatResult, ChatStreamEvent, ChatStreamHandlers (+8 more)

## Knowledge Gaps
- **523 isolated node(s):** `PROFILE`, `AccountSnapshot`, `INITIAL`, `instant`, `ProxyContext` (+518 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `createRoutineGridController()` connect `apiRequest` to `WeekGrid.tsx`, `completion.ts`, `routines.ts`, `routine-grid.test.tsx`?**
  _High betweenness centrality (0.313) - this node is a cross-community bridge._
- **Why does `resizeBlock()` connect `routines.ts` to `chat.ts`, `runTool`, `apiRequest`, `ops.test.ts`?**
  _High betweenness centrality (0.156) - this node is a cross-community bridge._
- **Why does `moveBlock()` connect `routines.ts` to `chat.ts`, `runTool`, `apiRequest`, `ops.test.ts`?**
  _High betweenness centrality (0.156) - this node is a cross-community bridge._
- **Are the 7 inferred relationships involving `callModel()` (e.g. with `chat.test.ts` and `fixer_route.test.ts`) actually correct?**
  _`callModel()` has 7 INFERRED edges - model-reasoned connections that need verification._
- **What connects `PROFILE`, `AccountSnapshot`, `INITIAL` to the rest of the system?**
  _523 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Context-Based Routine Creator — Design Spec` be split into smaller, more focused modules?**
  _Cohesion score 0.06451612903225806 - nodes in this community are weakly interconnected._
- **Should `chat.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.13725490196078433 - nodes in this community are weakly interconnected._