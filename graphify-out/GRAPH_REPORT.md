# Graph Report - Context_Based_Routine_Creator  (2026-12-11)

## Corpus Check
- 127 files · ~114,421 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .example 2, (none) 2, .ico 1)

## Summary
- 1211 nodes · 2863 edges · 51 communities (50 shown, 1 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 31 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `94799934`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- createRoutineGridController
- index.ts
- account-screen.tsx
- models.test.ts
- fixer.ts
- react
- milestones_routes.test.ts
- gateway.ts
- tasks.ts
- ops.ts
- Env
- routines.ts
- apiRequest
- chat_stream.test.ts
- offtimes.test.ts
- vitest
- summarize.ts
- milestones_generate.test.ts
- chat.test.ts
- auth-provider.tsx
- fixer_route.test.ts
- chat.ts
- documents.ts
- bakeoff.mjs
- middleware/auth.ts
- ops.test.ts
- 0001_init.sql
- context.ts
- TaskDialog.tsx
- summarize.test.ts
- OfTimeDialog.tsx
- createRoutineGridController
- tasks_db.test.ts
- offtimes.ts
- settings_routes.test.ts
- StatusChip.tsx
- web/package.json
- queries.ts
- routines_model.test.ts
- queries.ts
- api-routine.ts
- routine-grid.test.tsx
- api.ts
- compilerOptions
- WeekGrid.tsx
- WeekGrid
- ChatPane.tsx
- DayColumn.tsx
- gateway_stream.test.ts
- apiRequest
- ChatPane.tsx

## God Nodes (most connected - your core abstractions)
1. `HttpError` - 73 edges
2. `Env` - 43 edges
3. `vitest` - 42 edges
4. `apiRequest()` - 36 edges
5. `runTool()` - 26 edges
6. `callModel()` - 25 edges
7. `react` - 24 edges
8. `requireAuth()` - 19 edges
9. `issueSession()` - 18 edges
10. `performGeneration()` - 17 edges

## Surprising Connections (you probably didn't know these)
- `regenerateRoutine()` --calls--> `apiRequest()`  [EXTRACTED]
  web/lib/api-routine.ts → web/lib/api.ts
- `onAttach()` --calls--> `extractDocument()`  [EXTRACTED]
  web/components/tasks/TaskDialog.tsx → web/lib/extract.ts
- `route()` --calls--> `routeGenerationResult()`  [EXTRACTED]
  web/components/routine/routine-grid.test.tsx → web/components/routine/GenerateCTA.tsx
- `runTool()` --calls--> `insertTask()`  [EXTRACTED]
  worker/src/routes/chat.ts → worker/src/db/queries.ts
- `createTask()` --calls--> `insertTask()`  [EXTRACTED]
  worker/src/routes/tasks.ts → worker/src/db/queries.ts

## Import Cycles
- None detected.

## Communities (51 total, 1 thin omitted)

### Community 0 - "createRoutineGridController"
Cohesion: 0.25
Nodes (14): bannerFor(), createRoutineGridController(), emit(), load(), manualRefresh(), persistOptimistic(), reportGeneration(), resizeBlock() (+6 more)

### Community 1 - "index.ts"
Cohesion: 0.33
Nodes (11): corsHeaders(), fetch(), isAllowedOrigin(), withCors(), requireAuth(), handleMilestones(), listDocuments(), contextFor() (+3 more)

### Community 2 - "account-screen.tsx"
Cohesion: 0.12
Nodes (17): AccountController, AccountDeps, AccountPage(), AccountSnapshot, createAccountController(), emit(), errorText(), INITIAL (+9 more)

### Community 3 - "models.test.ts"
Cohesion: 0.15
Nodes (14): DEFAULT_MODEL, DEFAULT_MODEL_ID, DEFAULT_SPEC, ModelSpec, REGISTRY, env, TestEnv, env (+6 more)

### Community 4 - "fixer.ts"
Cohesion: 0.05
Nodes (47): invokeFixLoop(), applyPatch(), blockIdSchema, buildFixMessages(), DAY_HELP, fenceSafe(), FixLoopResult, hhmmSchema (+39 more)

### Community 5 - "react"
Cohesion: 0.11
Nodes (18): geistMono, geistSans, metadata, RootLayout(), createRefreshController(), RefreshProvider(), RoutineRefresh, RoutineRefreshContext (+10 more)

### Community 6 - "milestones_routes.test.ts"
Cohesion: 0.22
Nodes (8): DocumentBody, env, ListResponse, MilestoneBody, request(), TestEnv, url(), UTC_TODAY

### Community 7 - "gateway.ts"
Cohesion: 0.14
Nodes (16): buckets, callModel(), ChatMessage, DeltaCallback, fetchWithTimeout(), GENERATION_TIMEOUT_MS, isAbortError(), ModelRequest (+8 more)

### Community 9 - "tasks.ts"
Cohesion: 0.23
Nodes (15): deleteTask(), getTask(), listTasks(), patchTask(), toTask(), contextFor(), createBodySchema, createTask() (+7 more)

### Community 10 - "ops.ts"
Cohesion: 0.09
Nodes (36): BlockRow, clamp(), DAY_END, DAY_START, firstFreeSlot(), fixedEventSpan(), loadContext(), LoadResult (+28 more)

### Community 11 - "Env"
Cohesion: 0.24
Nodes (10): Env, Context, Session, ToolContext, contextFor(), getSettings(), hhmmSchema, readEdge() (+2 more)

### Community 12 - "routines.ts"
Cohesion: 0.08
Nodes (39): resolveModel(), acceptRoutine(), getRoutine(), getScheduleBlock(), listScheduleBlocks(), ScheduleBlockRecord, setProfileSettings(), toRoutine() (+31 more)

### Community 13 - "apiRequest"
Cohesion: 0.22
Nodes (12): ModelSelector(), handleChange(), shouldLoadModels(), apiRequest(), listModels(), ModelInfo, getSettings(), putSettings() (+4 more)

### Community 15 - "offtimes.test.ts"
Cohesion: 0.22
Nodes (13): createOfftime(), deleteOfftime(), env, FixedEventBody, FixedEventListResponse, FixedEventResponse, getOfftimes(), jsonHeaders() (+5 more)

### Community 17 - "vitest"
Cohesion: 0.14
Nodes (7): jose, vitest, env, baseEnv, ctx, env, TestEnv

### Community 18 - "summarize.ts"
Cohesion: 0.23
Nodes (12): getDocument(), insertDocumentFact(), markDocumentFailed(), recordDocumentAttempt(), queue(), extractJson(), factsSchema, handleSummarizeBatch() (+4 more)

### Community 19 - "milestones_generate.test.ts"
Cohesion: 0.18
Nodes (8): callModelMock, env, fixtureDraft, GeneratedMilestone, post(), PostResult, TestEnv, url()

### Community 20 - "chat.test.ts"
Cohesion: 0.14
Nodes (11): callModelMock, Change, env, fixtureDraft, jsonHeaders(), post(), postRaw(), PostResult (+3 more)

### Community 21 - "auth-provider.tsx"
Cohesion: 0.09
Nodes (21): LoginPage(), AuthContext, AuthContextValue, AuthController, AuthStateSnapshot, base64UrlDecode(), createLoginRedirector(), getAuthController() (+13 more)

### Community 23 - "fixer_route.test.ts"
Cohesion: 0.13
Nodes (13): callModelMock, createTask(), env, FixerSnapshot, fixerSnapshot(), jsonHeaders(), post(), PostResult (+5 more)

### Community 24 - "chat.ts"
Cohesion: 0.07
Nodes (43): clearAllUserData(), deleteAllRoutines(), Action, availableHoursSchema, BARE_DAY_LIST, buildSystemPrompt(), canonicalJson(), chatBodySchema (+35 more)

### Community 26 - "documents.ts"
Cohesion: 0.29
Nodes (11): insertPendingDocument(), listDocumentsForTask(), contextFor(), createBodySchema, createDocument(), documentIdFor(), DOCUMENTS_PATH, handleDocuments() (+3 more)

### Community 27 - "bakeoff.mjs"
Cohesion: 0.06
Nodes (36): @cloudflare/vitest-plugin, @cloudflare/workers-types, wrangler, zod, dependencies, jose@^6.2.19, zod@^4.6.7, devDependencies (+28 more)

### Community 29 - "middleware/auth.ts"
Cohesion: 0.16
Nodes (11): getGoogleJwks(), GOOGLE_ISSUERS, GOOGLE_JWKS_URL, GoogleProfile, issueSession(), verifyGoogleIdToken(), handleAuthSession(), handleDevSession() (+3 more)

### Community 30 - "ops.test.ts"
Cohesion: 0.16
Nodes (20): insertFixedEvent(), insertRoutine(), insertScheduleBlocks(), insertTask(), NewScheduleBlock, seedEverything(), seedFixture(), seedTwoRoutineVersions() (+12 more)

### Community 33 - "0001_init.sql"
Cohesion: 0.18
Nodes (14): fixed_events, idx_schedule_blocks_routine, idx_tasks_type, profiles, replan_feedback, routines, schedule_blocks, task_documents (+6 more)

### Community 34 - "context.ts"
Cohesion: 0.20
Nodes (15): availableHoursOf(), buildGenerationContext(), GenerationContext, REPLAN_FEEDBACK_LIMIT, toUserSettings(), PromptFixedEvent, FixedEventRecord, getDocsForTasks() (+7 more)

### Community 35 - "TaskDialog.tsx"
Cohesion: 0.07
Nodes (54): react, instant, Page(), TasksPage(), confirmRemove(), load(), onSaved(), openEdit() (+46 more)

### Community 36 - "summarize.test.ts"
Cohesion: 0.23
Nodes (11): callModelMock, createTask(), DocRow, env, getRow(), jsonHeaders(), postDocument(), PostResult (+3 more)

### Community 38 - "OfTimeDialog.tsx"
Cohesion: 0.07
Nodes (45): OffTimesPage(), confirmRemove(), load(), instant, Page(), DAY_CHIP_LABELS, DayChips(), DayChipsProps (+37 more)

### Community 39 - "createRoutineGridController"
Cohesion: 0.19
Nodes (18): formatMinutes(), RoutineBlock(), onPointerMove(), onPointerUp(), moveBlock(), columnDay(), applyDrag(), clamp() (+10 more)

### Community 40 - "tasks_db.test.ts"
Cohesion: 0.24
Nodes (9): GenerationContext, DocFact, insertReplanFeedback(), setRoutineStatus(), Task, TaskDraft, dbEnv, draft (+1 more)

### Community 42 - "offtimes.ts"
Cohesion: 0.24
Nodes (16): deleteFixedEvent(), updateFixedEvent(), HttpError, assertRecurRule(), contextFor(), createBodySchema, createEvent(), handleOfftimes() (+8 more)

### Community 43 - "settings_routes.test.ts"
Cohesion: 0.31
Nodes (7): env, getSettings(), jsonHeaders(), putSettings(), SettingsBody, TestEnv, url()

### Community 44 - "StatusChip.tsx"
Cohesion: 0.50
Nodes (4): chipColor(), DOT, StatusChip(), StatusChipProps

### Community 49 - "web/package.json"
Cohesion: 0.05
Nodes (46): eslint, eslint-config-next, next, react-dom, tailwindcss, @tailwindcss/turbopack, @types/node, @types/react (+38 more)

### Community 51 - "queries.ts"
Cohesion: 0.11
Nodes (31): countMilestonesForDay(), getMilestone(), insertMilestone(), insertMilestoneDocument(), listMilestoneDocuments(), listMilestoneDocumentsForDay(), listMilestonesForDay(), setMilestoneDone() (+23 more)

### Community 52 - "routines_model.test.ts"
Cohesion: 0.27
Nodes (8): callModelMock, createTask(), env, jsonHeaders(), post(), PostResult, TestEnv, url()

### Community 57 - "queries.ts"
Cohesion: 0.08
Nodes (25): ClearedDataCounts, DocFactRow, DocumentRecord, DocumentState, DocumentStateRow, FIXED_EVENT_PATCH_COLUMNS, FixedEventRow, Milestone (+17 more)

### Community 59 - "api-routine.ts"
Cohesion: 0.31
Nodes (10): GenerateCTA(), onGenerate(), GenerateCTAProps, GenerationHandlers, routeGenerationResult(), QuestionsPanel(), onSubmit(), QuestionsPanelProps (+2 more)

### Community 61 - "routine-grid.test.tsx"
Cohesion: 0.15
Nodes (8): BLOCK_A, BLOCK_B, BOUNDS_CLAMPED, BOUNDS_DROPPED, wireGenerateFlow(), route(), LatestRoutinePayload, RoutineGridSnapshot

### Community 63 - "api.ts"
Cohesion: 0.12
Nodes (21): events, seen, HttpMethod, readJsonBody(), FetchStub, createAuthState(), attachUnauthorizedListener(), onUnauthorized() (+13 more)

### Community 64 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib (+11 more)

### Community 66 - "WeekGrid.tsx"
Cohesion: 0.12
Nodes (20): GenerationViolation, GridStatus, HOURS, INITIAL_SNAPSHOT, MIN_PER_PX, NO_BLOCKS_SURVIVED, PX_PER_HOUR, RoutineGridController (+12 more)

### Community 69 - "WeekGrid"
Cohesion: 0.22
Nodes (7): instant, Page(), RoutinePage(), padHour(), useGridMetrics(), rect(), WeekGrid()

### Community 70 - "ChatPane.tsx"
Cohesion: 0.10
Nodes (23): ChangesBanner(), activityFor(), ChatMessage, ChatPane(), ChatPaneController, ChatPaneSnapshot, createChatController(), emit() (+15 more)

### Community 71 - "DayColumn.tsx"
Cohesion: 0.25
Nodes (12): DayColumn(), DayColumnProps, HOURS, todayNumber(), BlockCallbacks, blockPlacement(), KIND_CLASS, RoutineBlockProps (+4 more)

### Community 72 - "gateway_stream.test.ts"
Cohesion: 0.29
Nodes (3): BASE_TIME, env, SeenRequest

### Community 73 - "apiRequest"
Cohesion: 0.06
Nodes (54): pdfjs-dist, DailyPage(), instant, Page(), milestoneFixture(), mockDeps(), addDaysISO(), DayNav() (+46 more)

### Community 77 - "ChatPane.tsx"
Cohesion: 0.14
Nodes (17): mockDeps(), okResult(), ChatPaneDeps, ApiError, applyStreamEvent(), chatBody(), ChatResult, ChatStreamEvent (+9 more)

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `account-screen.tsx`, `models.test.ts`, `fixer.ts`, `milestones_routes.test.ts`, `gateway.ts`, `apiRequest`, `chat_stream.test.ts`, `offtimes.test.ts`, `milestones_generate.test.ts`, `chat.test.ts`, `auth-provider.tsx`, `fixer_route.test.ts`, `bakeoff.mjs`, `middleware/auth.ts`, `ops.test.ts`, `TaskDialog.tsx`, `summarize.test.ts`, `OfTimeDialog.tsx`, `createRoutineGridController`, `tasks_db.test.ts`, `settings_routes.test.ts`, `queries.ts`, `routines_model.test.ts`, `routine-grid.test.tsx`, `api.ts`, `gateway_stream.test.ts`, `apiRequest`, `ChatPane.tsx`?**
  _High betweenness centrality (0.501) - this node is a cross-community bridge._
- **Should `account-screen.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1164021164021164 - nodes in this community are weakly interconnected._
- **Why does `react` connect `TaskDialog.tsx` to `account-screen.tsx`, `WeekGrid.tsx`, `react`, `OfTimeDialog.tsx`, `ChatPane.tsx`, `DayColumn.tsx`, `apiRequest`, `apiRequest`, `web/package.json`, `auth-provider.tsx`, `api-routine.ts`?**
  _High betweenness centrality (0.102) - this node is a cross-community bridge._
- **Should `models.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.14619883040935672 - nodes in this community are weakly interconnected._
- **Why does `HttpError` connect `offtimes.ts` to `index.ts`, `context.ts`, `models.test.ts`, `fixer.ts`, `gateway.ts`, `gateway_stream.test.ts`, `tasks.ts`, `ops.ts`, `Env`, `routines.ts`, `queries.ts`, `chat.ts`, `documents.ts`, `middleware/auth.ts`, `ops.test.ts`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Should `fixer.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05191256830601093 - nodes in this community are weakly interconnected._
- **Should `react` be split into smaller, more focused modules?**
  _Cohesion score 0.10541310541310542 - nodes in this community are weakly interconnected._