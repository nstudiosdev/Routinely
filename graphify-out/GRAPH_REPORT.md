# Graph Report - Context_Based_Routine_Creator  (2026-12-07)

## Corpus Check
- 148 files · ~116,907 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 9 file(s) not represented in the graph (top: (none) 4, .example 2, .lock 1)

## Summary
- 1799 nodes · 3477 edges · 78 communities (77 shown, 1 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 27 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `48d40acd`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- package.json
- main.dart
- pubspec.yaml
- manifest.json
- analysis_options.yaml
- login_screen.dart
- dependencies
- task_editor.dart
- tasks_screen_test.dart
- manifest.json
- task_repository.dart
- analysis_options.yaml
- tasks_screen.dart
- attach_document_sheet_test.dart
- settings_screen.dart
- offtimes.test.ts
- dependencies
- queries.ts
- tasks.ts
- shell_navigation_test.dart
- chat.test.ts
- routines.ts
- generate.test.ts
- fixer_route.test.ts
- chat.ts
- prompts.ts
- rules.ts
- bakeoff.mjs
- settings.ts
- middleware/auth.ts
- ops.ts
- summarize.ts
- fixer.ts
- 0001_init.sql
- zod
- TaskDialog.tsx
- summarize.test.ts
- manifest.json
- OfTimeDialog.tsx
- index.ts
- tasks.ts
- package.json
- offtimes.ts
- milestones_routes.test.ts
- auth_route.test.ts
- auth-provider.tsx
- index.ts
- analysis_options.yaml
- TaskRepository
- web/package.json
- settings.ts
- milestones.ts
- routines_model.test.ts
- fixer.test.ts
- gateway.ts
- auth-provider.test.tsx
- queries.ts
- context.ts
- MilestoneList.tsx
- api-routine.ts
- RoutineRepository
- slots.ts
- account/page.tsx
- ChatPane.tsx
- compilerOptions
- apiRequest
- WeekGrid.tsx
- worker/package.json
- createAccountController
- WeekGrid
- chat-pane.test.tsx
- DayColumn.tsx
- vitest
- ProofAttach.tsx
- createRoutineGridController
- daily/page.tsx
- ChatPane
- RefreshProvider.tsx

## God Nodes (most connected - your core abstractions)
1. `HttpError` - 67 edges
2. `Env` - 40 edges
3. `vitest` - 38 edges
4. `apiRequest()` - 35 edges
5. `react` - 25 edges
6. `callModel()` - 21 edges
7. `runTool()` - 20 edges
8. `requireAuth()` - 19 edges
9. `compilerOptions` - 17 edges
10. `issueSession()` - 17 edges

## Surprising Connections (you probably didn't know these)
- `_ExpiredSettingsRepository` --implements--> `SettingsRepository`  [EXTRACTED]
  app/test/routine_review_test.dart → app/lib/data/routine_repository.dart
- `_FakeSettingsRepository` --implements--> `SettingsRepository`  [EXTRACTED]
  app/test/routine_review_test.dart → app/lib/data/routine_repository.dart
- `_FakeRepository` --implements--> `TaskRepository`  [EXTRACTED]
  app/test/attach_document_sheet_test.dart → app/lib/data/task_repository.dart
- `_FakeTaskRepository` --implements--> `TaskRepository`  [EXTRACTED]
  app/test/routine_review_test.dart → app/lib/data/task_repository.dart
- `_FakeRepository` --implements--> `TaskRepository`  [EXTRACTED]
  app/test/tasks_screen_test.dart → app/lib/data/task_repository.dart

## Import Cycles
- 2-file cycle: `worker/src/ai/context.ts -> worker/src/routes/routines.ts -> worker/src/ai/context.ts`
- 2-file cycle: `worker/src/ai/ops.ts -> worker/src/routes/routines.ts -> worker/src/ai/ops.ts`

## Communities (78 total, 1 thin omitted)

### Community 0 - "package.json"
Cohesion: 0.04
Nodes (48): accept, acceptedIds, api, _block, blocks, create, day, _draft (+40 more)

### Community 1 - "main.dart"
Cohesion: 0.04
Nodes (44): _accept, _accepted, _adoptResult, _answerControllers, _answerError, build, _buildBody, _busy (+36 more)

### Community 2 - "pubspec.yaml"
Cohesion: 0.05
Nodes (40): _actionError, actionLabel, _attach, build, _buildAttachButton, _buildBody, _buildHeader, _busy (+32 more)

### Community 3 - "manifest.json"
Cohesion: 0.05
Nodes (36): _acceptance, build, _buildAcceptanceField, _buildDeadlineField, _buildEffortFields, _buildHoursField, _buildMinutesField, _buildTitleField (+28 more)

### Community 4 - "analysis_options.yaml"
Cohesion: 0.05
Nodes (37): accent, accentStrong, accentTint, AppColors, AppElevation, AppRadius, AppSpacing, AppTypography (+29 more)

### Community 5 - "login_screen.dart"
Cohesion: 0.06
Nodes (30): actionLabel, build, _buildBody, _buildList, _buildSection, createState, _emptyAction, _errorMessage (+22 more)

### Community 6 - "dependencies"
Cohesion: 0.06
Nodes (34): accept, api, AvailableHours, blockId, BlockKind, blocks, day, end (+26 more)

### Community 7 - "task_editor.dart"
Cohesion: 0.06
Nodes (29): acceptanceCriteria, api, create, createdAt, deadline, description, estHoursPerWeek, estMinutesPerDay (+21 more)

### Community 8 - "tasks_screen_test.dart"
Cohesion: 0.05
Nodes (30): build, iterations, violations, ViolationsPanel, block, blocks, build, day (+22 more)

### Community 9 - "manifest.json"
Cohesion: 0.07
Nodes (24): api, create, documents, _extractedBytes, _extractedText, _fakeExtractor, _FakeServer, fetchAll (+16 more)

### Community 10 - "task_repository.dart"
Cohesion: 0.11
Nodes (15): ApiException, SessionExpiredException, SignInCancelledException, EmptyDocumentException, ValidationException, clientWith, main, store (+7 more)

### Community 11 - "analysis_options.yaml"
Cohesion: 0.09
Nodes (15): apiClient, build, createState, initState, main, _navigatorKey, _openRoutine, _openSettings (+7 more)

### Community 12 - "tasks_screen.dart"
Cohesion: 0.11
Nodes (36): acceptRoutine(), getRoutine(), getScheduleBlock(), insertReplanFeedback(), listScheduleBlocks(), ScheduleBlockRecord, toRoutine(), acceptVersion() (+28 more)

### Community 13 - "attach_document_sheet_test.dart"
Cohesion: 0.08
Nodes (21): TaskPatch, acceptanceCriteria, api, create, deadline, estHoursPerWeek, estMinutesPerDay, fetchAll (+13 more)

### Community 14 - "settings_screen.dart"
Cohesion: 0.08
Nodes (22): build, _buildBody, createState, dispose, _endController, _formKey, _handleSessionExpired, _hhmm (+14 more)

### Community 15 - "offtimes.test.ts"
Cohesion: 0.22
Nodes (13): createOfftime(), deleteOfftime(), env, FixedEventBody, FixedEventListResponse, FixedEventResponse, getOfftimes(), jsonHeaders() (+5 more)

### Community 16 - "dependencies"
Cohesion: 0.07
Nodes (32): _bluePath, build, _buildBrandHeader, _buildSignInCard, createState, _errorMessage, _GoogleGPainter, _GoogleSignInButton (+24 more)

### Community 17 - "queries.ts"
Cohesion: 0.08
Nodes (23): dependencies, cupertino_icons, file_picker, flutter, google_sign_in, http, material_ui, shared_preferences (+15 more)

### Community 18 - "tasks.ts"
Cohesion: 0.09
Nodes (16): attemptCount, attemptLightweightAuthentication, authenticate, authenticationEvents, authorizationRequiresUserInteraction, clientAuthorizationTokensForScopes, disconnect, events (+8 more)

### Community 19 - "shell_navigation_test.dart"
Cohesion: 0.10
Nodes (17): ApiClient, baseUrl, completer, _googleSignInInitialized, httpClient, IdTokenFlow, kWebSignInTimeout, message (+9 more)

### Community 20 - "chat.test.ts"
Cohesion: 0.07
Nodes (35): insertFixedEvent(), insertRoutine(), insertScheduleBlocks(), insertTask(), NewScheduleBlock, callModelMock, Change, env (+27 more)

### Community 21 - "routines.ts"
Cohesion: 0.09
Nodes (18): api, document, documentId, DocumentStatus, DocumentTextExtractor, DocumentUploader, error, extractAndUpload (+10 more)

### Community 22 - "generate.test.ts"
Cohesion: 0.11
Nodes (8): main, pumpLogin, httpClient, _json, main, shellApp, signIn, main

### Community 23 - "fixer_route.test.ts"
Cohesion: 0.13
Nodes (13): callModelMock, createTask(), env, FixerSnapshot, fixerSnapshot(), jsonHeaders(), post(), PostResult (+5 more)

### Community 24 - "chat.ts"
Cohesion: 0.09
Nodes (33): Session, Action, availableHoursSchema, buildSystemPrompt(), callRoutineRoute(), chatBodySchema, contextFor(), createOfftimeSchema (+25 more)

### Community 25 - "prompts.ts"
Cohesion: 0.12
Nodes (11): clear, read, _sessionKey, SessionStore, write, draftResponse, jsonResponse, main (+3 more)

### Community 26 - "rules.ts"
Cohesion: 0.23
Nodes (8): eventSpanMinutes(), MIN_DAY_OF_WEEK, toMinutes(), UserSettings, validateRoutine(), ViolationRule, weekdayOfDeadline(), SETTINGS

### Community 27 - "bakeoff.mjs"
Cohesion: 0.13
Nodes (18): callNim(), crc32(), CRC_TABLE, DAY_MS(), DAY_OF_WEEK_BY_ABBR, eventWindows(), FIXED_WINDOWS, FIXTURE_CONTEXT (+10 more)

### Community 28 - "settings.ts"
Cohesion: 0.15
Nodes (15): blockSchema, buildGenerationMessages(), buildUserMessage(), DAY_HELP, fenceSafe(), GenerationOutcome, hhmmSchema, ModelBlock (+7 more)

### Community 29 - "middleware/auth.ts"
Cohesion: 0.07
Nodes (35): DEFAULT_MODEL_ID, DEFAULT_SPEC, ModelSpec, REGISTRY, Env, Context, getGoogleJwks(), GOOGLE_ISSUERS (+27 more)

### Community 30 - "ops.ts"
Cohesion: 0.21
Nodes (18): BlockRow, clamp(), firstFreeSlot(), fixedEventSpan(), loadContext(), LoadResult, moveBlock(), overlaps() (+10 more)

### Community 31 - "summarize.ts"
Cohesion: 0.15
Nodes (11): RRULE_WEEKDAY_CODES, DAY_OF_WEEK_LABELS, callModelMock, createTask(), env, jsonHeaders(), post(), PostResult (+3 more)

### Community 32 - "fixer.ts"
Cohesion: 0.22
Nodes (12): applyPatch(), blockIdSchema, buildFixMessages(), DAY_HELP, fenceSafe(), hhmmSchema, Move, moveSchema (+4 more)

### Community 33 - "0001_init.sql"
Cohesion: 0.18
Nodes (14): fixed_events, idx_schedule_blocks_routine, idx_tasks_type, profiles, replan_feedback, routines, schedule_blocks, task_documents (+6 more)

### Community 34 - "zod"
Cohesion: 0.17
Nodes (11): _ErrorBanner, _GoogleGLogo, _BlockTile, _DayColumn, WeekCalendar, _DocumentChip, _ErrorBanner, _StatusBlock (+3 more)

### Community 35 - "TaskDialog.tsx"
Cohesion: 0.06
Nodes (60): pdfjs-dist, TasksPage(), confirmRemove(), load(), onSaved(), openEdit(), ConfirmDelete(), ConfirmDeleteProps (+52 more)

### Community 36 - "summarize.test.ts"
Cohesion: 0.23
Nodes (11): callModelMock, createTask(), DocRow, env, getRow(), jsonHeaders(), postDocument(), PostResult (+3 more)

### Community 37 - "manifest.json"
Cohesion: 0.18
Nodes (10): background_color, description, display, icons, name, orientation, prefer_related_applications, short_name (+2 more)

### Community 38 - "OfTimeDialog.tsx"
Cohesion: 0.08
Nodes (43): OffTimesPage(), confirmRemove(), load(), DAY_CHIP_LABELS, DayChips(), DayChipsProps, BASE_FIELDS, ORIGINAL (+35 more)

### Community 39 - "index.ts"
Cohesion: 0.20
Nodes (17): getTask(), insertPendingDocument(), listDocumentsForTask(), toTask(), corsHeaders(), fetch(), isAllowedOrigin(), withCors() (+9 more)

### Community 40 - "tasks.ts"
Cohesion: 0.14
Nodes (22): buildGenerationContext(), deleteTask(), getDocsForTasks(), listReplanFeedback(), listTasks(), patchTask(), setRoutineStatus(), Task (+14 more)

### Community 41 - "package.json"
Cohesion: 0.20
Nodes (7): jsonResponse, main, pumpSettings, repositoryWith, store, textOfField, windowResponse

### Community 42 - "offtimes.ts"
Cohesion: 0.20
Nodes (17): zod, deleteFixedEvent(), toFixedEvent(), updateFixedEvent(), assertRecurRule(), contextFor(), createBodySchema, createEvent() (+9 more)

### Community 43 - "milestones_routes.test.ts"
Cohesion: 0.18
Nodes (12): insertMilestone(), Milestone, NewMilestone, DocumentBody, env, ListResponse, MilestoneBody, request() (+4 more)

### Community 44 - "auth_route.test.ts"
Cohesion: 0.25
Nodes (5): jose, dependencies, jose@^6.2.19, zod@^4.6.7, env

### Community 45 - "auth-provider.tsx"
Cohesion: 0.07
Nodes (32): next, react, geistMono, geistSans, metadata, RootLayout(), LoginPage(), RefreshProvider() (+24 more)

### Community 46 - "index.ts"
Cohesion: 0.33
Nodes (5): analyzer, exclude, include, linter, rules

### Community 47 - "analysis_options.yaml"
Cohesion: 0.50
Nodes (4): TaskRepository, _FakeRepository, _FakeTaskRepository, _FakeRepository

### Community 48 - "TaskRepository"
Cohesion: 0.67
Nodes (3): SettingsRepository, _ExpiredSettingsRepository, _FakeSettingsRepository

### Community 49 - "web/package.json"
Cohesion: 0.08
Nodes (32): eslint, eslint-config-next, react-dom, tailwindcss, @tailwindcss/turbopack, @types/node, @types/react, @types/react-dom (+24 more)

### Community 50 - "settings.ts"
Cohesion: 0.27
Nodes (13): resolveModel(), getProfileSettings(), setProfileSettings(), contextFor(), getSettings(), handleSettings(), hhmmSchema, parseBody() (+5 more)

### Community 51 - "milestones.ts"
Cohesion: 0.12
Nodes (32): countMilestonesForDay(), getMilestone(), insertMilestoneDocument(), listMilestoneDocuments(), listMilestoneDocumentsForDay(), listMilestonesForDay(), setMilestoneDone(), toMilestone() (+24 more)

### Community 52 - "routines_model.test.ts"
Cohesion: 0.27
Nodes (8): callModelMock, createTask(), env, jsonHeaders(), post(), PostResult, TestEnv, url()

### Community 53 - "fixer.test.ts"
Cohesion: 0.20
Nodes (9): MAX_FIX_ITERATIONS, block(), callModelMock, env, FIXED, overlappingBlocks(), SETTINGS, TASK (+1 more)

### Community 54 - "gateway.ts"
Cohesion: 0.29
Nodes (8): buckets, callModel(), ChatMessage, ModelRequest, RateLimitedError, takePermit(), BASE_TIME, env

### Community 55 - "auth-provider.test.tsx"
Cohesion: 0.11
Nodes (20): FetchStub, createAuthState(), attachUnauthorizedListener(), onUnauthorized(), handleUnauthorized(), initFromStorage(), setSnapshot(), signInWithCredential() (+12 more)

### Community 56 - "queries.ts"
Cohesion: 0.07
Nodes (34): DocFactRow, DocumentRecord, DocumentState, DocumentStateRow, FIXED_EVENT_PATCH_COLUMNS, FixedEventRow, getDocument(), insertDocumentFact() (+26 more)

### Community 57 - "context.ts"
Cohesion: 0.31
Nodes (8): availableHoursOf(), GenerationContext, REPLAN_FEEDBACK_LIMIT, toUserSettings(), GenerationContext, DocFact, FixedEventRecord, FixedEvent

### Community 58 - "MilestoneList.tsx"
Cohesion: 0.15
Nodes (22): milestoneFixture(), mockDeps(), clearGenerationGuard(), generationGuard, guardKey(), hasAttempted(), markAttempted(), createDailyScreenController() (+14 more)

### Community 59 - "api-routine.ts"
Cohesion: 0.13
Nodes (20): GenerateCTA(), onGenerate(), GenerateCTAProps, QuestionsPanel(), onSubmit(), QuestionsPanelProps, RefreshBar(), RefreshBarProps (+12 more)

### Community 61 - "slots.ts"
Cohesion: 0.18
Nodes (19): blockPlacement(), formatMinutes(), KIND_CLASS, RoutineBlock(), onPointerMove(), onPointerUp(), columnDay(), applyDrag() (+11 more)

### Community 62 - "account/page.tsx"
Cohesion: 0.15
Nodes (18): AccountController, AccountDeps, AccountPage(), AccountSnapshot, INITIAL, initialsFor(), ModelSelector(), handleChange() (+10 more)

### Community 63 - "ChatPane.tsx"
Cohesion: 0.18
Nodes (17): ChangesBanner(), ChatMessage, ChatPaneController, ChatPaneDeps, ChatPaneSnapshot, INITIAL_SNAPSHOT, MessageList(), ChatChange (+9 more)

### Community 64 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib (+11 more)

### Community 65 - "apiRequest"
Cohesion: 0.18
Nodes (12): ApiError, apiRequest(), events, seen, HttpMethod, addMilestoneDocument(), generateMilestones(), listMilestoneDocuments() (+4 more)

### Community 66 - "WeekGrid.tsx"
Cohesion: 0.17
Nodes (12): BLOCK_A, BLOCK_B, GridStatus, HOURS, INITIAL_SNAPSHOT, LatestRoutinePayload, MIN_PER_PX, PX_PER_HOUR (+4 more)

### Community 67 - "worker/package.json"
Cohesion: 0.16
Nodes (14): @cloudflare/vitest-plugin, @cloudflare/workers-types, wrangler, devDependencies, @cloudflare/vitest-plugin@^1.0.0, @cloudflare/workers-types@^5.20261201.1, vitest@^4.1.12, wrangler@^4.170.0 (+6 more)

### Community 68 - "createAccountController"
Cohesion: 0.20
Nodes (6): PROFILE, STORED, createAccountController(), emit(), errorText(), isValidHoursEdge()

### Community 69 - "WeekGrid"
Cohesion: 0.17
Nodes (9): RoutinePage(), chipColor(), DOT, StatusChip(), StatusChipProps, padHour(), useGridMetrics(), rect() (+1 more)

### Community 70 - "chat-pane.test.tsx"
Cohesion: 0.23
Nodes (6): mockDeps(), okResult(), createChatController(), emit(), errorFor(), statusOf()

### Community 71 - "DayColumn.tsx"
Cohesion: 0.23
Nodes (10): DayColumn(), DayColumnProps, HOURS, todayNumber(), BlockCallbacks, RoutineBlockProps, GridMetrics, RoutineGridController (+2 more)

### Community 72 - "vitest"
Cohesion: 0.22
Nodes (3): vitest, env, TestEnv

### Community 73 - "ProofAttach.tsx"
Cohesion: 0.27
Nodes (9): MilestoneRow(), MilestoneRowProps, ProofAttach(), onPick(), ProofAttachProps, ProofSubmitDeps, submitProof(), Milestone (+1 more)

### Community 74 - "createRoutineGridController"
Cohesion: 0.35
Nodes (10): bannerFor(), createRoutineGridController(), emit(), load(), moveBlock(), persistOptimistic(), resizeBlock(), showQuestions() (+2 more)

### Community 75 - "daily/page.tsx"
Cohesion: 0.36
Nodes (6): DailyPage(), addDaysISO(), DayNav(), DayNavProps, todayISO(), MilestoneList()

### Community 76 - "ChatPane"
Cohesion: 0.25
Nodes (5): ChatPane(), Composer(), encodeImageFile(), ImageAttach(), handleFiles()

### Community 77 - "RefreshProvider.tsx"
Cohesion: 0.29
Nodes (4): createRefreshController(), RoutineRefresh, RoutineRefreshContext, useRoutineRefresh()

## Knowledge Gaps
- **500 isolated node(s):** `IdTokenFlow`, `statusCode`, `message`, `_googleSignInInitialized`, `kWebSignInTimeout` (+495 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 962 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `offtimes.test.ts`, `chat.test.ts`, `fixer_route.test.ts`, `rules.ts`, `middleware/auth.ts`, `summarize.ts`, `TaskDialog.tsx`, `summarize.test.ts`, `OfTimeDialog.tsx`, `tasks.ts`, `milestones_routes.test.ts`, `auth_route.test.ts`, `milestones.ts`, `routines_model.test.ts`, `fixer.test.ts`, `gateway.ts`, `auth-provider.test.tsx`, `MilestoneList.tsx`, `slots.ts`, `account/page.tsx`, `apiRequest`, `WeekGrid.tsx`, `worker/package.json`, `createAccountController`, `chat-pane.test.tsx`?**
  _High betweenness centrality (0.172) - this node is a cross-community bridge._
- **What connects `IdTokenFlow`, `statusCode`, `message` to the rest of the system?**
  _500 weakly-connected nodes found - possible missing edges._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.038461538461538464 - nodes in this community are weakly interconnected._
- **Why does `react` connect `auth-provider.tsx` to `WeekGrid.tsx`, `TaskDialog.tsx`, `OfTimeDialog.tsx`, `ProofAttach.tsx`, `daily/page.tsx`, `ChatPane`, `RefreshProvider.tsx`, `web/package.json`, `MilestoneList.tsx`, `api-routine.ts`, `slots.ts`, `account/page.tsx`, `ChatPane.tsx`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Should `main.dart` be split into smaller, more focused modules?**
  _Cohesion score 0.0425531914893617 - nodes in this community are weakly interconnected._
- **Why does `HttpError` connect `milestones.ts` to `index.ts`, `tasks.ts`, `offtimes.ts`, `tasks_screen.dart`, `settings.ts`, `chat.test.ts`, `chat.ts`, `middleware/auth.ts`, `ops.ts`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Should `pubspec.yaml` be split into smaller, more focused modules?**
  _Cohesion score 0.046511627906976744 - nodes in this community are weakly interconnected._