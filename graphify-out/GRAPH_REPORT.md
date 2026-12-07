# Graph Report - Context_Based_Routine_Creator  (2026-12-07)

## Corpus Check
- 64 files · ~64,582 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 3, .example 2, .lock 1)

## Summary
- 1044 nodes · 1686 edges · 47 communities (44 shown, 3 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 6 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `65a4ebc4`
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
- queries.ts
- routines.ts
- generate.test.ts
- fixer.ts
- api_client.dart
- prompts.ts
- fixer.ts
- State
- settings.ts
- scripts
- RoutineReviewScreen
- summarize.ts
- _UnrealisticDialog
- zod
- State
- summarize.test.ts
- manifest.json
- vitest
- fixer.test.ts
- settings_screen_test.dart
- package.json
- middleware/auth.ts
- settings_routes.test.ts
- core/theme.dart
- index.ts
- analysis_options.yaml
- TaskRepository

## God Nodes (most connected - your core abstractions)
1. `HttpError` - 31 edges
2. `Env` - 25 edges
3. `performGeneration()` - 19 edges
4. `vitest` - 18 edges
5. `callModel()` - 14 edges
6. `Task` - 11 edges
7. `requireAuth()` - 11 edges
8. `handleTasks()` - 10 edges
9. `validateRoutine()` - 10 edges
10. `issueSession()` - 10 edges

## Surprising Connections (you probably didn't know these)
- `GenerationContext` --references--> `Task`  [EXTRACTED]
  worker/src/ai/prompts.ts → worker/src/db/queries.ts
- `performGeneration()` --calls--> `listTasks()`  [EXTRACTED]
  worker/src/routes/routines.ts → worker/src/db/queries.ts
- `handleTasks()` --calls--> `listTasks()`  [EXTRACTED]
  worker/src/routes/tasks.ts → worker/src/db/queries.ts
- `performGeneration()` --calls--> `insertRoutine()`  [EXTRACTED]
  worker/src/routes/routines.ts → worker/src/db/queries.ts
- `performGeneration()` --calls--> `getProfileSettings()`  [EXTRACTED]
  worker/src/routes/routines.ts → worker/src/db/queries.ts

## Import Cycles
- None detected.

## Communities (47 total, 3 thin omitted)

### Community 0 - "package.json"
Cohesion: 0.04
Nodes (48): accept, acceptedIds, api, _block, blocks, create, day, _draft (+40 more)

### Community 1 - "main.dart"
Cohesion: 0.04
Nodes (44): _accept, _accepted, _adoptResult, _answerControllers, _answerError, build, _buildBody, _busy (+36 more)

### Community 2 - "pubspec.yaml"
Cohesion: 0.05
Nodes (42): _actionError, actionLabel, _attach, AttachDocumentSheet, _AttachDocumentSheetState, build, _buildAttachButton, _buildBody (+34 more)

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
Cohesion: 0.14
Nodes (28): acceptRoutine(), getRoutine(), getScheduleBlock(), insertReplanFeedback(), insertScheduleBlocks(), listFixedEvents(), listReplanFeedback(), toRoutine() (+20 more)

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

### Community 20 - "queries.ts"
Cohesion: 0.05
Nodes (52): countMilestonesForDay(), DocFactRow, DocumentRecord, DocumentState, DocumentStateRow, FixedEventRecord, getDocsForTasks(), getDocument() (+44 more)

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
Cohesion: 0.21
Nodes (11): @cloudflare/vitest-plugin, @cloudflare/workers-types, wrangler, devDependencies, @cloudflare/vitest-plugin@^1.0.0, @cloudflare/workers-types@^5.20261201.1, vitest@^4.1.12, wrangler@^4.170.0 (+3 more)

### Community 25 - "prompts.ts"
Cohesion: 0.12
Nodes (11): clear, read, _sessionKey, SessionStore, write, draftResponse, jsonResponse, main (+3 more)

### Community 26 - "fixer.ts"
Cohesion: 0.16
Nodes (17): invokeFixLoop(), applyPatch(), blockIdSchema, buildFixMessages(), DAY_HELP, fenceSafe(), FixLoopResult, hhmmSchema (+9 more)

### Community 27 - "State"
Cohesion: 0.21
Nodes (10): Task, TaskDraft, eventSpanMinutes(), FixedEvent, toMinutes(), UserSettings, validateRoutine(), ViolationRule (+2 more)

### Community 28 - "settings.ts"
Cohesion: 0.14
Nodes (17): blockSchema, buildGenerationMessages(), buildUserMessage(), DAY_HELP, fenceSafe(), GenerationContext, GenerationOutcome, hhmmSchema (+9 more)

### Community 29 - "scripts"
Cohesion: 0.67
Nodes (3): scripts, dev, test

### Community 31 - "summarize.ts"
Cohesion: 0.15
Nodes (11): RRULE_WEEKDAY_CODES, MAX_DAY_OF_WEEK, callModelMock, createTask(), env, jsonHeaders(), post(), PostResult (+3 more)

### Community 34 - "zod"
Cohesion: 0.17
Nodes (11): _ErrorBanner, _GoogleGLogo, _BlockTile, _DayColumn, WeekCalendar, _DocumentChip, _ErrorBanner, _StatusBlock (+3 more)

### Community 35 - "State"
Cohesion: 0.32
Nodes (6): _GoogleSignInButton, _GoogleSignInButtonState, LoginScreen, _LoginScreenState, SettingsScreen, _SettingsScreenState

### Community 36 - "summarize.test.ts"
Cohesion: 0.23
Nodes (11): callModelMock, createTask(), DocRow, env, getRow(), jsonHeaders(), postDocument(), PostResult (+3 more)

### Community 37 - "manifest.json"
Cohesion: 0.18
Nodes (10): background_color, description, display, icons, name, orientation, prefer_related_applications, short_name (+2 more)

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
Cohesion: 0.05
Nodes (63): jose, zod, dependencies, jose@^6.2.19, zod@^4.6.7, deleteTask(), getProfileSettings(), getTask() (+55 more)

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
- **499 isolated node(s):** `accept`, `acceptedIds`, `api`, `_block`, `blocks` (+494 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 698 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Env` connect `middleware/auth.ts` to `summarize.test.ts`, `fixer.test.ts`, `settings_screen_test.dart`, `tasks_screen.dart`, `settings_routes.test.ts`, `offtimes.test.ts`, `queries.ts`, `fixer.ts`, `fixer.ts`, `summarize.ts`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._
- **What connects `accept`, `acceptedIds`, `api` to the rest of the system?**
  _499 weakly-connected nodes found - possible missing edges._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.038461538461538464 - nodes in this community are weakly interconnected._
- **Why does `ApiClient` connect `shell_navigation_test.dart` to `dependencies`, `task_editor.dart`, `manifest.json`, `analysis_options.yaml`, `routines.ts`?**
  _High betweenness centrality (0.012) - this node is a cross-community bridge._
- **Should `main.dart` be split into smaller, more focused modules?**
  _Cohesion score 0.0425531914893617 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `vitest` to `summarize.test.ts`, `fixer.test.ts`, `settings_screen_test.dart`, `middleware/auth.ts`, `settings_routes.test.ts`, `offtimes.test.ts`, `queries.ts`, `fixer.ts`, `api_client.dart`, `State`, `summarize.ts`?**
  _High betweenness centrality (0.012) - this node is a cross-community bridge._
- **Should `pubspec.yaml` be split into smaller, more focused modules?**
  _Cohesion score 0.045454545454545456 - nodes in this community are weakly interconnected._