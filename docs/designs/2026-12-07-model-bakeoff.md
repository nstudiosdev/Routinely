# Model bake-off — 2026-12-07 (spec §5)

Real-network run of the production generation prompt against the six text
candidates + one vision query, using the standalone harness
`worker/scripts/bakeoff.mjs` (sanctioned chokepoint exception — dev-only,
never deployed, no new dependencies).

## Method

- **Prompt**: faithful copy of the `SYSTEM_PROMPT` + `<context>` user message
  built by `worker/src/ai/prompts.ts` (`buildGenerationMessages`), with the
  fixture context carrying **3 tasks, 1 document summary, TWO fixed events**
  (Mon/Wed/Fri class 09:00–10:30 ± 15-min buffers → 08:45–10:45; Tue/Thu swim
  18:30–19:30 ± 15-min buffers → 18:15–19:45), settings, available-hours window
  07:00–23:00, and `clarifyingAnswers` (so the "one round only" rule applies).
- **Request shape**: exactly what `callModel()` sends — `{model, messages}`
  only (no temperature, **no `max_tokens`** — no production caller sets it).
  Sequential calls, 1.6 s apart (≈8 RPM worst case; gateway limit 40 RPM).
- **Runs**: each candidate × 2, `https://integrate.api.nvidia.com/v1/chat/completions`.
- **Validation** (duplicated in the script): reply JSON parses (markdown fences
  tolerated, as `parseModelOutput` does) → shape is `{"blocks": [...]}` →
  every block `day` integer 0–6 → `start`/`end` `HH:MM` inside 07:00–23:00
  with `end > start` → no block overlaps either fixture fixed event including
  its commute buffers.
- **Scoring rule**: highest pass rate wins; tie → lower median latency; if no
  candidate passes all runs, the incumbent stays unless beaten.

## Results (real run output)

| candidate | runs passed | latency (ms, per run) | finish reason | notes |
|---|---|---|---|---|
| `nvidia/nemotron-3-ultra-550b-a55b` (incumbent) | **2/2** | 67582 / 79214 | stop / stop | run1: 14 blocks; run2: 12 blocks |
| `nvidia/nemotron-3.5-lightning-30b-a3b` | **2/2** | 77102 / 86701 | stop / stop | run1: 14 blocks; run2: 12 blocks |
| `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning` | 1/2 | 83424 / 42574 | stop / stop | run1 FAIL — `block[0]` overlaps fixed event "Morning class" day 1, `block[6]` day 3; run2: 12 blocks |
| `google/gemma-3-12b-it` | 0/2 | 168 / 144 | — / — | FAIL — HTTP 404 on both runs (incl. one retry each) |
| `mistralai/mistral-large-4-1t-a52b` | 0/2 | 300003 / 300012 | — / — | FAIL — transport timeout (300 s cap, one retry each) |
| `z-ai/glm-5.3-flash` | 0/2 | 300017 / 300012 | — / — | FAIL — transport timeout (300 s cap, one retry each) |

### Vision check

| model | result | latency (ms) | finish reason | detail |
|---|---|---|---|---|
| `nvidia/nemotron-3.5-super-vl-120b-a12b` | **PASS** | 1951 | stop | "The image displays a solid field of bright red color." |

Test image: deterministic 64×64 solid-red PNG generated in-script (pure
`node:zlib`, no dependencies); prompt "describe this image in one sentence";
pass = non-empty description mentioning red/square/colour (case-insensitive).

## Follow-up diagnostics on the three 0-run candidates

To distinguish "prompt too hard" from "endpoint unusable", each failing
candidate got one trivial-probe call (`{"ok": true}`):

- `google/gemma-3-12b-it` → **HTTP 404 in 343 ms** even on the trivial prompt,
  although the id *is* listed by `/v1/models` (200, 32 models). The chat route
  is consistently unavailable for this account → unusable as a default.
- `mistralai/mistral-large-4-1t-a52b` → **answers the trivial prompt in
  12.8 s** (`finish=stop`) but never completed the real fixture prompt within
  300 s (twice) → fails on the actual workload (context size / throughput).
- `z-ai/glm-5.3-flash` → **timeout (60 s) even on the trivial prompt** →
  endpoint hanging for this account.

These are genuine availability findings, not harness artifacts: the same
fixture and request shape succeeded for the other three candidates.

## Scoring notes

- Pass rates: ultra **2/2**, lightning 2/2, nano 1/2, gemma/mistral/glm 0/2.
- Tie-break (lower median latency): ultra median **73 398 ms** vs lightning
  median **81 902 ms** → **ultra wins**.
- The "incumbent stays unless beaten" fallback does not even need to apply:
  the incumbent won outright on both pass rate and latency.

## Winner

**`nvidia/nemotron-3-ultra-550b-a55b`** — highest pass rate (2/2), fastest of
the tied perfect scorers, zero structural violations across both runs, and it
already matches the shipped `DEFAULT_MODEL` in `worker/src/ai/gateway.ts`, so
**no constant change was required** (the winner is the incumbent).

Runner-up: `nvidia/nemotron-3.5-lightning-30b-a3b` (2/2 but ~11% slower median).

## Methodology correction (first, discarded run)

The first execution pinned `max_tokens: 4096`, which forced
`finish_reason=length` and truncated otherwise-valid replies (e.g. incumbent
run 2, lightning both runs, nano both runs). Production `callModel()` never
sends `max_tokens`, so the harness was corrected to send `{model, messages}`
only and **fully rerun**; only the rerun's table above is authoritative. The
first run was also aborted early on the first transport timeout — the
corrected harness records such failures as ordinary failed runs instead.

## Vision slot

`nvidia/nemotron-3.5-super-vl-120b-a12b` **passes** (1.95 s) → the vision
slot in `worker/src/ai/models.ts` is gated as confirmed.

## Addendum — live registry probe (2026-12-07, Task 6.5)

A follow-up live probe (evidence: session ledger entry "2026-12-07 nemotron
probe"; see also plan Task 6.5) re-checked account-level availability before
the registry was amended to **nemotron-only** (user ruling):

| check | result |
|---|---|
| `GET /v1/models` | 9 nemotron models listed |
| all general-purpose **nemotron** chat models, test-called each | **respond** on this account |
| `nvidia/nemotron-3.5-bolt-e4b` | **active** — was missing from the registry → **added** |
| `google/gemma-3-12b-it` | **404 ×2** (chat route dead for this account) |
| `mistralai/mistral-large-4-1t-a52b` | **300 s timeout ×2** (trivial prompt) |
| `z-ai/glm-5.3-flash` | **300 s timeout ×2** (trivial prompt) |

Notes:

- The three dead entries are exactly the non-nemotron candidates — consistent
  with the bake-off table above (0/2 each).
- **Non-chat endpoints 404 by design:** `embed` / `content-safety` (and other
  non-chat routes) return 404 for models that only serve chat — this is
  expected API behavior, not an availability finding, and is not evidence for
  or against a candidate.
- Registry outcome: five entries (ultra stays the **default** — bake-off
  winner; lightning, nano, bolt text; super-vl vision). Spec §5 records the
  same amendment.
