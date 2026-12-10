# Graph Report - Context_Based_Routine_Creator  (2026-12-10)

## Corpus Check
- 124 files · ~101,822 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .example 2, (none) 2, .ico 1)

## Summary
- 1141 nodes · 2684 edges · 51 communities
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 27 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `b9997b44`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- slots.ts
- fixer.ts
- account-screen.tsx
- models.test.ts
- milestones_generate.test.ts
- react
- summarize.ts
- gateway.ts
- settings_routes.test.ts
- index.ts
- ops.ts
- settings.ts
- routines.ts
- milestones_routes.test.ts
- auth-provider.test.tsx
- offtimes.test.ts
- index.ts
- milestones.test.ts
- ImageAttach.tsx
- chat.test.ts
- fixer_route.test.ts
- chat.ts
- bakeoff.mjs
- settings.ts
- middleware/auth.ts
- summarize.ts
- 0001_init.sql
- TaskDialog.tsx
- summarize.test.ts
- OfTimeDialog.tsx
- tasks.ts
- offtimes.ts
- web/package.json
- milestones.ts
- routines_model.test.ts
- fixer.test.ts
- api.ts
- queries.ts
- context.ts
- api-routine.ts
- createRoutineGridController
- chat-pane.test.tsx
- ChatPane.tsx
- compilerOptions
- WeekGrid.tsx
- WeekGrid
- chat-pane.test.tsx
- DayColumn.tsx
- env.ts
- apiRequest
- layout.tsx

## God Nodes (most connected - your core abstractions)
1. `HttpError` - 72 edges
2. `Env` - 42 edges
3. `vitest` - 40 edges
4. `apiRequest()` - 35 edges
5. `callModel()` - 25 edges
6. `react` - 24 edges
7. `runTool()` - 21 edges
8. `requireAuth()` - 19 edges
9. `issueSession()` - 17 edges
10. `compilerOptions` - 17 edges

## Surprising Connections (you probably didn't know these)
- `RoutineGridSnapshot` --references--> `RoutineBlock`  [EXTRACTED]
  web/components/routine/WeekGrid.tsx → web/lib/api-routine.ts
- `regenerateRoutine()` --calls--> `apiRequest()`  [EXTRACTED]
  web/lib/api-routine.ts → web/lib/api.ts
- `ChatPaneSnapshot` --references--> `ChatChange`  [EXTRACTED]
  web/components/chat/ChatPane.tsx → web/lib/api-chat.ts
- `ChatPaneController` --references--> `ChatImage`  [EXTRACTED]
  web/components/chat/ChatPane.tsx → web/lib/api-chat.ts
- `ChatPane()` --calls--> `ChangesBanner()`  [EXTRACTED]
  web/components/chat/ChatPane.tsx → web/components/chat/ChangesBanner.tsx

## Import Cycles
- None detected.

## Communities (51 total, 0 thin omitted)

### Community 0 - "slots.ts"
Cohesion: 0.17
Nodes (10): BLOCK_A, BLOCK_B, LatestRoutinePayload, DAY_BOUNDS, DAY_END, DAY_LABELS, DAY_START, GRID_MINUTES (+2 more)

### Community 1 - "fixer.ts"
Cohesion: 0.10
Nodes (24): applyPatch(), blockIdSchema, buildFixMessages(), DAY_HELP, fenceSafe(), FixLoopResult, hhmmSchema, Move (+16 more)

### Community 2 - "account-screen.tsx"
Cohesion: 0.09
Nodes (21): AccountController, AccountDeps, AccountPage(), AccountSnapshot, createAccountController(), emit(), errorText(), INITIAL (+13 more)

### Community 3 - "models.test.ts"
Cohesion: 0.33
Nodes (8): DEFAULT_MODEL, env, getSettings(), jsonHeaders(), putSettings(), SettingsBody, TestEnv, url()

### Community 4 - "milestones_generate.test.ts"
Cohesion: 0.18
Nodes (8): callModelMock, env, fixtureDraft, GeneratedMilestone, post(), PostResult, TestEnv, url()

