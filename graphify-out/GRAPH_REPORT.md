# Graph Report - Routinely  (2026-12-14)

## Corpus Check
- 151 files · ~140,805 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1452 nodes · 3088 edges · 73 communities (67 shown, 6 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 20 edges (avg confidence: 0.67)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- ops.ts
- Context-Based Routine Creator — Design Spec
- chat.test.ts
- settings_routes.test.ts
- fixer.ts
- reflow.ts
- worker/package.json
- ref_cloudflare_test
- File Structure
- tasks.ts
- prompts.ts
- settings.ts
- routines.ts
- chronotype.ts
- daily.tsx
- offtimes.test.ts
- 2. Execution checklist (brief Step 3)
- Env
- summarize.ts
- milestones_generate.test.ts
- generate.test.ts
- auth-provider.tsx
- README.md
- gateway.ts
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
- context.ts
- TaskDialog.tsx
- tasks_db.test.ts
- routine_read.test.ts
- OfTimeDialog.tsx
- slots.ts
- Review Focus
- index.ts
- offtimes.ts
- reflow.test.ts
- BlockDialog.tsx
- Design — Next.js pivot + Phase B backend
- models.test.ts
- submissions.test.ts
- documents.ts
- devDependencies
- Project Rules — Context-Based Routine Creator
- milestones.ts
- manual_block.test.ts
- 3. Backend additions (the "backend prep")
- Getting started
- Next.js Client Implementation Plan
- Phase B Backend Prep Implementation Plan
- queries.ts
- web/README.md
- api-routine.ts
- web/AGENTS.md
- routine-grid.test.tsx
- app/page.tsx
- api.ts
- compilerOptions
- eslint.config.mjs
- WeekGrid.tsx
- next.config.ts
- ref:stylesheet:web/app/globals.css
- completion.ts
- ChatPane.tsx
- ref_node_assert
- apiRequest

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
- `regenerateRoutine()` --calls--> `apiRequest()`  [EXTRACTED]
  web/lib/api-routine.ts → web/lib/api.ts
- `AccountPage()` --calls--> `useAuth()`  [EXTRACTED]
  web/app/account/account-screen.tsx → web/lib/auth-provider.tsx

## Import Cycles
- 3-file cycle: `web/components/routine/DayColumn.tsx -> web/components/routine/RoutineBlock.tsx -> web/components/routine/WeekGrid.tsx -> web/components/routine/DayColumn.tsx`

## Communities (73 total, 6 thin omitted)

### Community 0 - "ops.ts"
Cohesion: 0.19
Nodes (23): BlockRow, BOARD_END, BOARD_START, clamp(), createBlock(), DEFAULT_WINDOW, firstFreeSlot(), fixedEventSpan() (+15 more)

### Community 1 - "Context-Based Routine Creator — Design Spec"
Cohesion: 0.06
Nodes (30): 10. Hobby budgeting, 11. Rate-budget snapshot, 12. Phased build order (user-set), 13. Explicitly out of scope (for now), 14. Known risks, 1. Overview, 2. Decided architecture, 3. Data model (D1) (+22 more)

### Community 2 - "chat.test.ts"
Cohesion: 0.14
Nodes (11): callModelMock, Change, env, fixtureDraft, jsonHeaders(), post(), postRaw(), PostResult (+3 more)

### Community 3 - "settings_routes.test.ts"
Cohesion: 0.27
Nodes (8): EMPTY_PROFILE, env, getSettings(), jsonHeaders(), putSettings(), SettingsBody, TestEnv, url()

### Community 4 - "fixer.ts"
Cohesion: 0.08
Nodes (36): ChatMessage, invokeFixLoop(), applyPatch(), blockIdSchema, buildFixMessages(), DAY_HELP, fenceSafe(), FixLoopResult (+28 more)

### Community 5 - "reflow.ts"
Cohesion: 0.24
Nodes (14): DayWindow, ScheduleBlockRecord, fits(), overlaps(), place(), reflowOrder(), ReflowResult, reflowRoutine() (+6 more)

### Community 6 - "worker/package.json"
Cohesion: 0.10
Nodes (20): @cloudflare/vitest-plugin, @cloudflare/workers-types, jose, vitest, dependencies, jose, zod, devDependencies (+12 more)

### Community 7 - "ref_cloudflare_test"
Cohesion: 0.13
Nodes (7): ref_cloudflare_test, HttpError, BASE_TIME, env, SeenRequest, BASE_TIME, env

### Community 8 - "File Structure"
Cohesion: 0.11
Nodes (18): File Structure, Global Constraints, Out of Scope (later plans), Phase A — Web Foundation & Routine Generation Implementation Plan, Review Focus, Self-Review Notes, Task 10: Bounded fixer loop, Task 11: Routine review UI (web) (+10 more)

### Community 9 - "tasks.ts"
Cohesion: 0.20
Nodes (17): deleteTask(), getTask(), listTasks(), patchTask(), toTask(), header(), requireAuth(), contextFor() (+9 more)

### Community 10 - "prompts.ts"
Cohesion: 0.13
Nodes (21): DAY_END, DAY_START, blockSchema, buildGenerationMessages(), buildSystemPrompt(), buildUserMessage(), DAY_HELP, fenceSafe() (+13 more)

### Community 11 - "settings.ts"
Cohesion: 0.19
Nodes (19): resolveModel(), getProfileSettings(), setProfileSettings(), chronotypeSchema, contextFor(), dayEndSchema, getSettings(), handleSettings() (+11 more)

### Community 12 - "routines.ts"
Cohesion: 0.11
Nodes (46): windowFromSettings(), acceptRoutine(), getRoutine(), getScheduleBlock(), listBlockSubmissionsBetween(), listScheduleBlocks(), listWeekStarts(), acceptVersion() (+38 more)

### Community 13 - "chronotype.ts"
Cohesion: 0.06
Nodes (51): instant, RoutinePage(), GateState, ProfileGate(), CHRONOTYPES, PlanPreview(), previewRows(), ProfileSetup() (+43 more)

### Community 14 - "daily.tsx"
Cohesion: 0.22
Nodes (9): DailyPage(), dayLabel(), MONTHS, WEEKDAYS, instant, addDaysISO(), DayNav(), DayNavProps (+1 more)

### Community 15 - "offtimes.test.ts"
Cohesion: 0.22
Nodes (13): createOfftime(), deleteOfftime(), env, FixedEventBody, FixedEventListResponse, FixedEventResponse, getOfftimes(), jsonHeaders() (+5 more)

### Community 16 - "2. Execution checklist (brief Step 3)"
Cohesion: 0.13
Nodes (14): 0. Prerequisites status (what gates the run), 1. Configuration (brief Step 1) + boot (brief Step 2), 2. Execution checklist (brief Step 3), 3. Human-required interactions (controller/user), 4. Sign-off, A. Sign-in, B. Tasks — 3 tasks, one with a real PDF, C. Generate + one clarifying round (+6 more)

### Community 17 - "Env"
Cohesion: 0.14
Nodes (9): Env, Context, contextFor(), handleModels(), env, baseEnv, ctx, env (+1 more)

### Community 18 - "summarize.ts"
Cohesion: 0.23
Nodes (12): getDocument(), insertDocumentFact(), markDocumentFailed(), recordDocumentAttempt(), queue(), extractJson(), factsSchema, handleSummarizeBatch() (+4 more)

### Community 19 - "milestones_generate.test.ts"
Cohesion: 0.18
Nodes (8): callModelMock, env, fixtureDraft, GeneratedMilestone, post(), PostResult, TestEnv, url()

### Community 20 - "generate.test.ts"
Cohesion: 0.15
Nodes (10): MIN_DAY_OF_WEEK, callModelMock, createTask(), env, jsonHeaders(), post(), PostResult, RoutineRow (+2 more)

### Community 21 - "auth-provider.tsx"
Cohesion: 0.16
Nodes (19): LoginPage(), AuthContext, AuthContextValue, AuthController, AuthProvider(), AuthStateSnapshot, base64UrlDecode(), createAuthState() (+11 more)

### Community 22 - "README.md"
Cohesion: 0.15
Nodes (12): Architecture, Deployment, Design notes, Documentation, Environment variables, Highlights, Project structure, Status (+4 more)

### Community 23 - "gateway.ts"
Cohesion: 0.05
Nodes (42): buckets, callModel(), DeltaCallback, fetchWithTimeout(), GENERATION_TIMEOUT_MS, isAbortError(), ModelRequest, RateLimitedError (+34 more)

### Community 24 - "chat.ts"
Cohesion: 0.06
Nodes (50): clearAllUserData(), deleteAllRoutines(), toFixedEvent(), updateFixedEvent(), Action, actionFromRecord(), availableHoursSchema, BARE_DAY_LIST (+42 more)

### Community 25 - "Model bake-off — 2026-12-07 (spec §5)"
Cohesion: 0.18
Nodes (10): Addendum — live registry probe (2026-12-07, Task 6.5), Follow-up diagnostics on the three 0-run candidates, Method, Methodology correction (first, discarded run), Model bake-off — 2026-12-07 (spec §5), Results (real run output), Scoring notes, Vision check (+2 more)

### Community 26 - "account-screen.tsx"
Cohesion: 0.19
Nodes (10): AccountController, AccountDeps, AccountPage(), AccountSnapshot, createAccountController(), INITIAL, initialsFor(), PROFILE (+2 more)

### Community 27 - "bakeoff.mjs"
Cohesion: 0.13
Nodes (21): ref_node_path, ref_node_url, ref_node_zlib, callNim(), crc32(), CRC_TABLE, DAY_MS(), DAY_OF_WEEK_BY_ABBR (+13 more)

### Community 28 - "Review Focus"
Cohesion: 0.18
Nodes (11): Review Focus, Task 1: Milestones schema + queries, Task 2: Off-timings routes (fixed events CRUD), Task 3: Milestones routes, Task 4: Model registry + settings extension, Task 5: Model bake-off + VL check, Task 6.5 (AMENDMENT, user-approved 2026-12-07): Registry → nemotron-only, Task 6: Generation route model parameter (+3 more)

### Community 29 - "middleware/auth.ts"
Cohesion: 0.15
Nodes (12): getGoogleJwks(), GOOGLE_ISSUERS, GOOGLE_JWKS_URL, GoogleProfile, issueSession(), Session, verifyGoogleIdToken(), handleAuthSession() (+4 more)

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

### Community 34 - "context.ts"
Cohesion: 0.31
Nodes (10): availableHoursOf(), buildGenerationContext(), GenerationContext, REPLAN_FEEDBACK_LIMIT, toUserSettings(), PromptFixedEvent, FixedEventRecord, getDocsForTasks() (+2 more)

### Community 35 - "TaskDialog.tsx"
Cohesion: 0.07
Nodes (46): ConfirmDelete(), ConfirmDeleteProps, quickCreate(), BASE_FIELDS, ORIGINAL, deadlineLabel(), factsFor(), TaskCard() (+38 more)

### Community 36 - "tasks_db.test.ts"
Cohesion: 0.24
Nodes (9): GenerationContext, DocFact, insertReplanFeedback(), setRoutineStatus(), Task, TaskDraft, dbEnv, draft (+1 more)

### Community 37 - "routine_read.test.ts"
Cohesion: 0.24
Nodes (8): NewScheduleBlock, draft, env, get(), HttpResult, patch(), TestEnv, url()

### Community 38 - "OfTimeDialog.tsx"
Cohesion: 0.07
Nodes (47): byStartTime(), formatMinutes(), OffTimesPage(), weeklyMinutes(), instant, DAY_CHIP_LABELS, DayChips(), DayChipsProps (+39 more)

### Community 39 - "slots.ts"
Cohesion: 0.12
Nodes (30): bandTime(), DayColumn(), DayColumnProps, Header(), HOURS, OfftimeBand, BlockCallbacks, blockPlacement() (+22 more)

### Community 40 - "Review Focus"
Cohesion: 0.20
Nodes (10): Review Focus, Task 1: Worker — routine read + block save routes, Task 2: Web scaffold — tokens, API client, shell, Task 3: Auth — Google sign-in + route guard, Task 4: Tasks screen — CRUD, edit dialog, client-side documents, Task 5: Routine grid — render, drag, resize, persistence, Task 6: AI chat pane + model selector (+ worker `GET /api/models`), Task 7: Daily milestones screen (+2 more)

### Community 41 - "index.ts"
Cohesion: 0.40
Nodes (9): corsHeaders(), fetch(), isAllowedOrigin(), withCors(), handleDevSession(), contextFor(), DOCUMENTS_PATH, handleDocuments() (+1 more)

### Community 42 - "offtimes.ts"
Cohesion: 0.24
Nodes (15): deleteFixedEvent(), assertRecurRule(), contextFor(), createBodySchema, createEvent(), handleOfftimes(), hhmmSchema, listEvents() (+7 more)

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
Cohesion: 0.15
Nodes (14): DEFAULT_MODEL, DEFAULT_MODEL_ID, DEFAULT_SPEC, ModelSpec, REGISTRY, env, TestEnv, env (+6 more)

### Community 47 - "submissions.test.ts"
Cohesion: 0.39
Nodes (6): env, headers(), listSubmissions(), putSubmission(), TestEnv, url()

### Community 48 - "documents.ts"
Cohesion: 0.36
Nodes (8): insertPendingDocument(), listDocumentsForTask(), createBodySchema, createDocument(), documentIdFor(), listDocuments(), parseBody(), validationMessage()

### Community 49 - "devDependencies"
Cohesion: 0.06
Nodes (35): eslint, eslint-config-next, next, pdfjs-dist, react, react-dom, tailwindcss, @tailwindcss/turbopack (+27 more)

### Community 50 - "Project Rules — Context-Based Routine Creator"
Cohesion: 0.33
Nodes (5): Graphify (token-saving protocol — MANDATORY), Hard constraints (from the spec), Project Rules — Context-Based Routine Creator, Source of truth, Subagent model policy (MANDATORY)

### Community 51 - "milestones.ts"
Cohesion: 0.08
Nodes (44): countMilestonesForDay(), getMilestone(), insertMilestone(), insertMilestoneDocument(), listMilestoneDocuments(), listMilestoneDocumentsForDay(), listMilestonesBetween(), listMilestonesForDay() (+36 more)

### Community 52 - "manual_block.test.ts"
Cohesion: 0.47
Nodes (5): createTask(), env, headers(), request(), TestEnv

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
Cohesion: 0.07
Nodes (26): BlockSubmission, ClearedDataCounts, DocFactRow, DocumentRecord, DocumentState, DocumentStateRow, FIXED_EVENT_PATCH_COLUMNS, FixedEventRow (+18 more)

### Community 58 - "web/README.md"
Cohesion: 0.50
Nodes (3): Deploy on Vercel, Getting Started, Learn More

### Community 59 - "api-routine.ts"
Cohesion: 0.11
Nodes (25): GenerateCTA(), GenerateCTAProps, GenerationHandlers, routeGenerationResult(), QuestionsPanel(), QuestionsPanelProps, RoutineGridController, ApplyWindowResult (+17 more)

### Community 61 - "routine-grid.test.tsx"
Cohesion: 0.14
Nodes (12): ref_node_fs, BLOCK_A, BLOCK_B, BOUNDS_CLAMPED, BOUNDS_DROPPED, wireGenerateFlow(), createRoutineGridController(), LatestRoutinePayload (+4 more)

### Community 63 - "api.ts"
Cohesion: 0.10
Nodes (19): ref_node_test, ApiError, events, seen, HttpMethod, acceptRoutine(), deleteTask(), FetchStub (+11 more)

### Community 64 - "compilerOptions"
Cohesion: 0.07
Nodes (29): dom, dom.iterable, esnext, **/*.mts, .next/dev/types/**/*.ts, next-env.d.ts, .next/types/**/*.ts, node_modules (+21 more)

### Community 66 - "WeekGrid.tsx"
Cohesion: 0.09
Nodes (19): bannerFor(), COLUMNS, GenerationViolation, GridStatus, hhmm(), hourIsOff(), hourLabel(), HOURS (+11 more)

### Community 69 - "completion.ts"
Cohesion: 0.19
Nodes (21): WeekGrid(), QUICK_ADD_ERROR, QuickAdd(), QuickAddProps, createBlock(), CreateBlockInput, addDaysISO(), blockCompletion() (+13 more)

### Community 70 - "ChatPane.tsx"
Cohesion: 0.07
Nodes (45): ChangesBanner(), mockDeps(), okResult(), activityFor(), ChatMessage, ChatPane(), ChatPaneController, ChatPaneDeps (+37 more)

### Community 73 - "apiRequest"
Cohesion: 0.10
Nodes (33): milestoneFixture(), mockDeps(), clearGenerationGuard(), generationGuard, guardKey(), hasAttempted(), markAttempted(), createDailyScreenController() (+25 more)

## Knowledge Gaps
- **523 isolated node(s):** `PROFILE`, `AccountSnapshot`, `INITIAL`, `instant`, `ProxyContext` (+518 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `createRoutineGridController()` connect `routine-grid.test.tsx` to `ops.ts`, `WeekGrid.tsx`, `completion.ts`?**
  _High betweenness centrality (0.304) - this node is a cross-community bridge._
- **Why does `resizeBlock()` connect `ops.ts` to `chat.ts`, `routines.ts`, `routine-grid.test.tsx`, `ops.test.ts`?**
  _High betweenness centrality (0.152) - this node is a cross-community bridge._
- **Why does `moveBlock()` connect `ops.ts` to `chat.ts`, `routines.ts`, `routine-grid.test.tsx`, `ops.test.ts`?**
  _High betweenness centrality (0.152) - this node is a cross-community bridge._
- **Are the 7 inferred relationships involving `callModel()` (e.g. with `chat.test.ts` and `fixer_route.test.ts`) actually correct?**
  _`callModel()` has 7 INFERRED edges - model-reasoned connections that need verification._
- **What connects `PROFILE`, `AccountSnapshot`, `INITIAL` to the rest of the system?**
  _523 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Context-Based Routine Creator — Design Spec` be split into smaller, more focused modules?**
  _Cohesion score 0.06451612903225806 - nodes in this community are weakly interconnected._
- **Should `chat.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.13725490196078433 - nodes in this community are weakly interconnected._