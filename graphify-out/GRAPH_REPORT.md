# Graph Report - Context_Based_Routine_Creator  (2026-12-11)

## Corpus Check
- 125 files · ~104,145 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .example 2, (none) 2, .ico 1)

## Summary
- 1149 nodes · 2700 edges · 46 communities
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 27 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `de37679b`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- slots.ts
- fixer.ts
- account-screen.tsx
- models.test.ts
- rules.ts
- react
- gateway.ts
- settings_routes.test.ts
- index.ts
- ops.ts
- settings.ts
- routines.ts
- milestones_routes.test.ts
- auth-provider.test.tsx
- offtimes.test.ts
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
- queries.ts
- routines_model.test.ts
- fixer.test.ts
- createAuthState
- context.ts
- api-routine.ts
- createRoutineGridController
- ModelSelector.tsx
- api-chat.ts
- compilerOptions
- WeekGrid.tsx
- WeekGrid
- chat-pane.test.tsx
- DayColumn.tsx
- env.ts
- apiRequest
- ChatPane.tsx

## God Nodes (most connected - your core abstractions)
1. `HttpError` - 72 edges
2. `Env` - 42 edges
3. `vitest` - 41 edges
4. `apiRequest()` - 35 edges
5. `callModel()` - 25 edges
6. `runTool()` - 24 edges
7. `react` - 24 edges
8. `requireAuth()` - 19 edges
9. `issueSession()` - 17 edges
10. `compilerOptions` - 17 edges

## Surprising Connections (you probably didn't know these)
- `seedMilestone()` --calls--> `insertMilestone()`  [EXTRACTED]
  worker/test/milestones_routes.test.ts → worker/src/db/queries.ts
- `RoutineGridSnapshot` --references--> `RoutineBlock`  [EXTRACTED]
  web/components/routine/WeekGrid.tsx → web/lib/api-routine.ts
- `regenerateRoutine()` --calls--> `apiRequest()`  [EXTRACTED]
  web/lib/api-routine.ts → web/lib/api.ts
- `GenerationContext` --references--> `Task`  [EXTRACTED]
  worker/src/ai/prompts.ts → worker/src/db/queries.ts
- `runTool()` --calls--> `insertTask()`  [EXTRACTED]
  worker/src/routes/chat.ts → worker/src/db/queries.ts

## Import Cycles
- None detected.

## Communities (46 total, 0 thin omitted)

### Community 0 - "slots.ts"
Cohesion: 0.17
Nodes (10): BLOCK_A, BLOCK_B, LatestRoutinePayload, DAY_BOUNDS, DAY_END, DAY_LABELS, DAY_START, GRID_MINUTES (+2 more)

### Community 1 - "fixer.ts"
Cohesion: 0.16
Nodes (17): invokeFixLoop(), applyPatch(), blockIdSchema, buildFixMessages(), DAY_HELP, fenceSafe(), FixLoopResult, hhmmSchema (+9 more)

### Community 2 - "account-screen.tsx"
Cohesion: 0.12
Nodes (17): AccountController, AccountDeps, AccountPage(), AccountSnapshot, createAccountController(), emit(), errorText(), INITIAL (+9 more)

### Community 3 - "models.test.ts"
Cohesion: 0.15
Nodes (14): DEFAULT_MODEL, DEFAULT_MODEL_ID, DEFAULT_SPEC, ModelSpec, REGISTRY, env, TestEnv, env (+6 more)

### Community 4 - "rules.ts"
Cohesion: 0.21
Nodes (9): ALL_DAYS, eventSpanMinutes(), RRULE_WEEKDAYS, toMinutes(), UserSettings, validateRoutine(), ViolationRule, weekdayOfDeadline() (+1 more)

### Community 5 - "react"
Cohesion: 0.07
Nodes (32): next, react, geistMono, geistSans, metadata, RootLayout(), LoginPage(), instant (+24 more)

### Community 7 - "gateway.ts"
Cohesion: 0.19
Nodes (13): buckets, callModel(), ChatMessage, DeltaCallback, fetchWithTimeout(), isAbortError(), ModelRequest, RateLimitedError (+5 more)

### Community 8 - "settings_routes.test.ts"
Cohesion: 0.31
Nodes (7): env, getSettings(), jsonHeaders(), putSettings(), SettingsBody, TestEnv, url()

### Community 9 - "index.ts"
Cohesion: 0.18
Nodes (20): getTask(), insertPendingDocument(), listDocumentsForTask(), corsHeaders(), fetch(), isAllowedOrigin(), withCors(), requireAuth() (+12 more)

### Community 10 - "ops.ts"
Cohesion: 0.23
Nodes (16): BlockRow, clamp(), firstFreeSlot(), fixedEventSpan(), loadContext(), LoadResult, moveBlock(), overlaps() (+8 more)

### Community 11 - "settings.ts"
Cohesion: 0.27
Nodes (13): resolveModel(), getProfileSettings(), setProfileSettings(), contextFor(), getSettings(), handleSettings(), hhmmSchema, parseBody() (+5 more)

