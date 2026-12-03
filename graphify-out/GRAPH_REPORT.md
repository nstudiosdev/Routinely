# Graph Report - phase-a  (2026-12-03)

## Corpus Check
- 31 files · ~21,091 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .example 1, .lock 1)

## Summary
- 427 nodes · 590 edges · 13 communities
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 1 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `5be01107`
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

## God Nodes (most connected - your core abstractions)
1. `Env` - 11 edges
2. `HttpError` - 11 edges
3. `handleTasks()` - 10 edges
4. `vitest` - 9 edges
5. `dependencies` - 7 edges
6. `updateTask()` - 7 edges
7. `getTask()` - 6 edges
8. `verifyGoogleIdToken()` - 6 edges
9. `createTask()` - 6 edges
10. `jose` - 5 edges

## Surprising Connections (you probably didn't know these)
- `fetch()` --calls--> `handleTasks()`  [EXTRACTED]
  worker/src/index.ts → worker/src/routes/tasks.ts
- `_FakeRepository` --implements--> `TaskRepository`  [EXTRACTED]
  app/test/tasks_screen_test.dart → app/lib/data/task_repository.dart
- `createTask()` --calls--> `insertTask()`  [EXTRACTED]
  worker/src/routes/tasks.ts → worker/src/db/queries.ts
- `handleTasks()` --calls--> `listTasks()`  [EXTRACTED]
  worker/src/routes/tasks.ts → worker/src/db/queries.ts
- `updateTask()` --calls--> `getTask()`  [EXTRACTED]
  worker/src/routes/tasks.ts → worker/src/db/queries.ts

## Import Cycles
- None detected.

## Communities (13 total, 0 thin omitted)

### Community 0 - "package.json"
Cohesion: 0.05
Nodes (37): accent, accentStrong, accentTint, AppColors, AppElevation, AppRadius, AppSpacing, AppTypography (+29 more)

### Community 1 - "main.dart"
Cohesion: 0.06
Nodes (27): ApiException, baseUrl, _googleSignInInitialized, httpClient, IdTokenFlow, message, _pluginIdTokenFlow, SessionExpiredException (+19 more)

### Community 2 - "pubspec.yaml"
Cohesion: 0.09
Nodes (22): jose, vitest, jose@^6.2.19, Env, corsHeaders(), fetch(), isAllowedOrigin(), withCors() (+14 more)

### Community 3 - "manifest.json"
Cohesion: 0.09
Nodes (39): deleteTask(), DocFact, DocFactRow, getDocsForTasks(), getTask(), insertDocumentFact(), insertReplanFeedback(), insertRoutine() (+31 more)

### Community 4 - "analysis_options.yaml"
Cohesion: 0.12
Nodes (17): @cloudflare/vitest-plugin, @cloudflare/workers-types, wrangler, zod, dependencies, zod@^4.6.7, devDependencies, @cloudflare/vitest-plugin@^1.0.0 (+9 more)

### Community 5 - "login_screen.dart"
Cohesion: 0.05
Nodes (37): ApiClient, _bluePath, build, _buildBrandHeader, _buildSignInCard, createState, _errorMessage, _GoogleGPainter (+29 more)

### Community 6 - "dependencies"
Cohesion: 0.10
Nodes (20): dependencies, cupertino_icons, flutter, google_sign_in, http, material_ui, shared_preferences, description (+12 more)

### Community 7 - "task_editor.dart"
Cohesion: 0.05
Nodes (35): _acceptance, build, _buildAcceptanceField, _buildDeadlineField, _buildEffortFields, _buildHoursField, _buildMinutesField, _buildTitleField (+27 more)

### Community 8 - "tasks_screen_test.dart"
Cohesion: 0.05
Nodes (24): TaskPatch, main, pumpLogin, acceptanceCriteria, api, create, deadline, estHoursPerWeek (+16 more)

### Community 9 - "manifest.json"
Cohesion: 0.18
Nodes (10): background_color, description, display, icons, name, orientation, prefer_related_applications, short_name (+2 more)

### Community 10 - "task_repository.dart"
Cohesion: 0.06
Nodes (31): acceptanceCriteria, api, create, createdAt, deadline, description, estHoursPerWeek, estMinutesPerDay (+23 more)

### Community 11 - "analysis_options.yaml"
Cohesion: 0.33
Nodes (5): analyzer, exclude, include, linter, rules

### Community 12 - "tasks_screen.dart"
Cohesion: 0.05
Nodes (32): _ErrorBanner, _GoogleGLogo, _FormErrorBanner, actionLabel, build, _buildBody, _buildList, _buildSection (+24 more)

## Knowledge Gaps
- **197 isolated node(s):** `IdTokenFlow`, `statusCode`, `message`, `_googleSignInInitialized`, `signIn` (+192 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 293 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `ApiClient` connect `login_screen.dart` to `main.dart`, `task_repository.dart`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **What connects `IdTokenFlow`, `statusCode`, `message` to the rest of the system?**
  _197 weakly-connected nodes found - possible missing edges._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.05263157894736842 - nodes in this community are weakly interconnected._
- **Why does `TaskRepository` connect `task_repository.dart` to `tasks_screen.dart`, `task_editor.dart`?**
  _High betweenness centrality (0.019) - this node is a cross-community bridge._
- **Should `main.dart` be split into smaller, more focused modules?**
  _Cohesion score 0.06201550387596899 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `pubspec.yaml` to `manifest.json`, `analysis_options.yaml`?**
  _High betweenness centrality (0.010) - this node is a cross-community bridge._
- **Should `pubspec.yaml` be split into smaller, more focused modules?**
  _Cohesion score 0.09024390243902439 - nodes in this community are weakly interconnected._