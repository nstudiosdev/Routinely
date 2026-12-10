# Graph Report - Context_Based_Routine_Creator  (2026-12-11)

## Corpus Check
- 126 files · ~106,594 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .example 2, (none) 2, .ico 1)

## Summary
- 1165 nodes · 2731 edges · 61 communities (60 shown, 1 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 27 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `fc4602cb`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- routine-grid.test.tsx
- fixer.ts
- account-screen.tsx
- models.test.ts
- rules.ts
- react
- extract.ts
- gateway.ts
- settings_routes.test.ts
- tasks.ts
- ops.ts
- settings.ts
- routines.ts
- worker/package.json
- auth-provider.test.tsx
- offtimes.test.ts
- tasks.tsx
- api-chat.ts
- summarize.ts
- milestones_generate.test.ts
- chat.test.ts
- route.ts
- Task
- fixer_route.test.ts
- chat.ts
- task-dialog.test.tsx
- documents.ts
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
- index.ts
- routine_read.test.ts
- offtimes.ts
- gateway_stream.test.ts
- gateway_timeout.test.ts
- web/package.json
- queries.ts
- routines_model.test.ts
- queries.ts
- api-routine.ts
- slots.ts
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
1. `HttpError` - 72 edges
2. `Env` - 42 edges
3. `vitest` - 41 edges
4. `apiRequest()` - 35 edges
5. `callModel()` - 25 edges
6. `react` - 24 edges
7. `runTool()` - 23 edges
8. `requireAuth()` - 19 edges
9. `issueSession()` - 17 edges
10. `compilerOptions` - 17 edges

## Surprising Connections (you probably didn't know these)
- `RoutineGridSnapshot` --references--> `RoutineBlock`  [EXTRACTED]
  web/components/routine/WeekGrid.tsx → web/lib/api-routine.ts
- `onAttach()` --calls--> `extractDocument()`  [EXTRACTED]
  web/components/tasks/TaskDialog.tsx → web/lib/extract.ts
- `regenerateRoutine()` --calls--> `apiRequest()`  [EXTRACTED]
  web/lib/api-routine.ts → web/lib/api.ts
- `fetchWithTimeout()` --calls--> `HttpError`  [EXTRACTED]
  worker/src/ai/gateway.ts → worker/src/middleware/auth.ts
- `readEventStream()` --calls--> `HttpError`  [EXTRACTED]
  worker/src/ai/gateway.ts → worker/src/middleware/auth.ts

## Import Cycles
- None detected.

## Communities (61 total, 1 thin omitted)

### Community 0 - "routine-grid.test.tsx"
Cohesion: 0.20
Nodes (4): createRefreshController(), BLOCK_A, BLOCK_B, LatestRoutinePayload

### Community 1 - "fixer.ts"
Cohesion: 0.10
Nodes (27): invokeFixLoop(), applyPatch(), blockIdSchema, buildFixMessages(), DAY_HELP, fenceSafe(), FixLoopResult, hhmmSchema (+19 more)

### Community 2 - "account-screen.tsx"
Cohesion: 0.09
Nodes (21): AccountController, AccountDeps, AccountPage(), AccountSnapshot, createAccountController(), emit(), errorText(), INITIAL (+13 more)

### Community 3 - "models.test.ts"
Cohesion: 0.15
Nodes (14): DEFAULT_MODEL, DEFAULT_MODEL_ID, DEFAULT_SPEC, ModelSpec, REGISTRY, env, TestEnv, env (+6 more)

### Community 4 - "rules.ts"
Cohesion: 0.18
Nodes (10): ALL_DAYS, DAY_OF_WEEK_LABELS, eventSpanMinutes(), MAX_DAY_OF_WEEK, RRULE_WEEKDAYS, toMinutes(), validateRoutine(), ViolationRule (+2 more)

### Community 5 - "react"
Cohesion: 0.10
Nodes (21): next, react, geistMono, geistSans, metadata, RootLayout(), instant, RefreshProvider() (+13 more)

### Community 6 - "extract.ts"
Cohesion: 0.16
Nodes (14): pdfjs-dist, ProofAttach(), onPick(), ProofAttachProps, ProofSubmitDeps, submitProof(), MilestoneDocument, extensionOf() (+6 more)

### Community 7 - "gateway.ts"
Cohesion: 0.23
Nodes (11): buckets, callModel(), DeltaCallback, fetchWithTimeout(), isAbortError(), ModelRequest, RateLimitedError, readEventStream() (+3 more)

### Community 8 - "settings_routes.test.ts"
Cohesion: 0.31
Nodes (7): env, getSettings(), jsonHeaders(), putSettings(), SettingsBody, TestEnv, url()

### Community 9 - "tasks.ts"
Cohesion: 0.25
Nodes (13): deleteTask(), listTasks(), patchTask(), contextFor(), createBodySchema, createTask(), handleTasks(), parseBody() (+5 more)

### Community 10 - "ops.ts"
Cohesion: 0.23
Nodes (16): BlockRow, clamp(), firstFreeSlot(), fixedEventSpan(), loadContext(), LoadResult, moveBlock(), overlaps() (+8 more)

### Community 11 - "settings.ts"
Cohesion: 0.27
Nodes (13): resolveModel(), getProfileSettings(), setProfileSettings(), contextFor(), getSettings(), handleSettings(), hhmmSchema, parseBody() (+5 more)

### Community 12 - "routines.ts"
Cohesion: 0.14
Nodes (28): acceptRoutine(), getRoutine(), getScheduleBlock(), listScheduleBlocks(), ScheduleBlockRecord, toRoutine(), acceptVersion(), contextFor() (+20 more)

### Community 13 - "worker/package.json"
Cohesion: 0.11
Nodes (18): @cloudflare/vitest-plugin, @cloudflare/workers-types, jose, wrangler, dependencies, jose@^6.2.19, zod@^4.6.7, devDependencies (+10 more)

### Community 14 - "auth-provider.test.tsx"
Cohesion: 0.17
Nodes (7): createLoginRedirector(), FakeWindow, GisCallback, GisMock, SeenRequest, SESSION_JWT, WindowListener

### Community 15 - "offtimes.test.ts"
Cohesion: 0.22
Nodes (13): createOfftime(), deleteOfftime(), env, FixedEventBody, FixedEventListResponse, FixedEventResponse, getOfftimes(), jsonHeaders() (+5 more)

### Community 16 - "tasks.tsx"
Cohesion: 0.26
Nodes (13): instant, Page(), TasksPage(), confirmRemove(), load(), onSaved(), openEdit(), ConfirmDelete() (+5 more)

### Community 17 - "api-chat.ts"
Cohesion: 0.21
Nodes (11): ApiError, applyStreamEvent(), chatBody(), createSseParser(), MAX_CHAT_HISTORY, MAX_CHAT_IMAGES, MAX_IMAGE_BASE64_CHARS, sendChat() (+3 more)

### Community 18 - "summarize.ts"
Cohesion: 0.23
Nodes (12): getDocument(), insertDocumentFact(), markDocumentFailed(), recordDocumentAttempt(), queue(), extractJson(), factsSchema, handleSummarizeBatch() (+4 more)

### Community 19 - "milestones_generate.test.ts"
Cohesion: 0.18
Nodes (8): callModelMock, env, fixtureDraft, GeneratedMilestone, post(), PostResult, TestEnv, url()

### Community 20 - "chat.test.ts"
Cohesion: 0.14
Nodes (11): callModelMock, Change, env, fixtureDraft, jsonHeaders(), post(), postRaw(), PostResult (+3 more)

### Community 21 - "route.ts"
Cohesion: 0.31
Nodes (10): BODY_METHODS, DELETE(), GET(), HEAD(), PATCH(), POST(), proxy(), ProxyContext (+2 more)

### Community 22 - "Task"
Cohesion: 0.31
Nodes (8): ConfirmDeleteProps, QuickAddProps, factsFor(), TaskCard(), TaskCardProps, TaskList(), TaskListProps, Task

### Community 23 - "fixer_route.test.ts"
Cohesion: 0.13
Nodes (13): callModelMock, createTask(), env, FixerSnapshot, fixerSnapshot(), jsonHeaders(), post(), PostResult (+5 more)

### Community 24 - "chat.ts"
Cohesion: 0.07
Nodes (40): deleteAllRoutines(), Action, availableHoursSchema, buildSystemPrompt(), canonicalJson(), chatBodySchema, ChatChange, contextFor() (+32 more)

### Community 25 - "task-dialog.test.tsx"
Cohesion: 0.25
Nodes (9): BASE_FIELDS, ORIGINAL, buildCreateInput(), buildUpdatePatch(), parseAmount(), submitTaskDialog(), onSave(), TaskDialogFields (+1 more)

### Community 26 - "documents.ts"
Cohesion: 0.28
Nodes (12): getTask(), insertPendingDocument(), listDocumentsForTask(), toTask(), contextFor(), createBodySchema, createDocument(), documentIdFor() (+4 more)

### Community 27 - "bakeoff.mjs"
Cohesion: 0.14
Nodes (18): callNim(), crc32(), CRC_TABLE, DAY_MS(), DAY_OF_WEEK_BY_ABBR, eventWindows(), FIXED_WINDOWS, FIXTURE_CONTEXT (+10 more)

### Community 28 - "settings.ts"
Cohesion: 0.14
Nodes (16): zod, ChatMessage, blockSchema, buildGenerationMessages(), buildUserMessage(), DAY_HELP, fenceSafe(), GenerationOutcome (+8 more)

### Community 29 - "middleware/auth.ts"
Cohesion: 0.12
Nodes (16): Env, Context, getGoogleJwks(), GOOGLE_ISSUERS, GOOGLE_JWKS_URL, GoogleProfile, issueSession(), Session (+8 more)

### Community 30 - "ops.test.ts"
Cohesion: 0.24
Nodes (13): insertFixedEvent(), insertRoutine(), insertScheduleBlocks(), insertTask(), NewScheduleBlock, TaskDraft, seedFixture(), seedTwoRoutineVersions() (+5 more)

### Community 31 - "summarize.ts"
Cohesion: 0.15
Nodes (11): MIN_DAY_OF_WEEK, RRULE_WEEKDAY_CODES, callModelMock, createTask(), env, jsonHeaders(), post(), PostResult (+3 more)

### Community 32 - "QuickAdd.tsx"
Cohesion: 0.47
Nodes (5): QUICK_ADD_ERROR, QuickAdd(), submit(), quickCreate(), createTask()

### Community 33 - "0001_init.sql"
Cohesion: 0.18
Nodes (14): fixed_events, idx_schedule_blocks_routine, idx_tasks_type, profiles, replan_feedback, routines, schedule_blocks, task_documents (+6 more)

### Community 34 - "context.ts"
Cohesion: 0.24
Nodes (11): availableHoursOf(), buildGenerationContext(), GenerationContext, REPLAN_FEEDBACK_LIMIT, toUserSettings(), FixedEventRecord, getDocsForTasks(), listReplanFeedback() (+3 more)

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
Cohesion: 0.35
Nodes (10): bannerFor(), createRoutineGridController(), emit(), load(), moveBlock(), persistOptimistic(), resizeBlock(), showQuestions() (+2 more)

### Community 40 - "index.ts"
Cohesion: 0.33
Nodes (9): corsHeaders(), fetch(), isAllowedOrigin(), withCors(), requireAuth(), DOCUMENTS_PATH, contextFor(), handleModels() (+1 more)

### Community 41 - "routine_read.test.ts"
Cohesion: 0.28
Nodes (7): draft, env, get(), HttpResult, patch(), TestEnv, url()

### Community 42 - "offtimes.ts"
Cohesion: 0.22
Nodes (18): deleteFixedEvent(), listFixedEvents(), toFixedEvent(), updateFixedEvent(), HttpError, assertRecurRule(), contextFor(), createBodySchema (+10 more)

### Community 43 - "gateway_stream.test.ts"
Cohesion: 0.29
Nodes (3): BASE_TIME, env, SeenRequest

### Community 44 - "gateway_timeout.test.ts"
Cohesion: 0.40
Nodes (3): GENERATION_TIMEOUT_MS, BASE_TIME, env

### Community 49 - "web/package.json"
Cohesion: 0.07
Nodes (33): eslint, eslint-config-next, react-dom, tailwindcss, @tailwindcss/turbopack, @types/node, @types/react, @types/react-dom (+25 more)

### Community 51 - "queries.ts"
Cohesion: 0.08
Nodes (43): countMilestonesForDay(), getMilestone(), insertMilestone(), insertMilestoneDocument(), listMilestoneDocuments(), listMilestoneDocumentsForDay(), listMilestonesForDay(), Milestone (+35 more)

### Community 52 - "routines_model.test.ts"
Cohesion: 0.27
Nodes (8): callModelMock, createTask(), env, jsonHeaders(), post(), PostResult, TestEnv, url()

### Community 57 - "queries.ts"
Cohesion: 0.07
Nodes (30): GenerationContext, DocFact, DocFactRow, DocumentRecord, DocumentState, DocumentStateRow, FIXED_EVENT_PATCH_COLUMNS, FixedEventRow (+22 more)

### Community 59 - "api-routine.ts"
Cohesion: 0.14
Nodes (17): GenerateCTA(), onGenerate(), GenerateCTAProps, QuestionsPanel(), onSubmit(), QuestionsPanelProps, generateRoutine(), GenerateRoutineInput (+9 more)

### Community 61 - "slots.ts"
Cohesion: 0.18
Nodes (18): blockPlacement(), formatMinutes(), RoutineBlock(), onPointerMove(), onPointerUp(), columnDay(), applyDrag(), clamp() (+10 more)

### Community 62 - "auth-provider.tsx"
Cohesion: 0.13
Nodes (20): LoginPage(), ModelSelector(), handleChange(), shouldLoadModels(), listModels(), ModelInfo, putSettings(), AuthContext (+12 more)

### Community 63 - "api.ts"
Cohesion: 0.12
Nodes (18): events, seen, HttpMethod, acceptRoutine(), FetchStub, createAuthState(), attachUnauthorizedListener(), onUnauthorized() (+10 more)

### Community 64 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib (+11 more)

### Community 66 - "WeekGrid.tsx"
Cohesion: 0.16
Nodes (14): chipColor(), DOT, StatusChip(), StatusChipProps, GridStatus, HOURS, INITIAL_SNAPSHOT, MIN_PER_PX (+6 more)

### Community 69 - "WeekGrid"
Cohesion: 0.22
Nodes (7): instant, Page(), RoutinePage(), padHour(), useGridMetrics(), rect(), WeekGrid()

### Community 70 - "chat-pane.test.tsx"
Cohesion: 0.24
Nodes (7): activityFor(), createChatController(), emit(), errorFor(), isProtocolText(), statusOf(), validateChatImages()

### Community 71 - "DayColumn.tsx"
Cohesion: 0.29
Nodes (10): DayColumn(), DayColumnProps, HOURS, todayNumber(), BlockCallbacks, KIND_CLASS, RoutineBlockProps, GridMetrics (+2 more)

### Community 73 - "apiRequest"
Cohesion: 0.09
Nodes (42): DailyPage(), instant, Page(), milestoneFixture(), mockDeps(), addDaysISO(), DayNav(), DayNavProps (+34 more)

### Community 77 - "ChatPane.tsx"
Cohesion: 0.11
Nodes (22): ChangesBanner(), mockDeps(), okResult(), ChatMessage, ChatPane(), ChatPaneController, ChatPaneDeps, ChatPaneSnapshot (+14 more)

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `routine-grid.test.tsx`, `fixer.ts`, `account-screen.tsx`, `models.test.ts`, `rules.ts`, `extract.ts`, `gateway.ts`, `settings_routes.test.ts`, `worker/package.json`, `auth-provider.test.tsx`, `offtimes.test.ts`, `milestones_generate.test.ts`, `chat.test.ts`, `fixer_route.test.ts`, `chat.ts`, `task-dialog.test.tsx`, `middleware/auth.ts`, `ops.test.ts`, `summarize.ts`, `summarize.test.ts`, `OfTimeDialog.tsx`, `routine_read.test.ts`, `gateway_stream.test.ts`, `gateway_timeout.test.ts`, `queries.ts`, `routines_model.test.ts`, `queries.ts`, `slots.ts`, `api.ts`, `apiRequest`, `ChatPane.tsx`?**
  _High betweenness centrality (0.492) - this node is a cross-community bridge._
- **Are the 7 inferred relationships involving `callModel()` (e.g. with `chat.test.ts` and `fixer_route.test.ts`) actually correct?**
  _`callModel()` has 7 INFERRED edges - model-reasoned connections that need verification._
- **Should `fixer.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09655172413793103 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `QuickAdd.tsx`, `account-screen.tsx`, `WeekGrid.tsx`, `TaskDialog.tsx`, `OfTimeDialog.tsx`, `extract.ts`, `DayColumn.tsx`, `apiRequest`, `ChatPane.tsx`, `tasks.tsx`, `web/package.json`, `api-routine.ts`, `auth-provider.tsx`?**
  _High betweenness centrality (0.114) - this node is a cross-community bridge._
- **Should `account-screen.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.09243697478991597 - nodes in this community are weakly interconnected._
- **Why does `next` connect `react` to `web/package.json`, `account-screen.tsx`, `route.ts`, `auth-provider.tsx`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Should `models.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.14619883040935672 - nodes in this community are weakly interconnected._