### Community 12 - "routines.ts"
Cohesion: 0.15
Nodes (30): acceptRoutine(), getRoutine(), getScheduleBlock(), listScheduleBlocks(), ScheduleBlockRecord, toRoutine(), HttpError, acceptVersion() (+22 more)

### Community 13 - "milestones_routes.test.ts"
Cohesion: 0.20
Nodes (9): DocumentBody, env, ListResponse, MilestoneBody, request(), seedMilestone(), TestEnv, url() (+1 more)

### Community 14 - "auth-provider.test.tsx"
Cohesion: 0.22
Nodes (6): FakeWindow, GisCallback, GisMock, SeenRequest, SESSION_JWT, WindowListener

### Community 15 - "offtimes.test.ts"
Cohesion: 0.22
Nodes (13): createOfftime(), deleteOfftime(), env, FixedEventBody, FixedEventListResponse, FixedEventResponse, getOfftimes(), jsonHeaders() (+5 more)

### Community 20 - "chat.test.ts"
Cohesion: 0.05
Nodes (44): insertFixedEvent(), insertReplanFeedback(), insertRoutine(), insertScheduleBlocks(), insertTask(), NewScheduleBlock, setRoutineStatus(), Task (+36 more)

### Community 23 - "fixer_route.test.ts"
Cohesion: 0.13
Nodes (13): callModelMock, createTask(), env, FixerSnapshot, fixerSnapshot(), jsonHeaders(), post(), PostResult (+5 more)

### Community 24 - "chat.ts"
Cohesion: 0.06
Nodes (42): deleteRoutine(), Session, Action, availableHoursSchema, buildSystemPrompt(), canonicalJson(), chatBodySchema, ChatChange (+34 more)

### Community 27 - "bakeoff.mjs"
Cohesion: 0.07
Nodes (32): @cloudflare/vitest-plugin, @cloudflare/workers-types, wrangler, devDependencies, @cloudflare/vitest-plugin@^1.0.0, @cloudflare/workers-types@^5.20261201.1, vitest@^4.1.12, wrangler@^4.170.0 (+24 more)

### Community 28 - "settings.ts"
Cohesion: 0.15
Nodes (15): blockSchema, buildGenerationMessages(), buildUserMessage(), DAY_HELP, fenceSafe(), GenerationOutcome, hhmmSchema, ModelBlock (+7 more)

### Community 29 - "middleware/auth.ts"
Cohesion: 0.14
Nodes (13): jose, jose@^6.2.19, Context, getGoogleJwks(), GOOGLE_ISSUERS, GOOGLE_JWKS_URL, GoogleProfile, issueSession() (+5 more)

### Community 31 - "summarize.ts"
Cohesion: 0.15
Nodes (11): MIN_DAY_OF_WEEK, RRULE_WEEKDAY_CODES, callModelMock, createTask(), env, jsonHeaders(), post(), PostResult (+3 more)

### Community 33 - "0001_init.sql"
Cohesion: 0.18
Nodes (14): fixed_events, idx_schedule_blocks_routine, idx_tasks_type, profiles, replan_feedback, routines, schedule_blocks, task_documents (+6 more)

### Community 35 - "TaskDialog.tsx"
Cohesion: 0.05
Nodes (62): pdfjs-dist, instant, Page(), TasksPage(), confirmRemove(), load(), onSaved(), openEdit() (+54 more)

### Community 36 - "summarize.test.ts"
Cohesion: 0.23
Nodes (11): callModelMock, createTask(), DocRow, env, getRow(), jsonHeaders(), postDocument(), PostResult (+3 more)

### Community 38 - "OfTimeDialog.tsx"
Cohesion: 0.07
Nodes (45): OffTimesPage(), confirmRemove(), load(), instant, Page(), DAY_CHIP_LABELS, DayChips(), DayChipsProps (+37 more)

### Community 40 - "tasks.ts"
Cohesion: 0.18
Nodes (17): zod, dependencies, zod@^4.6.7, deleteTask(), listTasks(), patchTask(), toTask(), contextFor() (+9 more)

### Community 42 - "offtimes.ts"
Cohesion: 0.22
Nodes (17): deleteFixedEvent(), listFixedEvents(), toFixedEvent(), updateFixedEvent(), assertRecurRule(), contextFor(), createBodySchema, createEvent() (+9 more)

### Community 49 - "web/package.json"
Cohesion: 0.08
Nodes (32): eslint, eslint-config-next, react-dom, tailwindcss, @tailwindcss/turbopack, @types/node, @types/react, @types/react-dom (+24 more)

### Community 51 - "queries.ts"
Cohesion: 0.05
Nodes (68): countMilestonesForDay(), DocFactRow, DocumentRecord, DocumentState, DocumentStateRow, FIXED_EVENT_PATCH_COLUMNS, FixedEventRow, getDocument() (+60 more)

### Community 52 - "routines_model.test.ts"
Cohesion: 0.27
Nodes (8): callModelMock, createTask(), env, jsonHeaders(), post(), PostResult, TestEnv, url()

