# Graph Report - Context_Based_Routine_Creator  (2026-12-06)

## Corpus Check
- 61 files · ~54,572 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 3, .example 2, .lock 1)

## Summary
- 1015 nodes · 1631 edges · 49 communities
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 5 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `feda38ae`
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
- document_uploader.dart
- dependencies
- queries.ts
- tasks.ts
- shell_navigation_test.dart
- middleware/auth.ts
- routines.ts
- generate.test.ts
- fixer.ts
- api_client.dart
- prompts.ts
- fixer.ts
- State
- settings.ts
- settings.ts
- markUnrealistic
- summarize.ts
- summarize.ts
- StatelessWidget
- zod
- HttpError
- summarize.test.ts
- manifest.json
- env.ts
- fixer.test.ts
- settings_screen_test.dart
- package.json
- middleware/auth.ts
- index.ts
- settings_routes.test.ts
- core/theme.dart
- index.ts
- analysis_options.yaml
- TaskRepository

## God Nodes (most connected - your core abstractions)
1. `HttpError` - 31 edges
2. `Env` - 23 edges
3. `performGeneration()` - 19 edges
4. `vitest` - 16 edges
5. `callModel()` - 14 edges
6. `requireAuth()` - 11 edges
7. `Task` - 11 edges
8. `handleRoutines()` - 10 edges
9. `handleTasks()` - 10 edges
10. `validateRoutine()` - 10 edges

## Surprising Connections (you probably didn't know these)
- `acceptVersion()` --calls--> `HttpError`  [EXTRACTED]
  worker/src/routes/routines.ts → worker/src/middleware/auth.ts
- `generateRoutine()` --calls--> `HttpError`  [EXTRACTED]
  worker/src/routes/routines.ts → worker/src/middleware/auth.ts
- `handleRoutines()` --calls--> `HttpError`  [EXTRACTED]
  worker/src/routes/routines.ts → worker/src/middleware/auth.ts
- `invokeFixLoop()` --calls--> `HttpError`  [EXTRACTED]
  worker/src/routes/routines.ts → worker/src/middleware/auth.ts
- `invokeModel()` --calls--> `HttpError`  [EXTRACTED]
  worker/src/routes/routines.ts → worker/src/middleware/auth.ts

## Import Cycles
- None detected.

## Communities (49 total, 0 thin omitted)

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
Nodes (33): accept, api, AvailableHours, blockId, BlockKind, blocks, day, end (+25 more)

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
Cohesion: 0.08
Nodes (17): RoutineRepository, apiClient, build, createState, initState, main, _navigatorKey, _openRoutine (+9 more)

### Community 12 - "tasks_screen.dart"
Cohesion: 0.16
Nodes (16): insertScheduleBlocks(), listFixedEvents(), listReplanFeedback(), NewScheduleBlock, ALL_DAYS, availableHoursOf(), contextFor(), daysOfRecurRule() (+8 more)

### Community 13 - "attach_document_sheet_test.dart"
Cohesion: 0.08
Nodes (21): TaskPatch, acceptanceCriteria, api, create, deadline, estHoursPerWeek, estMinutesPerDay, fetchAll (+13 more)

### Community 14 - "settings_screen.dart"
Cohesion: 0.08
Nodes (22): build, _buildBody, createState, dispose, _endController, _formKey, _handleSessionExpired, _hhmm (+14 more)

### Community 15 - "document_uploader.dart"
Cohesion: 0.25
Nodes (14): deleteTask(), getTask(), insertTask(), patchTask(), contextFor(), createBodySchema, createTask(), handleTasks() (+6 more)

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

### Community 20 - "middleware/auth.ts"
Cohesion: 0.09
Nodes (25): DocFactRow, DocumentRecord, DocumentState, DocumentStateRow, FixedEventRecord, getDocsForTasks(), insertRoutine(), listTasks() (+17 more)

### Community 21 - "routines.ts"
Cohesion: 0.10
Nodes (18): api, document, documentId, DocumentStatus, DocumentTextExtractor, DocumentUploader, error, extractAndUpload (+10 more)

### Community 22 - "generate.test.ts"
Cohesion: 0.11
Nodes (8): main, pumpLogin, httpClient, _json, main, shellApp, signIn, main

### Community 23 - "fixer.ts"
Cohesion: 0.13
Nodes (13): callModelMock, createTask(), env, FixerSnapshot, fixerSnapshot(), jsonHeaders(), post(), PostResult (+5 more)

### Community 24 - "api_client.dart"
Cohesion: 0.11
Nodes (19): @cloudflare/vitest-plugin, @cloudflare/workers-types, jose, wrangler, zod, dependencies, jose@^6.2.19, zod@^4.6.7 (+11 more)

### Community 25 - "prompts.ts"
Cohesion: 0.12
Nodes (11): clear, read, _sessionKey, SessionStore, write, draftResponse, jsonResponse, main (+3 more)

### Community 26 - "fixer.ts"
Cohesion: 0.17
Nodes (16): invokeFixLoop(), applyPatch(), blockIdSchema, buildFixMessages(), DAY_HELP, fenceSafe(), FixLoopResult, hhmmSchema (+8 more)

### Community 27 - "State"
Cohesion: 0.18
Nodes (11): DAY_OF_WEEK_LABELS, eventSpanMinutes(), FixedEvent, MAX_DAY_OF_WEEK, MIN_DAY_OF_WEEK, toMinutes(), UserSettings, validateRoutine() (+3 more)