### Community 5 - "react"
Cohesion: 0.09
Nodes (24): next, react, LoginPage(), instant, PanelController(), TITLES, initialsFor(), ITEMS (+16 more)

### Community 6 - "summarize.ts"
Cohesion: 0.23
Nodes (12): getDocument(), insertDocumentFact(), markDocumentFailed(), recordDocumentAttempt(), queue(), extractJson(), factsSchema, handleSummarizeBatch() (+4 more)

### Community 7 - "gateway.ts"
Cohesion: 0.23
Nodes (11): buckets, callModel(), DeltaCallback, fetchWithTimeout(), isAbortError(), ModelRequest, RateLimitedError, readEventStream() (+3 more)

### Community 8 - "settings_routes.test.ts"
Cohesion: 0.16
Nodes (10): DEFAULT_MODEL_ID, env, TestEnv, env, getSettings(), jsonHeaders(), putSettings(), SettingsBody (+2 more)

### Community 9 - "index.ts"
Cohesion: 0.28
Nodes (12): getTask(), insertPendingDocument(), listDocumentsForTask(), toTask(), contextFor(), createBodySchema, createDocument(), documentIdFor() (+4 more)

### Community 10 - "ops.ts"
Cohesion: 0.23
Nodes (16): BlockRow, clamp(), firstFreeSlot(), fixedEventSpan(), loadContext(), LoadResult, moveBlock(), overlaps() (+8 more)

### Community 11 - "settings.ts"
Cohesion: 0.20
Nodes (16): DEFAULT_SPEC, ModelSpec, REGISTRY, resolveModel(), getProfileSettings(), setProfileSettings(), contextFor(), getSettings() (+8 more)

### Community 12 - "routines.ts"
Cohesion: 0.12
Nodes (33): buildGenerationMessages(), acceptRoutine(), getRoutine(), getScheduleBlock(), insertReplanFeedback(), listScheduleBlocks(), acceptVersion(), contextFor() (+25 more)

### Community 13 - "milestones_routes.test.ts"
Cohesion: 0.18
Nodes (12): insertMilestone(), Milestone, NewMilestone, DocumentBody, env, ListResponse, MilestoneBody, request() (+4 more)

### Community 14 - "auth-provider.test.tsx"
Cohesion: 0.17
Nodes (7): createLoginRedirector(), FakeWindow, GisCallback, GisMock, SeenRequest, SESSION_JWT, WindowListener

### Community 15 - "offtimes.test.ts"
Cohesion: 0.22
Nodes (13): createOfftime(), deleteOfftime(), env, FixedEventBody, FixedEventListResponse, FixedEventResponse, getOfftimes(), jsonHeaders() (+5 more)

### Community 16 - "index.ts"
Cohesion: 0.32
Nodes (10): corsHeaders(), fetch(), isAllowedOrigin(), withCors(), requireAuth(), DOCUMENTS_PATH, handleMilestones(), contextFor() (+2 more)

### Community 17 - "milestones.test.ts"
Cohesion: 0.33
Nodes (5): countMilestonesForDay(), insertMilestoneDocument(), dbEnv, newMilestone, TestEnv

### Community 18 - "ImageAttach.tsx"
Cohesion: 0.67
Nodes (3): encodeImageFile(), ImageAttach(), handleFiles()

### Community 20 - "chat.test.ts"
Cohesion: 0.09
Nodes (29): insertFixedEvent(), insertRoutine(), insertScheduleBlocks(), insertTask(), NewScheduleBlock, callModelMock, Change, env (+21 more)

### Community 23 - "fixer_route.test.ts"
Cohesion: 0.13
Nodes (13): callModelMock, createTask(), env, FixerSnapshot, fixerSnapshot(), jsonHeaders(), post(), PostResult (+5 more)

### Community 24 - "chat.ts"
Cohesion: 0.07
Nodes (39): Session, Action, availableHoursSchema, buildSystemPrompt(), canonicalJson(), chatBodySchema, ChatChange, contextFor() (+31 more)

### Community 27 - "bakeoff.mjs"
Cohesion: 0.07
Nodes (35): @cloudflare/vitest-plugin, @cloudflare/workers-types, wrangler, zod, dependencies, zod@^4.6.7, devDependencies, @cloudflare/vitest-plugin@^1.0.0 (+27 more)

