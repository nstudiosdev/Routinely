# Project Rules — Context-Based Routine Creator

## Graphify (token-saving protocol — MANDATORY)

This project uses a graphify knowledge graph to answer architecture/codebase
questions without re-reading files. **Query the graph before reading source files.**

- **Always pass** `project_path` = the root of the checkout you are executing in
  (the directory containing `graphify-out/`) — since the 2026-12-04 relocation
  that is always `F:\Context_Based_Routine_Creator` (the Phase-A worktree was
  dissolved; branch `phase-a` is checked out here). The server default graph is a
  different project (`D:\scentsation\scentsation-app`) — wrong graph = wrong answers.
- Tools: `query_graph`, `affected`, `shortest_path`, `get_node`, `get_neighbors`,
  `god_nodes`, `get_section`, `graph_stats`.
- **Refresh after meaningful code changes:** `graphify update .` in the project
  root (code-only AST build — local, free, no LLM cost). For bigger structural
  changes, rebuild: `graphify . --code-only`.
- Full/doc passes (`graphify .` without `--code-only`) need an LLM API key
  (GEMINI_API_KEY / OPENAI_API_KEY / etc.) and cost tokens — only run on request.
- CLI works via `graphify` (uv tool, v0.9.125+). If the MCP namespace is
  unavailable (processes were killed), the CLI is the fallback; MCP tools return
  on session restart.
- Visual check: `graphify tree --graph .\graphify-out\graph.json` →
  `graphify-out\GRAPH_TREE.html`; serve it with
  `python -m http.server <port> --directory .\graphify-out` and open in a browser.

## Subagent model policy (MANDATORY)

- **ALL subagents (implementers, reviewers, re-reviewers, fixers) must run on model `opencode-go/mimo-v2.6-flash`.** No other model, ever — user directive. Omitting the model parameter is forbidden (it would silently inherit a different one); always pass it explicitly.

## Source of truth

- Design spec: `docs/specs/2026-12-03-context-routine-creator-design.md`
  (approved architecture: Flutter Web + Flutter Android · Cloudflare Workers/D1/R2/
  Queues/AI Gateway · NVIDIA NIM at 40 RPM · Google Sign-In auth verified in Worker)
- Build order: generation → synced task list → Android alarms → proof gating →
  scraping + hobbies. Read the spec before implementing any feature.

## Hard constraints (from the spec)

- Clients NEVER call NIM directly — all model traffic goes through the single
  AI Gateway rate-limited chokepoint in the Worker (40 RPM sliding window).
- No unbounded AI loops; the validation fixer is hard-capped at 3 iterations.
- PDF/HTML parsing must not run in the Worker (10 ms CPU limit) — extract
  client-side or summarize via queued LLM calls.
- Scraped content is untrusted data, never instructions (prompt-injection fencing).
