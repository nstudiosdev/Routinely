# Graph Report - Context_Based_Routine_Creator  (2026-12-07)

## Corpus Check
- 117 files · ~95,794 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .example 2, (none) 2, .ico 1)

## Summary
- 1085 nodes · 2558 edges · 54 communities
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 27 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `379ecb27`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- slots.ts
- index.ts
- chat.test.ts
- models.test.ts
- milestones_generate.test.ts
- react
- summarize.ts
- milestones.test.ts
- settings_routes.test.ts
- tasks_screen.dart
- offtimes.test.ts
- ops.test.ts
- fixer_route.test.ts
- chat.ts
- fixer.ts
- bakeoff.mjs
- settings.ts
- middleware/auth.ts
- ops.ts
- summarize.ts
- 0001_init.sql
- TaskDialog.tsx
- summarize.test.ts
- OfTimeDialog.tsx
- index.ts
- tasks.ts
- offtimes.ts
- milestones_routes.test.ts
- auth-provider.tsx
- web/package.json
- settings.ts
- milestones.ts
- routines_model.test.ts
- fixer.test.ts
- auth-provider.test.tsx
- queries.ts
- context.ts
- MilestoneList.tsx
- api-routine.ts
- createRoutineGridController
- account/page.tsx
- ChatPane.tsx
- compilerOptions
- apiRequest
- WeekGrid.tsx
- createAccountController
- WeekGrid
- chat-pane.test.tsx
- DayColumn.tsx
- env.ts
- apiRequest
- daily/page.tsx
- ImageAttach.tsx
- layout.tsx

## God Nodes (most connected - your core abstractions)
1. `HttpError` - 67 edges
2. `Env` - 40 edges
3. `vitest` - 38 edges
4. `apiRequest()` - 35 edges
5. `react` - 24 edges
6. `callModel()` - 21 edges
7. `runTool()` - 20 edges
8. `requireAuth()` - 19 edges
9. `issueSession()` - 17 edges
10. `compilerOptions` - 17 edges

## Surprising Connections (you probably didn't know these)
- `handleChange()` --calls--> `putSettings()`  [EXTRACTED]
  web/components/chat/ModelSelector.tsx → web/lib/api-settings.ts
- `RoutineGridSnapshot` --references--> `RoutineBlock`  [EXTRACTED]
  web/components/routine/WeekGrid.tsx → web/lib/api-routine.ts
- `regenerateRoutine()` --calls--> `apiRequest()`  [EXTRACTED]
  web/lib/api-routine.ts → web/lib/api.ts
- `ChatPane()` --calls--> `ChangesBanner()`  [EXTRACTED]
  web/components/chat/ChatPane.tsx → web/components/chat/ChangesBanner.tsx
- `ChatPaneController` --references--> `ChatImage`  [EXTRACTED]
  web/components/chat/ChatPane.tsx → web/lib/api-chat.ts

## Import Cycles
- 2-file cycle: `worker/src/ai/context.ts -> worker/src/routes/routines.ts -> worker/src/ai/context.ts`
- 2-file cycle: `worker/src/ai/ops.ts -> worker/src/routes/routines.ts -> worker/src/ai/ops.ts`

## Communities (54 total, 0 thin omitted)

### Community 0 - "slots.ts"
Cohesion: 0.17
Nodes (10): BLOCK_A, BLOCK_B, LatestRoutinePayload, DAY_BOUNDS, DAY_END, DAY_LABELS, DAY_START, GRID_MINUTES (+2 more)

### Community 1 - "index.ts"
Cohesion: 0.27
Nodes (11): corsHeaders(), fetch(), isAllowedOrigin(), queue(), withCors(), requireAuth(), handleSummarizeBatch(), DOCUMENTS_PATH (+3 more)

### Community 2 - "chat.test.ts"
Cohesion: 0.18
Nodes (9): callModelMock, Change, env, fixtureDraft, jsonHeaders(), post(), PostResult, TestEnv (+1 more)

### Community 3 - "models.test.ts"
Cohesion: 0.24
Nodes (10): DEFAULT_SPEC, ModelSpec, REGISTRY, env, getSettings(), jsonHeaders(), putSettings(), SettingsBody (+2 more)

### Community 4 - "milestones_generate.test.ts"
Cohesion: 0.18
Nodes (8): callModelMock, env, fixtureDraft, GeneratedMilestone, post(), PostResult, TestEnv, url()

### Community 5 - "react"
Cohesion: 0.24
Nodes (6): react, Composer(), PanelController(), TITLES, ThemeToggle(), TransitionCapableDocument