### Community 53 - "fixer.test.ts"
Cohesion: 0.20
Nodes (9): MAX_FIX_ITERATIONS, block(), callModelMock, env, FIXED, overlappingBlocks(), SETTINGS, TASK (+1 more)

### Community 55 - "createAuthState"
Cohesion: 0.27
Nodes (10): createAuthState(), attachUnauthorizedListener(), onUnauthorized(), handleUnauthorized(), initFromStorage(), setSnapshot(), signInWithCredential(), signInWithGoogle() (+2 more)

### Community 57 - "context.ts"
Cohesion: 0.24
Nodes (12): availableHoursOf(), buildGenerationContext(), GenerationContext, REPLAN_FEEDBACK_LIMIT, toUserSettings(), GenerationContext, DocFact, FixedEventRecord (+4 more)

### Community 59 - "api-routine.ts"
Cohesion: 0.14
Nodes (17): GenerateCTA(), onGenerate(), GenerateCTAProps, QuestionsPanel(), onSubmit(), QuestionsPanelProps, generateRoutine(), GenerateRoutineInput (+9 more)

### Community 61 - "createRoutineGridController"
Cohesion: 0.19
Nodes (19): RoutineBlock(), onPointerMove(), onPointerUp(), bannerFor(), createRoutineGridController(), emit(), load(), moveBlock() (+11 more)

### Community 62 - "ModelSelector.tsx"
Cohesion: 0.26
Nodes (9): ModelSelector(), handleChange(), shouldLoadModels(), listModels(), getSettings(), putSettings(), seen, SeenRequest (+1 more)

### Community 63 - "api-chat.ts"
Cohesion: 0.09
Nodes (25): mockDeps(), okResult(), ApiError, applyStreamEvent(), chatBody(), ChatStreamEvent, createSseParser(), MAX_CHAT_HISTORY (+17 more)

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
Cohesion: 0.36
Nodes (4): createChatController(), emit(), isProtocolText(), validateChatImages()

### Community 71 - "DayColumn.tsx"
Cohesion: 0.24
Nodes (12): DayColumn(), DayColumnProps, HOURS, todayNumber(), BlockCallbacks, blockPlacement(), formatMinutes(), KIND_CLASS (+4 more)

### Community 72 - "env.ts"
Cohesion: 0.12
Nodes (10): vitest, Env, env, BASE_TIME, env, SeenRequest, BASE_TIME, env (+2 more)

### Community 73 - "apiRequest"
Cohesion: 0.08
Nodes (47): DailyPage(), instant, Page(), milestoneFixture(), mockDeps(), addDaysISO(), DayNav(), DayNavProps (+39 more)

### Community 77 - "ChatPane.tsx"
Cohesion: 0.09
Nodes (25): ChangesBanner(), ChatMessage, ChatPane(), ChatPaneController, ChatPaneDeps, ChatPaneSnapshot, errorFor(), INITIAL_SNAPSHOT (+17 more)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `env.ts` to `slots.ts`, `account-screen.tsx`, `models.test.ts`, `rules.ts`, `gateway.ts`, `settings_routes.test.ts`, `milestones_routes.test.ts`, `auth-provider.test.tsx`, `offtimes.test.ts`, `chat.test.ts`, `fixer_route.test.ts`, `chat.ts`, `bakeoff.mjs`, `middleware/auth.ts`, `summarize.ts`, `TaskDialog.tsx`, `summarize.test.ts`, `OfTimeDialog.tsx`, `queries.ts`, `routines_model.test.ts`, `fixer.test.ts`, `ModelSelector.tsx`, `api-chat.ts`, `apiRequest`?**
  _High betweenness centrality (0.517) - this node is a cross-community bridge._
- **Are the 7 inferred relationships involving `callModel()` (e.g. with `chat.test.ts` and `fixer_route.test.ts`) actually correct?**
  _`callModel()` has 7 INFERRED edges - model-reasoned connections that need verification._
- **Should `account-screen.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1164021164021164 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `account-screen.tsx`, `TaskDialog.tsx`, `WeekGrid.tsx`, `OfTimeDialog.tsx`, `DayColumn.tsx`, `apiRequest`, `ChatPane.tsx`, `web/package.json`, `api-routine.ts`, `ModelSelector.tsx`?**
  _High betweenness centrality (0.094) - this node is a cross-community bridge._
- **Should `models.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.14619883040935672 - nodes in this community are weakly interconnected._
- **Why does `HttpError` connect `routines.ts` to `fixer.ts`, `models.test.ts`, `gateway.ts`, `tasks.ts`, `index.ts`, `ops.ts`, `settings.ts`, `offtimes.ts`, `env.ts`, `queries.ts`, `chat.test.ts`, `chat.ts`, `middleware/auth.ts`?**
  _High betweenness centrality (0.083) - this node is a cross-community bridge._
- **Should `react` be split into smaller, more focused modules?**
  _Cohesion score 0.07342995169082125 - nodes in this community are weakly interconnected._