### Community 28 - "settings.ts"
Cohesion: 0.15
Nodes (14): ChatMessage, blockSchema, buildUserMessage(), DAY_HELP, fenceSafe(), GenerationOutcome, hhmmSchema, ModelBlock (+6 more)

### Community 29 - "middleware/auth.ts"
Cohesion: 0.15
Nodes (14): jose, jose@^6.2.19, Env, Context, getGoogleJwks(), GOOGLE_ISSUERS, GOOGLE_JWKS_URL, GoogleProfile (+6 more)

### Community 31 - "summarize.ts"
Cohesion: 0.15
Nodes (11): MAX_DAY_OF_WEEK, RRULE_WEEKDAY_CODES, callModelMock, createTask(), env, jsonHeaders(), post(), PostResult (+3 more)

### Community 33 - "0001_init.sql"
Cohesion: 0.18
Nodes (14): fixed_events, idx_schedule_blocks_routine, idx_tasks_type, profiles, replan_feedback, routines, schedule_blocks, task_documents (+6 more)

### Community 35 - "TaskDialog.tsx"
Cohesion: 0.06
Nodes (59): pdfjs-dist, instant, Page(), TasksPage(), confirmRemove(), load(), onSaved(), openEdit() (+51 more)

### Community 36 - "summarize.test.ts"
Cohesion: 0.23
Nodes (11): callModelMock, createTask(), DocRow, env, getRow(), jsonHeaders(), postDocument(), PostResult (+3 more)

### Community 38 - "OfTimeDialog.tsx"
Cohesion: 0.07
Nodes (45): OffTimesPage(), confirmRemove(), load(), instant, Page(), DAY_CHIP_LABELS, DayChips(), DayChipsProps (+37 more)

### Community 40 - "tasks.ts"
Cohesion: 0.21
Nodes (16): deleteTask(), listTasks(), patchTask(), Task, TaskDraft, HttpError, contextFor(), createBodySchema (+8 more)

### Community 42 - "offtimes.ts"
Cohesion: 0.24
Nodes (15): deleteFixedEvent(), updateFixedEvent(), assertRecurRule(), contextFor(), createBodySchema, createEvent(), handleOfftimes(), hhmmSchema (+7 more)

### Community 49 - "web/package.json"
Cohesion: 0.07
Nodes (33): eslint, eslint-config-next, react-dom, tailwindcss, @tailwindcss/turbopack, @types/node, @types/react, @types/react-dom (+25 more)

### Community 51 - "milestones.ts"
Cohesion: 0.14
Nodes (25): getMilestone(), listMilestoneDocuments(), listMilestoneDocumentsForDay(), listMilestonesForDay(), setMilestoneDone(), toMilestone(), buildMilestoneMessages(), contextFor() (+17 more)

### Community 52 - "routines_model.test.ts"
Cohesion: 0.27
Nodes (8): callModelMock, createTask(), env, jsonHeaders(), post(), PostResult, TestEnv, url()

### Community 53 - "fixer.test.ts"
Cohesion: 0.20
Nodes (9): MAX_FIX_ITERATIONS, block(), callModelMock, env, FIXED, overlappingBlocks(), SETTINGS, TASK (+1 more)

### Community 55 - "api.ts"
Cohesion: 0.12
Nodes (18): events, seen, HttpMethod, acceptRoutine(), FetchStub, createAuthState(), attachUnauthorizedListener(), onUnauthorized() (+10 more)

### Community 56 - "queries.ts"
Cohesion: 0.08
Nodes (25): DocFactRow, DocumentRecord, DocumentState, DocumentStateRow, FIXED_EVENT_PATCH_COLUMNS, FixedEventRow, MilestoneDocumentRef, MilestoneRow (+17 more)

### Community 57 - "context.ts"
Cohesion: 0.21
Nodes (14): availableHoursOf(), buildGenerationContext(), GenerationContext, REPLAN_FEEDBACK_LIMIT, toUserSettings(), GenerationContext, DocFact, FixedEventRecord (+6 more)