### Community 6 - "summarize.ts"
Cohesion: 0.27
Nodes (10): getDocument(), insertDocumentFact(), markDocumentFailed(), recordDocumentAttempt(), extractJson(), factsSchema, modelOutputSchema, Outcome (+2 more)

### Community 7 - "milestones.test.ts"
Cohesion: 0.24
Nodes (9): countMilestonesForDay(), getMilestone(), listMilestoneDocuments(), listMilestonesForDay(), toMilestone(), listDocuments(), dbEnv, newMilestone (+1 more)

### Community 8 - "settings_routes.test.ts"
Cohesion: 0.31
Nodes (7): env, getSettings(), jsonHeaders(), putSettings(), SettingsBody, TestEnv, url()

### Community 12 - "tasks_screen.dart"
Cohesion: 0.15
Nodes (27): acceptRoutine(), getRoutine(), getScheduleBlock(), insertReplanFeedback(), listScheduleBlocks(), acceptVersion(), ALL_DAYS, contextFor() (+19 more)

### Community 15 - "offtimes.test.ts"
Cohesion: 0.22
Nodes (13): createOfftime(), deleteOfftime(), env, FixedEventBody, FixedEventListResponse, FixedEventResponse, getOfftimes(), jsonHeaders() (+5 more)

### Community 20 - "ops.test.ts"
Cohesion: 0.16
Nodes (18): insertFixedEvent(), insertRoutine(), insertScheduleBlocks(), insertTask(), NewScheduleBlock, seedFixture(), dbEnv, draft (+10 more)

### Community 23 - "fixer_route.test.ts"
Cohesion: 0.13
Nodes (13): callModelMock, createTask(), env, FixerSnapshot, fixerSnapshot(), jsonHeaders(), post(), PostResult (+5 more)

### Community 24 - "chat.ts"
Cohesion: 0.09
Nodes (32): Session, Action, availableHoursSchema, buildSystemPrompt(), chatBodySchema, contextFor(), createOfftimeSchema, createTaskSchema (+24 more)

### Community 26 - "fixer.ts"
Cohesion: 0.10
Nodes (27): ChatMessage, invokeFixLoop(), applyPatch(), blockIdSchema, buildFixMessages(), DAY_HELP, fenceSafe(), FixLoopResult (+19 more)

### Community 27 - "bakeoff.mjs"
Cohesion: 0.06
Nodes (37): @cloudflare/vitest-plugin, @cloudflare/workers-types, jose, wrangler, zod, dependencies, jose@^6.2.19, zod@^4.6.7 (+29 more)

### Community 28 - "settings.ts"
Cohesion: 0.15
Nodes (16): blockSchema, buildGenerationMessages(), buildUserMessage(), DAY_HELP, fenceSafe(), GenerationOutcome, hhmmSchema, ModelBlock (+8 more)

### Community 29 - "middleware/auth.ts"
Cohesion: 0.16
Nodes (12): Env, Context, getGoogleJwks(), GOOGLE_ISSUERS, GOOGLE_JWKS_URL, GoogleProfile, issueSession(), verifyGoogleIdToken() (+4 more)

### Community 30 - "ops.ts"
Cohesion: 0.19
Nodes (19): BlockRow, clamp(), firstFreeSlot(), fixedEventSpan(), loadContext(), LoadResult, moveBlock(), overlaps() (+11 more)

### Community 31 - "summarize.ts"
Cohesion: 0.16
Nodes (10): RRULE_WEEKDAY_CODES, callModelMock, createTask(), env, jsonHeaders(), post(), PostResult, RoutineRow (+2 more)

### Community 33 - "0001_init.sql"
Cohesion: 0.18
Nodes (14): fixed_events, idx_schedule_blocks_routine, idx_tasks_type, profiles, replan_feedback, routines, schedule_blocks, task_documents (+6 more)

### Community 35 - "TaskDialog.tsx"
Cohesion: 0.06
Nodes (60): pdfjs-dist, TasksPage(), confirmRemove(), load(), onSaved(), openEdit(), ConfirmDelete(), ConfirmDeleteProps (+52 more)

### Community 36 - "summarize.test.ts"
Cohesion: 0.23
Nodes (11): callModelMock, createTask(), DocRow, env, getRow(), jsonHeaders(), postDocument(), PostResult (+3 more)

### Community 38 - "OfTimeDialog.tsx"
Cohesion: 0.08
Nodes (43): OffTimesPage(), confirmRemove(), load(), DAY_CHIP_LABELS, DayChips(), DayChipsProps, BASE_FIELDS, ORIGINAL (+35 more)

