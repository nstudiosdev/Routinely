# Graph Report - phase-a  (2026-12-03)

## Corpus Check
- 10 files · ~9,019 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 4, .example 1, .lock 1)

## Summary
- 76 nodes · 78 edges · 8 communities (7 shown, 1 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `8b8f12d9`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- package.json
- main.dart
- pubspec.yaml
- manifest.json
- analysis_options.yaml
- @cloudflare/workers-types
- dependencies
- widget_test.dart

## God Nodes (most connected - your core abstractions)
1. `dependencies` - 4 edges
2. `vitest` - 4 edges
3. `MyHomePage` - 3 edges
4. `_MyHomePageState` - 3 edges
5. `dev_dependencies` - 3 edges
6. `scripts` - 3 edges
7. `@cloudflare/vitest-plugin` - 3 edges
8. `@cloudflare/workers-types` - 3 edges
9. `analyzer` - 2 edges
10. `linter` - 2 edges

## Surprising Connections (you probably didn't know these)
- None detected - all connections are within the same source files.

## Import Cycles
- None detected.

## Communities (8 total, 1 thin omitted)

### Community 0 - "package.json"
Cohesion: 0.15
Nodes (13): @cloudflare/vitest-plugin, vitest, wrangler, devDependencies, @cloudflare/vitest-plugin@^1.0.0, vitest@^4.1.12, wrangler@^4.170.0, name (+5 more)

### Community 1 - "main.dart"
Cohesion: 0.17
Nodes (9): build, _counter, createState, _incrementCounter, main, MyApp, MyHomePage, _MyHomePageState (+1 more)

### Community 2 - "pubspec.yaml"
Cohesion: 0.15
Nodes (12): description, dev_dependencies, flutter_lints, flutter_test, environment, sdk, flutter, sdk (+4 more)

### Community 3 - "manifest.json"
Cohesion: 0.18
Nodes (10): background_color, description, display, icons, name, orientation, prefer_related_applications, short_name (+2 more)

### Community 4 - "analysis_options.yaml"
Cohesion: 0.33
Nodes (5): analyzer, exclude, include, linter, rules

### Community 5 - "@cloudflare/workers-types"
Cohesion: 0.40
Nodes (3): @cloudflare/workers-types, @cloudflare/workers-types@^5.20261201.1, Env

### Community 6 - "dependencies"
Cohesion: 0.40
Nodes (5): dependencies, cupertino_icons, flutter, material_ui, sdk

## Knowledge Gaps
- **7 isolated node(s):** `title`, `_counter`, `main`, `build`, `createState` (+2 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 43 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@cloudflare/workers-types` connect `@cloudflare/workers-types` to `package.json`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **What connects `title`, `_counter`, `main` to the rest of the system?**
  _7 weakly-connected nodes found - possible missing edges._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.14705882352941177 - nodes in this community are weakly interconnected._
- **Why does `dependencies` connect `dependencies` to `pubspec.yaml`?**
  _High betweenness centrality (0.021) - this node is a cross-community bridge._