### Community 28 - "settings.ts"
Cohesion: 0.13
Nodes (18): blockSchema, buildGenerationMessages(), buildUserMessage(), DAY_HELP, fenceSafe(), GenerationContext, GenerationOutcome, hhmmSchema (+10 more)

### Community 29 - "settings.ts"
Cohesion: 0.29
Nodes (10): getProfileSettings(), setProfileSettings(), contextFor(), getSettings(), hhmmSchema, parseBody(), putSettings(), readEdge() (+2 more)

### Community 30 - "markUnrealistic"
Cohesion: 0.25
Nodes (8): acceptRoutine(), getRoutine(), getScheduleBlock(), insertReplanFeedback(), toRoutine(), acceptVersion(), markUnrealistic(), parseBody()

### Community 31 - "summarize.ts"
Cohesion: 0.16
Nodes (10): RRULE_WEEKDAY_CODES, callModelMock, createTask(), env, jsonHeaders(), post(), PostResult, RoutineRow (+2 more)

### Community 32 - "summarize.ts"
Cohesion: 0.23
Nodes (12): getDocument(), insertDocumentFact(), markDocumentFailed(), recordDocumentAttempt(), queue(), extractJson(), factsSchema, handleSummarizeBatch() (+4 more)

### Community 33 - "StatelessWidget"
Cohesion: 0.30
Nodes (12): insertPendingDocument(), listDocumentsForTask(), HttpError, requireAuth(), contextFor(), createBodySchema, createDocument(), documentIdFor() (+4 more)

### Community 34 - "zod"
Cohesion: 0.17
Nodes (11): _ErrorBanner, _GoogleGLogo, _BlockTile, _DayColumn, WeekCalendar, _DocumentChip, _ErrorBanner, _StatusBlock (+3 more)

### Community 35 - "HttpError"
Cohesion: 0.23
Nodes (10): _GoogleSignInButton, _GoogleSignInButtonState, LoginScreen, _LoginScreenState, RoutineReviewScreen, _RoutineReviewScreenState, _UnrealisticDialog, _UnrealisticDialogState (+2 more)

### Community 36 - "summarize.test.ts"
Cohesion: 0.23
Nodes (11): callModelMock, createTask(), DocRow, env, getRow(), jsonHeaders(), postDocument(), PostResult (+3 more)

### Community 37 - "manifest.json"
Cohesion: 0.18
Nodes (10): background_color, description, display, icons, name, orientation, prefer_related_applications, short_name (+2 more)

### Community 38 - "env.ts"
Cohesion: 0.19
Nodes (5): vitest, Env, env, env, TestEnv

### Community 39 - "fixer.test.ts"
Cohesion: 0.29
Nodes (8): buckets, callModel(), ChatMessage, ModelRequest, RateLimitedError, takePermit(), BASE_TIME, env

### Community 40 - "settings_screen_test.dart"
Cohesion: 0.20
Nodes (9): MAX_FIX_ITERATIONS, block(), callModelMock, env, FIXED, overlappingBlocks(), SETTINGS, TASK (+1 more)

### Community 41 - "package.json"
Cohesion: 0.20
Nodes (7): jsonResponse, main, pumpSettings, repositoryWith, store, textOfField, windowResponse

### Community 42 - "middleware/auth.ts"
Cohesion: 0.15
Nodes (12): Context, getGoogleJwks(), GOOGLE_ISSUERS, GOOGLE_JWKS_URL, GoogleProfile, issueSession(), Session, verifyGoogleIdToken() (+4 more)

### Community 43 - "index.ts"
Cohesion: 0.29
Nodes (11): corsHeaders(), fetch(), isAllowedOrigin(), withCors(), DOCUMENTS_PATH, generateRoutine(), handleRoutines(), parseOptionalBody() (+3 more)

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

## Knowledge Gaps
- **499 isolated node(s):** `IdTokenFlow`, `statusCode`, `message`, `_googleSignInInitialized`, `kWebSignInTimeout` (+494 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 688 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `ApiClient` connect `shell_navigation_test.dart` to `dependencies`, `task_editor.dart`, `manifest.json`, `analysis_options.yaml`, `routines.ts`?**
  _High betweenness centrality (0.020) - this node is a cross-community bridge._
- **What connects `IdTokenFlow`, `statusCode`, `message` to the rest of the system?**
  _499 weakly-connected nodes found - possible missing edges._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.038461538461538464 - nodes in this community are weakly interconnected._
- **Why does `Env` connect `env.ts` to `summarize.ts`, `StatelessWidget`, `summarize.test.ts`, `fixer.test.ts`, `settings_screen_test.dart`, `middleware/auth.ts`, `index.ts`, `tasks_screen.dart`, `settings_routes.test.ts`, `document_uploader.dart`, `middleware/auth.ts`, `fixer.ts`, `fixer.ts`, `settings.ts`, `summarize.ts`?**
  _High betweenness centrality (0.009) - this node is a cross-community bridge._
- **Should `main.dart` be split into smaller, more focused modules?**
  _Cohesion score 0.0425531914893617 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `env.ts` to `summarize.test.ts`, `fixer.test.ts`, `settings_screen_test.dart`, `middleware/auth.ts`, `settings_routes.test.ts`, `middleware/auth.ts`, `fixer.ts`, `api_client.dart`, `State`, `summarize.ts`?**
  _High betweenness centrality (0.008) - this node is a cross-community bridge._
- **Should `pubspec.yaml` be split into smaller, more focused modules?**
  _Cohesion score 0.046511627906976744 - nodes in this community are weakly interconnected._