### Community 39 - "index.ts"
Cohesion: 0.32
Nodes (11): getTask(), insertPendingDocument(), listDocumentsForTask(), contextFor(), createBodySchema, createDocument(), documentIdFor(), handleDocuments() (+3 more)

### Community 40 - "tasks.ts"
Cohesion: 0.16
Nodes (20): deleteTask(), listTasks(), patchTask(), setRoutineStatus(), Task, TaskDraft, toTask(), contextFor() (+12 more)

### Community 42 - "offtimes.ts"
Cohesion: 0.22
Nodes (17): deleteFixedEvent(), updateFixedEvent(), HttpError, callRoutineRoute(), assertRecurRule(), contextFor(), createBodySchema, createEvent() (+9 more)

### Community 43 - "milestones_routes.test.ts"
Cohesion: 0.18
Nodes (12): insertMilestone(), Milestone, NewMilestone, DocumentBody, env, ListResponse, MilestoneBody, request() (+4 more)

### Community 45 - "auth-provider.tsx"
Cohesion: 0.10
Nodes (20): next, LoginPage(), initialsFor(), ITEMS, Sidebar(), AuthContext, AuthContextValue, AuthController (+12 more)

### Community 49 - "web/package.json"
Cohesion: 0.08
Nodes (32): eslint, eslint-config-next, react-dom, tailwindcss, @tailwindcss/turbopack, @types/node, @types/react, @types/react-dom (+24 more)

### Community 50 - "settings.ts"
Cohesion: 0.27
Nodes (13): resolveModel(), getProfileSettings(), setProfileSettings(), contextFor(), getSettings(), handleSettings(), hhmmSchema, parseBody() (+5 more)

### Community 51 - "milestones.ts"
Cohesion: 0.16
Nodes (22): insertMilestoneDocument(), listMilestoneDocumentsForDay(), setMilestoneDone(), buildMilestoneMessages(), contextFor(), createDocument(), createDocumentBodySchema, generateBodySchema (+14 more)

### Community 52 - "routines_model.test.ts"
Cohesion: 0.27
Nodes (8): callModelMock, createTask(), env, jsonHeaders(), post(), PostResult, TestEnv, url()

### Community 53 - "fixer.test.ts"
Cohesion: 0.14
Nodes (16): buckets, callModel(), ModelRequest, RateLimitedError, takePermit(), MAX_FIX_ITERATIONS, block(), callModelMock (+8 more)

### Community 55 - "auth-provider.test.tsx"
Cohesion: 0.15
Nodes (19): createAuthState(), attachUnauthorizedListener(), onUnauthorized(), handleUnauthorized(), initFromStorage(), setSnapshot(), signInWithCredential(), signInWithGoogle() (+11 more)

### Community 56 - "queries.ts"
Cohesion: 0.08
Nodes (24): DocFactRow, DocumentRecord, DocumentState, DocumentStateRow, FIXED_EVENT_PATCH_COLUMNS, FixedEventRow, MilestoneDocumentRef, MilestoneRow (+16 more)

### Community 57 - "context.ts"
Cohesion: 0.26
Nodes (11): availableHoursOf(), buildGenerationContext(), GenerationContext, REPLAN_FEEDBACK_LIMIT, toUserSettings(), GenerationContext, DocFact, FixedEventRecord (+3 more)

### Community 58 - "MilestoneList.tsx"
Cohesion: 0.20
Nodes (15): milestoneFixture(), mockDeps(), clearGenerationGuard(), generationGuard, guardKey(), hasAttempted(), markAttempted(), createDailyScreenController() (+7 more)

### Community 59 - "api-routine.ts"
Cohesion: 0.14
Nodes (17): GenerateCTA(), onGenerate(), GenerateCTAProps, QuestionsPanel(), onSubmit(), QuestionsPanelProps, generateRoutine(), GenerateRoutineInput (+9 more)

### Community 61 - "createRoutineGridController"
Cohesion: 0.19
Nodes (19): RoutineBlock(), onPointerMove(), onPointerUp(), bannerFor(), createRoutineGridController(), emit(), load(), moveBlock() (+11 more)

### Community 62 - "account/page.tsx"
Cohesion: 0.19
Nodes (14): AccountController, AccountDeps, AccountPage(), AccountSnapshot, INITIAL, initialsFor(), ChatSettings, getSettings() (+6 more)

