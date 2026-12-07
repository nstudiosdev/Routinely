# Graph Report - Context_Based_Routine_Creator  (2026-12-07)

## Corpus Check
- 123 files · ~97,055 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: .example 2, (none) 2, .ico 1)

## Summary
- 1107 nodes · 2604 edges · 51 communities (49 shown, 2 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 27 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `280a4a77`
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
- auth-provider.test.tsx
- next
- chat-pane.test.tsx
- routines.ts
- offtimes.test.ts
- ops.test.ts
- fixer_route.test.ts
- chat.ts
- rules.ts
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
- milestones_routes.test.ts
- auth-provider.tsx
- web/package.json
- HttpError
- routines_model.test.ts
- fixer.test.ts
- auth-provider.test.tsx
- queries.ts
- context.ts
- api-routine.ts
- createRoutineGridController
- ModelSelector.tsx
- ChatPane.tsx
- compilerOptions
- api.test.ts
- WeekGrid.tsx
- createAccountController
- WeekGrid
- chat-pane.test.tsx
- DayColumn.tsx
- env.ts
- apiRequest
- layout.tsx

## God Nodes (most connected - your core abstractions)
1. `HttpError` - 70 edges
2. `Env` - 41 edges
3. `vitest` - 39 edges
4. `apiRequest()` - 35 edges
5. `react` - 24 edges
6. `callModel()` - 23 edges
7. `runTool()` - 21 edges
8. `requireAuth()` - 19 edges
9. `issueSession()` - 17 edges
10. `compilerOptions` - 17 edges

## Surprising Connections (you probably didn't know these)
- `RoutineGridSnapshot` --references--> `RoutineBlock`  [EXTRACTED]
  web/components/routine/WeekGrid.tsx → web/lib/api-routine.ts
- `seedMilestone()` --calls--> `insertMilestone()`  [EXTRACTED]
  worker/test/milestones_routes.test.ts → worker/src/db/queries.ts
- `regenerateRoutine()` --calls--> `apiRequest()`  [EXTRACTED]
  web/lib/api-routine.ts → web/lib/api.ts
- `AccountPage()` --calls--> `putSettings()`  [EXTRACTED]
  web/app/account/account-screen.tsx → web/lib/api-settings.ts
- `AccountPage()` --calls--> `setSnapshot()`  [EXTRACTED]
  web/app/account/account-screen.tsx → web/lib/auth-provider.tsx

## Import Cycles
- None detected.

## Communities (51 total, 2 thin omitted)

### Community 0 - "slots.ts"
Cohesion: 0.17
Nodes (10): BLOCK_A, BLOCK_B, LatestRoutinePayload, DAY_BOUNDS, DAY_END, DAY_LABELS, DAY_START, GRID_MINUTES (+2 more)

### Community 1 - "fixer.ts"
Cohesion: 0.18
Nodes (14): invokeFixLoop(), applyPatch(), blockIdSchema, buildFixMessages(), DAY_HELP, fenceSafe(), hhmmSchema, Move (+6 more)

### Community 2 - "account-screen.tsx"
Cohesion: 0.21
Nodes (12): AccountController, AccountDeps, AccountPage(), AccountSnapshot, INITIAL, initialsFor(), isValidHoursEdge(), instant (+4 more)

### Community 3 - "models.test.ts"
Cohesion: 0.33
Nodes (8): DEFAULT_MODEL, env, getSettings(), jsonHeaders(), putSettings(), SettingsBody, TestEnv, url()

### Community 4 - "milestones_generate.test.ts"
Cohesion: 0.18
Nodes (8): callModelMock, env, fixtureDraft, GeneratedMilestone, post(), PostResult, TestEnv, url()

### Community 5 - "react"
Cohesion: 0.24
Nodes (9): react, PanelController(), TITLES, initialsFor(), ITEMS, Sidebar(), ThemeToggle(), TransitionCapableDocument (+1 more)

### Community 6 - "summarize.ts"
Cohesion: 0.23
Nodes (12): getDocument(), insertDocumentFact(), markDocumentFailed(), recordDocumentAttempt(), queue(), extractJson(), factsSchema, handleSummarizeBatch() (+4 more)

### Community 7 - "gateway.ts"
Cohesion: 0.27
Nodes (9): buckets, callModel(), fetchWithTimeout(), ModelRequest, RateLimitedError, takePermit(), invokeModel(), BASE_TIME (+1 more)

### Community 8 - "settings_routes.test.ts"
Cohesion: 0.16
Nodes (9): vitest, env, env, getSettings(), jsonHeaders(), putSettings(), SettingsBody, TestEnv (+1 more)

### Community 9 - "auth-provider.test.tsx"
Cohesion: 0.22
Nodes (6): FakeWindow, GisCallback, GisMock, SeenRequest, SESSION_JWT, WindowListener

### Community 10 - "next"
Cohesion: 0.33
Nodes (3): next, instant, nextConfig

### Community 12 - "routines.ts"
Cohesion: 0.09
Nodes (41): BlockRow, clamp(), firstFreeSlot(), fixedEventSpan(), loadContext(), LoadResult, moveBlock(), overlaps() (+33 more)

### Community 15 - "offtimes.test.ts"
Cohesion: 0.22
Nodes (13): createOfftime(), deleteOfftime(), env, FixedEventBody, FixedEventListResponse, FixedEventResponse, getOfftimes(), jsonHeaders() (+5 more)

### Community 20 - "ops.test.ts"
Cohesion: 0.09
Nodes (26): insertFixedEvent(), insertRoutine(), insertScheduleBlocks(), NewScheduleBlock, callModelMock, Change, env, fixtureDraft (+18 more)

### Community 23 - "fixer_route.test.ts"
Cohesion: 0.13
Nodes (13): callModelMock, createTask(), env, FixerSnapshot, fixerSnapshot(), jsonHeaders(), post(), PostResult (+5 more)

### Community 24 - "chat.ts"
Cohesion: 0.08
Nodes (35): buildGenerationMessages(), Session, Action, availableHoursSchema, buildSystemPrompt(), chatBodySchema, contextFor(), createOfftimeSchema (+27 more)

### Community 26 - "rules.ts"
Cohesion: 0.18
Nodes (12): FixLoopResult, ALL_DAYS, eventSpanMinutes(), RRULE_WEEKDAYS, ScheduleBlock, toMinutes(), UserSettings, validateRoutine() (+4 more)

### Community 27 - "bakeoff.mjs"
Cohesion: 0.07
Nodes (35): @cloudflare/vitest-plugin, @cloudflare/workers-types, wrangler, zod, dependencies, zod@^4.6.7, devDependencies, @cloudflare/vitest-plugin@^1.0.0 (+27 more)

### Community 28 - "settings.ts"
Cohesion: 0.14
Nodes (15): ChatMessage, blockSchema, buildUserMessage(), DAY_HELP, fenceSafe(), GenerationOutcome, hhmmSchema, ModelBlock (+7 more)

### Community 29 - "middleware/auth.ts"
Cohesion: 0.14
Nodes (13): jose, jose@^6.2.19, Context, getGoogleJwks(), GOOGLE_ISSUERS, GOOGLE_JWKS_URL, GoogleProfile, issueSession() (+5 more)

### Community 31 - "summarize.ts"
Cohesion: 0.15
Nodes (11): MAX_DAY_OF_WEEK, RRULE_WEEKDAY_CODES, callModelMock, createTask(), env, jsonHeaders(), post(), PostResult (+3 more)

### Community 33 - "0001_init.sql"
Cohesion: 0.18
Nodes (14): fixed_events, idx_schedule_blocks_routine, idx_tasks_type, profiles, replan_feedback, routines, schedule_blocks, task_documents (+6 more)

### Community 35 - "TaskDialog.tsx"
Cohesion: 0.05
Nodes (61): pdfjs-dist, instant, Page(), TasksPage(), confirmRemove(), load(), onSaved(), openEdit() (+53 more)

### Community 36 - "summarize.test.ts"
Cohesion: 0.23
Nodes (11): callModelMock, createTask(), DocRow, env, getRow(), jsonHeaders(), postDocument(), PostResult (+3 more)

### Community 38 - "OfTimeDialog.tsx"
Cohesion: 0.07
Nodes (43): OffTimesPage(), confirmRemove(), load(), instant, Page(), DAY_CHIP_LABELS, DayChips(), DayChipsProps (+35 more)

### Community 40 - "tasks.ts"
Cohesion: 0.14
Nodes (25): GenerationContext, deleteTask(), DocFact, getTask(), insertReplanFeedback(), insertTask(), listTasks(), patchTask() (+17 more)

### Community 42 - "offtimes.ts"
Cohesion: 0.20
Nodes (18): deleteFixedEvent(), listFixedEvents(), toFixedEvent(), updateFixedEvent(), assertRecurRule(), contextFor(), createBodySchema, createEvent() (+10 more)

### Community 43 - "milestones_routes.test.ts"
Cohesion: 0.18
Nodes (11): Milestone, NewMilestone, DocumentBody, env, ListResponse, MilestoneBody, request(), seedMilestone() (+3 more)

### Community 45 - "auth-provider.tsx"
Cohesion: 0.18
Nodes (12): LoginPage(), AuthContext, AuthContextValue, AuthController, AuthStateSnapshot, base64UrlDecode(), decodeSessionProfile(), getAuthController() (+4 more)

### Community 49 - "web/package.json"
Cohesion: 0.07
Nodes (33): eslint, eslint-config-next, react-dom, tailwindcss, @tailwindcss/turbopack, @types/node, @types/react, @types/react-dom (+25 more)

### Community 51 - "HttpError"
Cohesion: 0.06
Nodes (70): DEFAULT_MODEL_ID, DEFAULT_SPEC, ModelSpec, REGISTRY, resolveModel(), getMilestone(), getProfileSettings(), insertMilestone() (+62 more)

### Community 52 - "routines_model.test.ts"
Cohesion: 0.27
Nodes (8): callModelMock, createTask(), env, jsonHeaders(), post(), PostResult, TestEnv, url()

### Community 53 - "fixer.test.ts"
Cohesion: 0.20
Nodes (9): MAX_FIX_ITERATIONS, block(), callModelMock, env, FIXED, overlappingBlocks(), SETTINGS, TASK (+1 more)

### Community 55 - "auth-provider.test.tsx"
Cohesion: 0.17
Nodes (16): events, seen, acceptRoutine(), createAuthState(), attachUnauthorizedListener(), onUnauthorized(), handleUnauthorized(), initFromStorage() (+8 more)

### Community 56 - "queries.ts"
Cohesion: 0.09
Nodes (23): countMilestonesForDay(), DocFactRow, DocumentRecord, DocumentState, DocumentStateRow, FIXED_EVENT_PATCH_COLUMNS, FixedEventRow, MilestoneDocumentRef (+15 more)

### Community 57 - "context.ts"
Cohesion: 0.29
Nodes (9): availableHoursOf(), buildGenerationContext(), GenerationContext, REPLAN_FEEDBACK_LIMIT, toUserSettings(), FixedEventRecord, getDocsForTasks(), listReplanFeedback() (+1 more)

### Community 59 - "api-routine.ts"
Cohesion: 0.14
Nodes (17): GenerateCTA(), onGenerate(), GenerateCTAProps, QuestionsPanel(), onSubmit(), QuestionsPanelProps, generateRoutine(), GenerateRoutineInput (+9 more)

### Community 61 - "createRoutineGridController"
Cohesion: 0.19
Nodes (19): RoutineBlock(), onPointerMove(), onPointerUp(), bannerFor(), createRoutineGridController(), emit(), load(), moveBlock() (+11 more)

### Community 62 - "ModelSelector.tsx"
Cohesion: 0.23
Nodes (10): ModelSelector(), handleChange(), shouldLoadModels(), listModels(), getSettings(), putSettings(), seen, SeenRequest (+2 more)

### Community 63 - "ChatPane.tsx"
Cohesion: 0.12
Nodes (23): ChangesBanner(), ChatMessage, ChatPane(), ChatPaneController, ChatPaneDeps, ChatPaneSnapshot, INITIAL_SNAPSHOT, shouldSeedModel() (+15 more)

### Community 64 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib (+11 more)

### Community 66 - "WeekGrid.tsx"
Cohesion: 0.16
Nodes (14): chipColor(), DOT, StatusChip(), StatusChipProps, GridStatus, HOURS, INITIAL_SNAPSHOT, MIN_PER_PX (+6 more)

### Community 68 - "createAccountController"
Cohesion: 0.22
Nodes (5): createAccountController(), emit(), errorText(), PROFILE, STORED

### Community 69 - "WeekGrid"
Cohesion: 0.22
Nodes (7): instant, Page(), RoutinePage(), padHour(), useGridMetrics(), rect(), WeekGrid()

### Community 70 - "chat-pane.test.tsx"
Cohesion: 0.31
Nodes (5): createChatController(), emit(), errorFor(), statusOf(), validateChatImages()

### Community 71 - "DayColumn.tsx"
Cohesion: 0.24
Nodes (12): DayColumn(), DayColumnProps, HOURS, todayNumber(), BlockCallbacks, blockPlacement(), formatMinutes(), KIND_CLASS (+4 more)

### Community 72 - "env.ts"
Cohesion: 0.16
Nodes (7): Env, BASE_TIME, env, env, TestEnv, env, TestEnv

### Community 73 - "apiRequest"
Cohesion: 0.07
Nodes (52): DailyPage(), instant, Page(), milestoneFixture(), mockDeps(), addDaysISO(), DayNav(), DayNavProps (+44 more)

### Community 77 - "layout.tsx"
Cohesion: 0.13
Nodes (12): geistMono, geistSans, metadata, RootLayout(), createRefreshController(), RefreshProvider(), RoutineRefresh, RoutineRefreshContext (+4 more)

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `settings_routes.test.ts` to `slots.ts`, `models.test.ts`, `milestones_generate.test.ts`, `gateway.ts`, `auth-provider.test.tsx`, `chat-pane.test.tsx`, `offtimes.test.ts`, `ops.test.ts`, `fixer_route.test.ts`, `rules.ts`, `bakeoff.mjs`, `middleware/auth.ts`, `summarize.ts`, `TaskDialog.tsx`, `summarize.test.ts`, `OfTimeDialog.tsx`, `tasks.ts`, `milestones_routes.test.ts`, `HttpError`, `routines_model.test.ts`, `fixer.test.ts`, `auth-provider.test.tsx`, `ModelSelector.tsx`, `createAccountController`, `env.ts`, `apiRequest`?**
  _High betweenness centrality (0.504) - this node is a cross-community bridge._
- **Should `routines.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09090909090909091 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `account-screen.tsx`, `TaskDialog.tsx`, `WeekGrid.tsx`, `OfTimeDialog.tsx`, `DayColumn.tsx`, `apiRequest`, `auth-provider.tsx`, `layout.tsx`, `web/package.json`, `api-routine.ts`, `ModelSelector.tsx`, `ChatPane.tsx`?**
  _High betweenness centrality (0.089) - this node is a cross-community bridge._
- **Should `ops.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08912655971479501 - nodes in this community are weakly interconnected._
- **Why does `HttpError` connect `HttpError` to `fixer.ts`, `models.test.ts`, `gateway.ts`, `tasks.ts`, `env.ts`, `offtimes.ts`, `routines.ts`, `ops.test.ts`, `chat.ts`, `middleware/auth.ts`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Should `fixer_route.test.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1286549707602339 - nodes in this community are weakly interconnected._
- **Should `chat.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08412698412698413 - nodes in this community are weakly interconnected._