### Community 59 - "api-routine.ts"
Cohesion: 0.14
Nodes (17): GenerateCTA(), onGenerate(), GenerateCTAProps, QuestionsPanel(), onSubmit(), QuestionsPanelProps, generateRoutine(), GenerateRoutineInput (+9 more)

### Community 61 - "createRoutineGridController"
Cohesion: 0.19
Nodes (19): RoutineBlock(), onPointerMove(), onPointerUp(), bannerFor(), createRoutineGridController(), emit(), load(), moveBlock() (+11 more)

### Community 62 - "chat-pane.test.tsx"
Cohesion: 0.39
Nodes (7): ModelSelector(), handleChange(), shouldLoadModels(), listModels(), ModelInfo, putSettings(), AuthStatus

### Community 63 - "ChatPane.tsx"
Cohesion: 0.11
Nodes (27): ChangesBanner(), mockDeps(), okResult(), ChatMessage, ChatPaneController, ChatPaneDeps, ChatPaneSnapshot, INITIAL_SNAPSHOT (+19 more)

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
Cohesion: 0.27
Nodes (6): createChatController(), emit(), errorFor(), isProtocolText(), statusOf(), validateChatImages()

### Community 71 - "DayColumn.tsx"
Cohesion: 0.24
Nodes (12): DayColumn(), DayColumnProps, HOURS, todayNumber(), BlockCallbacks, blockPlacement(), formatMinutes(), KIND_CLASS (+4 more)

### Community 72 - "env.ts"
Cohesion: 0.10
Nodes (12): vitest, env, BASE_TIME, env, SeenRequest, BASE_TIME, env, dbEnv (+4 more)

### Community 73 - "apiRequest"
Cohesion: 0.07
Nodes (50): DailyPage(), instant, Page(), milestoneFixture(), mockDeps(), addDaysISO(), DayNav(), DayNavProps (+42 more)

### Community 77 - "layout.tsx"
Cohesion: 0.12
Nodes (14): geistMono, geistSans, metadata, RootLayout(), ChatPane(), shouldSeedModel(), Composer(), createRefreshController() (+6 more)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `env.ts` to `slots.ts`, `fixer.ts`, `account-screen.tsx`, `models.test.ts`, `milestones_generate.test.ts`, `gateway.ts`, `settings_routes.test.ts`, `milestones_routes.test.ts`, `auth-provider.test.tsx`, `offtimes.test.ts`, `milestones.test.ts`, `chat.test.ts`, `fixer_route.test.ts`, `bakeoff.mjs`, `middleware/auth.ts`, `summarize.ts`, `TaskDialog.tsx`, `summarize.test.ts`, `OfTimeDialog.tsx`, `routines_model.test.ts`, `fixer.test.ts`, `api.ts`, `ChatPane.tsx`, `apiRequest`?**
  _High betweenness centrality (0.513) - this node is a cross-community bridge._
- **Are the 7 inferred relationships involving `callModel()` (e.g. with `chat.test.ts` and `fixer_route.test.ts`) actually correct?**
  _`callModel()` has 7 INFERRED edges - model-reasoned connections that need verification._
- **Should `fixer.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09852216748768473 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `account-screen.tsx`, `TaskDialog.tsx`, `WeekGrid.tsx`, `OfTimeDialog.tsx`, `DayColumn.tsx`, `apiRequest`, `layout.tsx`, `web/package.json`, `ImageAttach.tsx`, `api-routine.ts`, `chat-pane.test.tsx`, `ChatPane.tsx`?**
  _High betweenness centrality (0.088) - this node is a cross-community bridge._
- **Should `account-screen.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.09243697478991597 - nodes in this community are weakly interconnected._
- **Why does `HttpError` connect `tasks.ts` to `models.test.ts`, `gateway.ts`, `env.ts`, `index.ts`, `ops.ts`, `settings.ts`, `offtimes.ts`, `routines.ts`, `index.ts`, `milestones.ts`, `chat.test.ts`, `chat.ts`, `middleware/auth.ts`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **Should `react` be split into smaller, more focused modules?**
  _Cohesion score 0.0944741532976827 - nodes in this community are weakly interconnected._