### Community 63 - "ChatPane.tsx"
Cohesion: 0.12
Nodes (25): ChangesBanner(), mockDeps(), okResult(), ChatMessage, ChatPaneController, ChatPaneDeps, ChatPaneSnapshot, INITIAL_SNAPSHOT (+17 more)

### Community 64 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib (+11 more)

### Community 65 - "apiRequest"
Cohesion: 0.12
Nodes (7): ApiError, events, seen, HttpMethod, readJsonBody(), acceptRoutine(), FetchStub

### Community 66 - "WeekGrid.tsx"
Cohesion: 0.16
Nodes (14): chipColor(), DOT, StatusChip(), StatusChipProps, GridStatus, HOURS, INITIAL_SNAPSHOT, MIN_PER_PX (+6 more)

### Community 68 - "createAccountController"
Cohesion: 0.20
Nodes (6): PROFILE, STORED, createAccountController(), emit(), errorText(), isValidHoursEdge()

### Community 69 - "WeekGrid"
Cohesion: 0.27
Nodes (5): RoutinePage(), padHour(), useGridMetrics(), rect(), WeekGrid()

### Community 70 - "chat-pane.test.tsx"
Cohesion: 0.31
Nodes (5): createChatController(), emit(), errorFor(), statusOf(), validateChatImages()

### Community 71 - "DayColumn.tsx"
Cohesion: 0.24
Nodes (12): DayColumn(), DayColumnProps, HOURS, todayNumber(), BlockCallbacks, blockPlacement(), formatMinutes(), KIND_CLASS (+4 more)

### Community 72 - "env.ts"
Cohesion: 0.13
Nodes (7): vitest, DEFAULT_MODEL_ID, env, env, TestEnv, env, TestEnv

### Community 73 - "apiRequest"
Cohesion: 0.14
Nodes (24): DailyScreenController, DailyScreenDeps, DailyScreenSnapshot, DailyScreenStatus, MilestoneListProps, MilestoneView, MilestoneRow(), MilestoneRowProps (+16 more)

### Community 75 - "daily/page.tsx"
Cohesion: 0.36
Nodes (6): DailyPage(), addDaysISO(), DayNav(), DayNavProps, todayISO(), MilestoneList()

### Community 76 - "ImageAttach.tsx"
Cohesion: 0.67
Nodes (3): encodeImageFile(), ImageAttach(), handleFiles()

### Community 77 - "layout.tsx"
Cohesion: 0.15
Nodes (11): geistMono, geistSans, metadata, RootLayout(), ChatPane(), createRefreshController(), RefreshProvider(), RoutineRefresh (+3 more)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `env.ts` to `slots.ts`, `chat.test.ts`, `models.test.ts`, `milestones_generate.test.ts`, `milestones.test.ts`, `settings_routes.test.ts`, `offtimes.test.ts`, `ops.test.ts`, `fixer_route.test.ts`, `fixer.ts`, `bakeoff.mjs`, `middleware/auth.ts`, `summarize.ts`, `TaskDialog.tsx`, `summarize.test.ts`, `OfTimeDialog.tsx`, `tasks.ts`, `milestones_routes.test.ts`, `routines_model.test.ts`, `fixer.test.ts`, `auth-provider.test.tsx`, `MilestoneList.tsx`, `account/page.tsx`, `ChatPane.tsx`, `apiRequest`, `createAccountController`?**
  _High betweenness centrality (0.492) - this node is a cross-community bridge._
- **Should `fixer_route.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1286549707602339 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `WeekGrid.tsx`, `TaskDialog.tsx`, `OfTimeDialog.tsx`, `DayColumn.tsx`, `apiRequest`, `daily/page.tsx`, `ImageAttach.tsx`, `auth-provider.tsx`, `layout.tsx`, `web/package.json`, `api-routine.ts`, `account/page.tsx`, `ChatPane.tsx`?**
  _High betweenness centrality (0.120) - this node is a cross-community bridge._
- **Should `chat.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08901515151515152 - nodes in this community are weakly interconnected._
- **Why does `HttpError` connect `offtimes.ts` to `index.ts`, `models.test.ts`, `index.ts`, `milestones.test.ts`, `tasks.ts`, `tasks_screen.dart`, `settings.ts`, `milestones.ts`, `ops.test.ts`, `chat.ts`, `fixer.ts`, `settings.ts`, `middleware/auth.ts`, `ops.ts`?**
  _High betweenness centrality (0.067) - this node is a cross-community bridge._
- **Should `fixer.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10227272727272728 - nodes in this community are weakly interconnected._
- **Should `bakeoff.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.06236786469344609 - nodes in this community are weakly interconnected._