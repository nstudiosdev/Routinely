# Graph Report - Context_Based_Routine_Creator  (2026-12-11)

## Corpus Check
- 127 files · ~113,420 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .example 2, (none) 2, .ico 1)

## Summary
- 1206 nodes · 2843 edges · 62 communities (61 shown, 1 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 31 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `544b345c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- createRoutineGridController
- fixer.ts
- account-screen.tsx
- models.test.ts
- rules.ts
- react
- extract.ts
- gateway.ts
- fixer.test.ts
- tasks.ts
- ops.ts
- settings.ts
- routines.ts
- apiRequest
- chat_stream.test.ts
- offtimes.test.ts
- tasks.tsx
- Env
- summarize.ts
- milestones_generate.test.ts
- chat.test.ts
- auth-provider.test.tsx
- Task
- fixer_route.test.ts
- chat.ts
- task-dialog.test.tsx
- HttpError
- bakeoff.mjs
- settings.ts
- middleware/auth.ts
- ops.test.ts
- summarize.ts
- QuickAdd.tsx
- 0001_init.sql
- context.ts
- TaskDialog.tsx
- summarize.test.ts
- TaskDialog
- OfTimeDialog.tsx
- createRoutineGridController
- tasks_db.test.ts
- routine_read.test.ts
- offtimes.ts
- settings_routes.test.ts
- StatusChip.tsx
- zod
- web/package.json
- queries.ts
- routines_model.test.ts
- queries.ts
- api-routine.ts
- routine-grid.test.tsx
- auth-provider.tsx
- api.ts
- compilerOptions
- WeekGrid.tsx
- WeekGrid
- chat-pane.test.tsx
- DayColumn.tsx
- vitest
- apiRequest
- ChatPane.tsx

## God Nodes (most connected - your core abstractions)
1. `HttpError` - 73 edges
2. `Env` - 43 edges
3. `vitest` - 42 edges
4. `apiRequest()` - 36 edges
5. `runTool()` - 25 edges
6. `callModel()` - 25 edges
7. `react` - 24 edges
8. `requireAuth()` - 19 edges
9. `issueSession()` - 18 edges
10. `performGeneration()` - 17 edges

## Surprising Connections (you probably didn't know these)
- `route()` --calls--> `routeGenerationResult()`  [EXTRACTED]
  web/components/routine/routine-grid.test.tsx → web/components/routine/GenerateCTA.tsx
- `onAttach()` --calls--> `extractDocument()`  [EXTRACTED]
  web/components/tasks/TaskDialog.tsx → web/lib/extract.ts
- `regenerateRoutine()` --calls--> `apiRequest()`  [EXTRACTED]
  web/lib/api-routine.ts → web/lib/api.ts
- `GenerationHandlers` --references--> `GenerateRoutineResult`  [EXTRACTED]
  web/components/routine/GenerateCTA.tsx → web/lib/api-routine.ts
- `QuestionsPanelProps` --inherits--> `GenerationHandlers`  [EXTRACTED]
  web/components/routine/QuestionsPanel.tsx → web/components/routine/GenerateCTA.tsx

## Import Cycles
- None detected.

## Communities (62 total, 1 thin omitted)

### Community 0 - "createRoutineGridController"
Cohesion: 0.25
Nodes (14): bannerFor(), createRoutineGridController(), emit(), load(), manualRefresh(), persistOptimistic(), reportGeneration(), resizeBlock() (+6 more)

### Community 1 - "fixer.ts"
Cohesion: 0.16
Nodes (17): ChatMessage, invokeFixLoop(), applyPatch(), blockIdSchema, buildFixMessages(), DAY_HELP, fenceSafe(), FixLoopResult (+9 more)

### Community 2 - "account-screen.tsx"
Cohesion: 0.12
Nodes (17): AccountController, AccountDeps, AccountPage(), AccountSnapshot, createAccountController(), emit(), errorText(), INITIAL (+9 more)

### Community 3 - "models.test.ts"
Cohesion: 0.15
Nodes (14): DEFAULT_MODEL, DEFAULT_MODEL_ID, DEFAULT_SPEC, ModelSpec, REGISTRY, env, TestEnv, env (+6 more)

### Community 4 - "rules.ts"
Cohesion: 0.15
Nodes (13): ALL_DAYS, DAY_OF_WEEK_LABELS, eventSpanMinutes(), MAX_DAY_OF_WEEK, MIN_DAY_OF_WEEK, RRULE_WEEKDAY_CODES, RRULE_WEEKDAYS, toMinutes() (+5 more)

### Community 5 - "react"
Cohesion: 0.12
Nodes (16): react, geistMono, geistSans, metadata, RootLayout(), createRefreshController(), RefreshProvider(), RoutineRefresh (+8 more)

### Community 6 - "extract.ts"
Cohesion: 0.16
Nodes (14): pdfjs-dist, ProofAttach(), onPick(), ProofAttachProps, ProofSubmitDeps, submitProof(), MilestoneDocument, extensionOf() (+6 more)

### Community 7 - "gateway.ts"
Cohesion: 0.21
Nodes (12): buckets, callModel(), DeltaCallback, fetchWithTimeout(), isAbortError(), ModelRequest, RateLimitedError, readEventStream() (+4 more)

### Community 8 - "fixer.test.ts"
Cohesion: 0.20
Nodes (9): MAX_FIX_ITERATIONS, block(), callModelMock, env, FIXED, overlappingBlocks(), SETTINGS, TASK (+1 more)

### Community 9 - "tasks.ts"
Cohesion: 0.23
Nodes (15): deleteTask(), getTask(), listTasks(), patchTask(), toTask(), contextFor(), createBodySchema, createTask() (+7 more)

### Community 10 - "ops.ts"
Cohesion: 0.19
Nodes (18): BlockRow, clamp(), DAY_END, DAY_START, firstFreeSlot(), fixedEventSpan(), loadContext(), LoadResult (+10 more)

### Community 11 - "settings.ts"
Cohesion: 0.27
Nodes (13): resolveModel(), getProfileSettings(), setProfileSettings(), contextFor(), getSettings(), handleSettings(), hhmmSchema, parseBody() (+5 more)

### Community 12 - "routines.ts"
Cohesion: 0.10
Nodes (35): acceptRoutine(), getRoutine(), getScheduleBlock(), insertReplanFeedback(), listScheduleBlocks(), ScheduleBlockRecord, toRoutine(), acceptVersion() (+27 more)

### Community 13 - "apiRequest"
Cohesion: 0.22
Nodes (12): ModelSelector(), handleChange(), shouldLoadModels(), apiRequest(), listModels(), ModelInfo, getSettings(), putSettings() (+4 more)

### Community 15 - "offtimes.test.ts"
Cohesion: 0.22
Nodes (13): createOfftime(), deleteOfftime(), env, FixedEventBody, FixedEventListResponse, FixedEventResponse, getOfftimes(), jsonHeaders() (+5 more)

### Community 16 - "tasks.tsx"
Cohesion: 0.26
Nodes (13): instant, Page(), TasksPage(), confirmRemove(), load(), onSaved(), openEdit(), ConfirmDelete() (+5 more)

### Community 17 - "Env"
Cohesion: 0.20
Nodes (7): jose, Env, Context, contextFor(), env, baseEnv, ctx

### Community 18 - "summarize.ts"
Cohesion: 0.23
Nodes (12): getDocument(), insertDocumentFact(), markDocumentFailed(), recordDocumentAttempt(), queue(), extractJson(), factsSchema, handleSummarizeBatch() (+4 more)

### Community 19 - "milestones_generate.test.ts"
Cohesion: 0.18
Nodes (8): callModelMock, env, fixtureDraft, GeneratedMilestone, post(), PostResult, TestEnv, url()

### Community 20 - "chat.test.ts"
Cohesion: 0.14
Nodes (11): callModelMock, Change, env, fixtureDraft, jsonHeaders(), post(), postRaw(), PostResult (+3 more)

### Community 21 - "auth-provider.test.tsx"
Cohesion: 0.14
Nodes (9): createLoginRedirector(), shouldRedirectToLogin(), DEV_SESSION_JWT, FakeWindow, GisCallback, GisMock, SeenRequest, SESSION_JWT (+1 more)

### Community 22 - "Task"
Cohesion: 0.31
Nodes (8): ConfirmDeleteProps, QuickAddProps, factsFor(), TaskCard(), TaskCardProps, TaskList(), TaskListProps, Task

### Community 23 - "fixer_route.test.ts"
Cohesion: 0.13
Nodes (13): callModelMock, createTask(), env, FixerSnapshot, fixerSnapshot(), jsonHeaders(), post(), PostResult (+5 more)

### Community 24 - "chat.ts"
Cohesion: 0.06
Nodes (46): deleteAllRoutines(), listFixedEvents(), toFixedEvent(), updateFixedEvent(), Session, Action, availableHoursSchema, BARE_DAY_LIST (+38 more)

### Community 25 - "task-dialog.test.tsx"
Cohesion: 0.25
Nodes (9): BASE_FIELDS, ORIGINAL, buildCreateInput(), buildUpdatePatch(), parseAmount(), submitTaskDialog(), onSave(), TaskDialogFields (+1 more)

### Community 26 - "HttpError"
Cohesion: 0.20
Nodes (21): insertPendingDocument(), listDocumentsForTask(), corsHeaders(), fetch(), isAllowedOrigin(), withCors(), HttpError, requireAuth() (+13 more)

### Community 27 - "bakeoff.mjs"
Cohesion: 0.07
Nodes (32): @cloudflare/vitest-plugin, @cloudflare/workers-types, wrangler, devDependencies, @cloudflare/vitest-plugin@^1.0.0, @cloudflare/workers-types@^5.20261201.1, vitest@^4.1.12, wrangler@^4.170.0 (+24 more)

### Community 28 - "settings.ts"
Cohesion: 0.15
Nodes (18): blockSchema, buildGenerationMessages(), buildSystemPrompt(), buildUserMessage(), DAY_HELP, fenceSafe(), GenerationOutcome, hardWindow() (+10 more)

### Community 29 - "middleware/auth.ts"
Cohesion: 0.16
Nodes (11): getGoogleJwks(), GOOGLE_ISSUERS, GOOGLE_JWKS_URL, GoogleProfile, issueSession(), verifyGoogleIdToken(), handleAuthSession(), handleDevSession() (+3 more)

### Community 30 - "ops.test.ts"
Cohesion: 0.25
Nodes (13): insertFixedEvent(), insertRoutine(), insertScheduleBlocks(), insertTask(), NewScheduleBlock, performGeneration(), seedFixture(), seedTwoRoutineVersions() (+5 more)

### Community 31 - "summarize.ts"
Cohesion: 0.16
Nodes (9): callModelMock, createTask(), env, jsonHeaders(), post(), PostResult, RoutineRow, TestEnv (+1 more)

### Community 32 - "QuickAdd.tsx"
Cohesion: 0.47
Nodes (5): QUICK_ADD_ERROR, QuickAdd(), submit(), quickCreate(), createTask()

### Community 33 - "0001_init.sql"
Cohesion: 0.18
Nodes (14): fixed_events, idx_schedule_blocks_routine, idx_tasks_type, profiles, replan_feedback, routines, schedule_blocks, task_documents (+6 more)

### Community 34 - "context.ts"
Cohesion: 0.27
Nodes (10): availableHoursOf(), buildGenerationContext(), GenerationContext, REPLAN_FEEDBACK_LIMIT, toUserSettings(), PromptFixedEvent, FixedEventRecord, getDocsForTasks() (+2 more)

### Community 35 - "TaskDialog.tsx"
Cohesion: 0.18
Nodes (15): DialogDocument, DialogSubmitDeps, DialogTaskType, REAL_DEPS, TaskDialogProps, TITLE_REQUIRED_ERROR, addTaskDocument(), CreateTaskInput (+7 more)

### Community 36 - "summarize.test.ts"
Cohesion: 0.23
Nodes (11): callModelMock, createTask(), DocRow, env, getRow(), jsonHeaders(), postDocument(), PostResult (+3 more)

### Community 37 - "TaskDialog"
Cohesion: 0.50
Nodes (3): fieldsFor(), TaskDialog(), onAttach()

### Community 38 - "OfTimeDialog.tsx"
Cohesion: 0.07
Nodes (45): OffTimesPage(), confirmRemove(), load(), instant, Page(), DAY_CHIP_LABELS, DayChips(), DayChipsProps (+37 more)

### Community 39 - "createRoutineGridController"
Cohesion: 0.19
Nodes (18): formatMinutes(), RoutineBlock(), onPointerMove(), onPointerUp(), moveBlock(), columnDay(), applyDrag(), clamp() (+10 more)

### Community 40 - "tasks_db.test.ts"
Cohesion: 0.28
Nodes (8): GenerationContext, DocFact, setRoutineStatus(), Task, TaskDraft, dbEnv, draft, TestEnv

### Community 41 - "routine_read.test.ts"
Cohesion: 0.28
Nodes (7): draft, env, get(), HttpResult, patch(), TestEnv, url()

### Community 42 - "offtimes.ts"
Cohesion: 0.24
Nodes (15): deleteFixedEvent(), assertRecurRule(), contextFor(), createBodySchema, createEvent(), handleOfftimes(), hhmmSchema, listEvents() (+7 more)

### Community 43 - "settings_routes.test.ts"
Cohesion: 0.31
Nodes (7): env, getSettings(), jsonHeaders(), putSettings(), SettingsBody, TestEnv, url()

### Community 44 - "StatusChip.tsx"
Cohesion: 0.50
Nodes (4): chipColor(), DOT, StatusChip(), StatusChipProps

### Community 45 - "zod"
Cohesion: 0.50
Nodes (4): zod, dependencies, jose@^6.2.19, zod@^4.6.7

### Community 49 - "web/package.json"
Cohesion: 0.05
Nodes (46): eslint, eslint-config-next, next, react-dom, tailwindcss, @tailwindcss/turbopack, @types/node, @types/react (+38 more)

### Community 51 - "queries.ts"
Cohesion: 0.08
Nodes (41): countMilestonesForDay(), getMilestone(), insertMilestone(), insertMilestoneDocument(), listMilestoneDocuments(), listMilestoneDocumentsForDay(), listMilestonesForDay(), Milestone (+33 more)

### Community 52 - "routines_model.test.ts"
Cohesion: 0.27
Nodes (8): callModelMock, createTask(), env, jsonHeaders(), post(), PostResult, TestEnv, url()

### Community 57 - "queries.ts"
Cohesion: 0.09
Nodes (22): DocFactRow, DocumentRecord, DocumentState, DocumentStateRow, FIXED_EVENT_PATCH_COLUMNS, FixedEventRow, MilestoneDocumentRef, MilestoneRow (+14 more)

### Community 59 - "api-routine.ts"
Cohesion: 0.31
Nodes (10): GenerateCTA(), onGenerate(), GenerateCTAProps, GenerationHandlers, routeGenerationResult(), QuestionsPanel(), onSubmit(), QuestionsPanelProps (+2 more)

### Community 61 - "routine-grid.test.tsx"
Cohesion: 0.15
Nodes (8): BLOCK_A, BLOCK_B, BOUNDS_CLAMPED, BOUNDS_DROPPED, wireGenerateFlow(), route(), LatestRoutinePayload, RoutineGridSnapshot

### Community 62 - "auth-provider.tsx"
Cohesion: 0.16
Nodes (15): LoginPage(), initialsFor(), ITEMS, Sidebar(), AuthContext, AuthContextValue, AuthController, AuthStateSnapshot (+7 more)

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

### Community 70 - "chat-pane.test.tsx"
Cohesion: 0.24
Nodes (7): activityFor(), createChatController(), emit(), errorFor(), isProtocolText(), statusOf(), validateChatImages()

### Community 71 - "DayColumn.tsx"
Cohesion: 0.25
Nodes (12): DayColumn(), DayColumnProps, HOURS, todayNumber(), BlockCallbacks, blockPlacement(), KIND_CLASS, RoutineBlockProps (+4 more)

### Community 72 - "vitest"
Cohesion: 0.11
Nodes (9): vitest, GENERATION_TIMEOUT_MS, BASE_TIME, env, SeenRequest, BASE_TIME, env, env (+1 more)

### Community 73 - "apiRequest"
Cohesion: 0.09
Nodes (40): DailyPage(), instant, Page(), milestoneFixture(), mockDeps(), addDaysISO(), DayNav(), DayNavProps (+32 more)

### Community 77 - "ChatPane.tsx"
Cohesion: 0.09
Nodes (33): ChangesBanner(), mockDeps(), okResult(), ChatMessage, ChatPane(), ChatPaneController, ChatPaneDeps, ChatPaneSnapshot (+25 more)

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `account-screen.tsx`, `models.test.ts`, `rules.ts`, `extract.ts`, `gateway.ts`, `fixer.test.ts`, `apiRequest`, `chat_stream.test.ts`, `offtimes.test.ts`, `Env`, `milestones_generate.test.ts`, `chat.test.ts`, `auth-provider.test.tsx`, `fixer_route.test.ts`, `task-dialog.test.tsx`, `bakeoff.mjs`, `middleware/auth.ts`, `ops.test.ts`, `summarize.ts`, `summarize.test.ts`, `OfTimeDialog.tsx`, `createRoutineGridController`, `tasks_db.test.ts`, `routine_read.test.ts`, `settings_routes.test.ts`, `queries.ts`, `routines_model.test.ts`, `routine-grid.test.tsx`, `api.ts`, `apiRequest`, `ChatPane.tsx`?**
  _High betweenness centrality (0.508) - this node is a cross-community bridge._
- **Should `account-screen.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1164021164021164 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `QuickAdd.tsx`, `account-screen.tsx`, `WeekGrid.tsx`, `TaskDialog.tsx`, `OfTimeDialog.tsx`, `extract.ts`, `DayColumn.tsx`, `apiRequest`, `ChatPane.tsx`, `apiRequest`, `tasks.tsx`, `web/package.json`, `api-routine.ts`, `auth-provider.tsx`?**
  _High betweenness centrality (0.096) - this node is a cross-community bridge._
- **Should `models.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.14619883040935672 - nodes in this community are weakly interconnected._
- **Why does `HttpError` connect `HttpError` to `fixer.ts`, `models.test.ts`, `gateway.ts`, `vitest`, `tasks.ts`, `ops.ts`, `settings.ts`, `offtimes.ts`, `routines.ts`, `Env`, `queries.ts`, `chat.ts`, `middleware/auth.ts`, `ops.test.ts`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Should `react` be split into smaller, more focused modules?**
  _Cohesion score 0.11956521739130435 - nodes in this community are weakly interconnected._
- **Should `routines.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09841269841269841 - nodes in this community are weakly interconnected._