# Graph Report - Context_Based_Routine_Creator  (2026-12-07)

## Corpus Check
- 76 files · ~81,012 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 3, .example 2, .lock 1)

## Summary
- 1233 nodes · 2206 edges · 56 communities (55 shown, 1 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 10 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `57e01427`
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
- State
- summarize.test.ts
- manifest.json
- summarize.ts
- index.ts
- tasks.ts
- package.json
- offtimes.ts
- milestones_routes.test.ts
- settings_routes.test.ts
- core/theme.dart
- index.ts
- analysis_options.yaml
- TaskRepository
- models.test.ts
- settings.ts
- queries.ts
- routines_model.test.ts
- fixer.test.ts
- gateway.ts
- TaskEditor

## God Nodes (most connected - your core abstractions)
1. `HttpError` - 61 edges
2. `Env` - 36 edges
3. `vitest` - 23 edges
4. `runTool()` - 20 edges
5. `callModel()` - 18 edges
6. `requireAuth()` - 17 edges
7. `issueSession()` - 14 edges
8. `handleChat()` - 13 edges
9. `performGeneration()` - 13 edges
10. `buildGenerationContext()` - 12 edges

## Surprising Connections (you probably didn't know these)
- `performGeneration()` --calls--> `toUserSettings()`  [EXTRACTED]
  worker/src/routes/routines.ts → worker/src/ai/context.ts
- `GenerationContext` --references--> `FixedEvent`  [EXTRACTED]
  worker/src/ai/context.ts → worker/src/validate/rules.ts
- `buildGenerationContext()` --calls--> `getProfileSettings()`  [EXTRACTED]
  worker/src/ai/context.ts → worker/src/db/queries.ts
- `handleChat()` --calls--> `buildGenerationContext()`  [EXTRACTED]
  worker/src/routes/chat.ts → worker/src/ai/context.ts
- `performGeneration()` --calls--> `buildGenerationContext()`  [EXTRACTED]
  worker/src/routes/routines.ts → worker/src/ai/context.ts

## Import Cycles
- 2-file cycle: `worker/src/ai/context.ts -> worker/src/routes/routines.ts -> worker/src/ai/context.ts`

## Communities (56 total, 1 thin omitted)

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
Nodes (34): _acceptance, build, _buildAcceptanceField, _buildDeadlineField, _buildEffortFields, _buildHoursField, _buildMinutesField, _buildTitleField (+26 more)

### Community 4 - "analysis_options.yaml"
Cohesion: 0.05
Nodes (37): accent, accentStrong, accentTint, AppColors, AppElevation, AppRadius, AppSpacing, AppTypography (+29 more)

### Community 5 - "login_screen.dart"
Cohesion: 0.06
Nodes (30): actionLabel, build, _buildBody, _buildList, _buildSection, createState, _emptyAction, _errorMessage (+22 more)

### Community 6 - "dependencies"
Cohesion: 0.05
Nodes (35): accept, api, AvailableHours, blockId, BlockKind, blocks, day, end (+27 more)

### Community 7 - "task_editor.dart"
Cohesion: 0.06
Nodes (29): acceptanceCriteria, api, create, createdAt, deadline, description, estHoursPerWeek, estMinutesPerDay (+21 more)

### Community 8 - "tasks_screen_test.dart"
Cohesion: 0.06
Nodes (27): RoutineBlock, block, blocks, build, day, gridHeight, height, hours (+19 more)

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
Cohesion: 0.18
Nodes (24): acceptRoutine(), getRoutine(), getScheduleBlock(), insertReplanFeedback(), HttpError, callRoutineRoute(), acceptVersion(), ALL_DAYS (+16 more)

### Community 13 - "attach_document_sheet_test.dart"
Cohesion: 0.08
Nodes (21): TaskPatch, acceptanceCriteria, api, create, deadline, estHoursPerWeek, estMinutesPerDay, fetchAll (+13 more)

### Community 14 - "settings_screen.dart"
Cohesion: 0.08
Nodes (20): build, _buildBody, createState, dispose, _endController, _formKey, _handleSessionExpired, _hhmm (+12 more)

### Community 15 - "offtimes.test.ts"
Cohesion: 0.22
Nodes (13): createOfftime(), deleteOfftime(), env, FixedEventBody, FixedEventListResponse, FixedEventResponse, getOfftimes(), jsonHeaders() (+5 more)

### Community 16 - "dependencies"
Cohesion: 0.08
Nodes (22): _bluePath, build, _buildBrandHeader, _buildSignInCard, createState, _errorMessage, _GoogleGPainter, _greenPath (+14 more)

### Community 17 - "queries.ts"
Cohesion: 0.08
Nodes (23): dependencies, cupertino_icons, file_picker, flutter, google_sign_in, http, material_ui, shared_preferences (+15 more)

### Community 18 - "tasks.ts"
Cohesion: 0.09
Nodes (16): attemptCount, attemptLightweightAuthentication, authenticate, authenticationEvents, authorizationRequiresUserInteraction, clientAuthorizationTokensForScopes, disconnect, events (+8 more)

### Community 19 - "shell_navigation_test.dart"
Cohesion: 0.09
Nodes (17): ApiClient, baseUrl, completer, _googleSignInInitialized, httpClient, IdTokenFlow, kWebSignInTimeout, message (+9 more)

### Community 20 - "chat.test.ts"
Cohesion: 0.13
Nodes (19): insertFixedEvent(), insertRoutine(), insertScheduleBlocks(), insertTask(), NewScheduleBlock, callModelMock, Change, env (+11 more)

### Community 21 - "routines.ts"
Cohesion: 0.10
Nodes (18): api, document, documentId, DocumentStatus, DocumentTextExtractor, DocumentUploader, error, extractAndUpload (+10 more)

### Community 22 - "generate.test.ts"
Cohesion: 0.11
Nodes (8): main, pumpLogin, httpClient, _json, main, shellApp, signIn, main

### Community 23 - "fixer_route.test.ts"
Cohesion: 0.13
Nodes (13): callModelMock, createTask(), env, FixerSnapshot, fixerSnapshot(), jsonHeaders(), post(), PostResult (+5 more)

### Community 24 - "chat.ts"
Cohesion: 0.09
Nodes (33): buildGenerationMessages(), Session, Action, availableHoursSchema, buildSystemPrompt(), chatBodySchema, contextFor(), createOfftimeSchema (+25 more)

### Community 25 - "prompts.ts"
Cohesion: 0.12
Nodes (11): clear, read, _sessionKey, SessionStore, write, draftResponse, jsonResponse, main (+3 more)

### Community 26 - "rules.ts"
Cohesion: 0.18
Nodes (12): Task, DAY_OF_WEEK_LABELS, eventSpanMinutes(), FixedEvent, MAX_DAY_OF_WEEK, MIN_DAY_OF_WEEK, toMinutes(), UserSettings (+4 more)

### Community 27 - "bakeoff.mjs"
Cohesion: 0.06
Nodes (35): @cloudflare/vitest-plugin, @cloudflare/workers-types, wrangler, zod, dependencies, zod@^4.6.7, devDependencies, @cloudflare/vitest-plugin@^1.0.0 (+27 more)

### Community 28 - "settings.ts"
Cohesion: 0.15
Nodes (14): ChatMessage, blockSchema, buildUserMessage(), DAY_HELP, fenceSafe(), GenerationOutcome, hhmmSchema, ModelBlock (+6 more)

### Community 29 - "middleware/auth.ts"
Cohesion: 0.13
Nodes (15): jose, jose@^6.2.19, Env, Context, getGoogleJwks(), GOOGLE_ISSUERS, GOOGLE_JWKS_URL, GoogleProfile (+7 more)

### Community 30 - "ops.ts"
Cohesion: 0.23
Nodes (16): BlockRow, clamp(), firstFreeSlot(), fixedEventSpan(), loadContext(), LoadResult, moveBlock(), overlaps() (+8 more)

### Community 31 - "summarize.ts"
Cohesion: 0.16
Nodes (10): RRULE_WEEKDAY_CODES, callModelMock, createTask(), env, jsonHeaders(), post(), PostResult, RoutineRow (+2 more)

### Community 32 - "fixer.ts"
Cohesion: 0.18
Nodes (15): applyPatch(), blockIdSchema, buildFixMessages(), DAY_HELP, fenceSafe(), FixLoopResult, hhmmSchema, Move (+7 more)

### Community 33 - "0001_init.sql"
Cohesion: 0.18
Nodes (14): fixed_events, idx_schedule_blocks_routine, idx_tasks_type, profiles, replan_feedback, routines, schedule_blocks, task_documents (+6 more)

### Community 34 - "zod"
Cohesion: 0.17
Nodes (11): _ErrorBanner, _GoogleGLogo, _BlockTile, _DayColumn, WeekCalendar, _DocumentChip, _ErrorBanner, _StatusBlock (+3 more)

### Community 35 - "State"
Cohesion: 0.20
Nodes (12): _GoogleSignInButton, _GoogleSignInButtonState, LoginScreen, _LoginScreenState, RoutineReviewScreen, _RoutineReviewScreenState, _UnrealisticDialog, _UnrealisticDialogState (+4 more)

### Community 36 - "summarize.test.ts"
Cohesion: 0.23
Nodes (11): callModelMock, createTask(), DocRow, env, getRow(), jsonHeaders(), postDocument(), PostResult (+3 more)

### Community 37 - "manifest.json"
Cohesion: 0.18
Nodes (10): background_color, description, display, icons, name, orientation, prefer_related_applications, short_name (+2 more)

### Community 38 - "summarize.ts"
Cohesion: 0.23
Nodes (12): getDocument(), insertDocumentFact(), markDocumentFailed(), recordDocumentAttempt(), queue(), extractJson(), factsSchema, handleSummarizeBatch() (+4 more)

### Community 39 - "index.ts"
Cohesion: 0.19
Nodes (18): getTask(), insertPendingDocument(), listDocumentsForTask(), toTask(), corsHeaders(), fetch(), isAllowedOrigin(), withCors() (+10 more)

### Community 40 - "tasks.ts"
Cohesion: 0.17
Nodes (17): deleteTask(), patchTask(), setRoutineStatus(), TaskDraft, contextFor(), createBodySchema, createTask(), handleTasks() (+9 more)

### Community 41 - "package.json"
Cohesion: 0.20
Nodes (7): jsonResponse, main, pumpSettings, repositoryWith, store, textOfField, windowResponse

### Community 42 - "offtimes.ts"
Cohesion: 0.24
Nodes (15): deleteFixedEvent(), updateFixedEvent(), assertRecurRule(), contextFor(), createBodySchema, createEvent(), handleOfftimes(), hhmmSchema (+7 more)

### Community 43 - "milestones_routes.test.ts"
Cohesion: 0.13
Nodes (11): vitest, DocumentBody, env, ListResponse, MilestoneBody, request(), TestEnv, url() (+3 more)

### Community 44 - "settings_routes.test.ts"
Cohesion: 0.31
Nodes (7): env, getSettings(), jsonHeaders(), putSettings(), SettingsBody, TestEnv, url()

### Community 45 - "core/theme.dart"
Cohesion: 0.25
Nodes (4): build, iterations, violations, ViolationsPanel

### Community 46 - "index.ts"
Cohesion: 0.33
Nodes (5): analyzer, exclude, include, linter, rules

### Community 47 - "analysis_options.yaml"
Cohesion: 0.50
Nodes (4): TaskRepository, _FakeRepository, _FakeTaskRepository, _FakeRepository

### Community 48 - "TaskRepository"
Cohesion: 0.67
Nodes (3): SettingsRepository, _ExpiredSettingsRepository, _FakeSettingsRepository

### Community 49 - "models.test.ts"
Cohesion: 0.23
Nodes (11): DEFAULT_MODEL_ID, DEFAULT_SPEC, ModelSpec, REGISTRY, env, getSettings(), jsonHeaders(), putSettings() (+3 more)

### Community 50 - "settings.ts"
Cohesion: 0.26
Nodes (14): resolveModel(), getProfileSettings(), setProfileSettings(), requireAuth(), contextFor(), getSettings(), handleSettings(), hhmmSchema (+6 more)

### Community 51 - "queries.ts"
Cohesion: 0.05
Nodes (64): availableHoursOf(), buildGenerationContext(), GenerationContext, REPLAN_FEEDBACK_LIMIT, toUserSettings(), GenerationContext, countMilestonesForDay(), DocFact (+56 more)

### Community 52 - "routines_model.test.ts"
Cohesion: 0.27
Nodes (8): callModelMock, createTask(), env, jsonHeaders(), post(), PostResult, TestEnv, url()

### Community 53 - "fixer.test.ts"
Cohesion: 0.20
Nodes (9): MAX_FIX_ITERATIONS, block(), callModelMock, env, FIXED, overlappingBlocks(), SETTINGS, TASK (+1 more)

### Community 54 - "gateway.ts"
Cohesion: 0.33
Nodes (7): buckets, callModel(), ModelRequest, RateLimitedError, takePermit(), BASE_TIME, env

## Knowledge Gaps
- **499 isolated node(s):** `accept`, `acceptedIds`, `api`, `_block`, `blocks` (+494 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 773 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `milestones_routes.test.ts` to `summarize.test.ts`, `tasks.ts`, `settings_routes.test.ts`, `offtimes.test.ts`, `models.test.ts`, `queries.ts`, `chat.test.ts`, `fixer.test.ts`, `gateway.ts`, `fixer_route.test.ts`, `routines_model.test.ts`, `rules.ts`, `bakeoff.mjs`, `middleware/auth.ts`, `summarize.ts`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Are the 6 inferred relationships involving `callModel()` (e.g. with `chat.test.ts` and `fixer_route.test.ts`) actually correct?**
  _`callModel()` has 6 INFERRED edges - model-reasoned connections that need verification._
- **What connects `accept`, `acceptedIds`, `api` to the rest of the system?**
  _499 weakly-connected nodes found - possible missing edges._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.038461538461538464 - nodes in this community are weakly interconnected._
- **Why does `Env` connect `middleware/auth.ts` to `tasks_screen.dart`, `offtimes.test.ts`, `chat.test.ts`, `fixer_route.test.ts`, `chat.ts`, `ops.ts`, `summarize.ts`, `fixer.ts`, `summarize.test.ts`, `summarize.ts`, `index.ts`, `tasks.ts`, `offtimes.ts`, `milestones_routes.test.ts`, `settings_routes.test.ts`, `models.test.ts`, `settings.ts`, `queries.ts`, `routines_model.test.ts`, `fixer.test.ts`, `gateway.ts`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **Should `main.dart` be split into smaller, more focused modules?**
  _Cohesion score 0.0425531914893617 - nodes in this community are weakly interconnected._
- **Why does `ApiClient` connect `shell_navigation_test.dart` to `dependencies`, `task_editor.dart`, `manifest.json`, `analysis_options.yaml`, `routines.ts`?**
  _High betweenness centrality (0.014) - this node is a cross-community bridge._