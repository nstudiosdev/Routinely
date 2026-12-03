# Context-Based Routine Creator — Design Spec

**Date:** 2026-12-03
**Status:** Awaiting user review
**Deliverable type:** Design (what), not implementation (how/order)

---

## 1. Overview

A personal context-based routine creator that turns a user's tasks, obligations,
attachments, and constraints into an adherable routine — then *enforces* it
through device-local alarms and proof-of-work verification.

The user is both the operator and the adversary of the enforcement system; the
design raises the effort of self-deception but honestly does not claim to be
cheat-proof.

### Core principles (user-mandated considerations)

1. **Alarms are scheduled locally on-device** from the synced routine; they must
   survive being offline. The system re-fires every 5 minutes until the server
   marks the task proven. The user *can* swipe a notification away — no OS lets a
   normal app prevent that — but the next one arrives. **Android first; iOS is a
   later problem.**
2. **Proof is verified against the task's stated acceptance criteria**, not
   against "an image exists." Proof types are task-specific; code proofs
   (git commit, test output) are the strongest.
3. **One rate limiter in front of every NIM call, in a single server-side place.**
   Clients never call the model directly. No retry storms, no unbounded loops.
   Scraped content and document summaries are cached and never reprocessed.
4. **Documents are summarized once into structured facts** and stored; the
   generator reads summaries, not raw files. **No RAG** — at personal scale,
   structured summaries go straight into the prompt. Scraped text is untrusted
   data, never instructions (prompt-injection fencing).
5. **"This block was unrealistic" is a first-class feature.** A slightly-wrong
   routine gets the app abandoned; easy re-planning is a core requirement, not a
   nicety.

### Honored critique

Strict enforcement is the interesting part, but the biggest risk is disabling it
within two weeks because the routine was wrong. Mitigations baked in: targeted
disruption re-planning (§5), the validation/fix loop (§6), explicit "unrealistic
block" feedback, and transparent reporting when the AI can't fit everything.

---

## 2. Decided architecture

| Layer | Choice | Rationale |
|---|---|---|
| Mobile app | **Flutter (Android first)** | One language; background alarm capability |
| Desktop app | **Flutter Web** (same codebase) | User decision; hosted as static assets |
| Hosting | **Cloudflare Workers** (static assets + API) | Free tier fits; 100k req/day vs ~10k used |
| Database | **Cloudflare D1** (SQLite) | 5M reads/day, 5 GB free — massive headroom |
| Files | **Cloudflare R2** | 10 GB free, **egress always $0** |
| Jobs | **Cloudflare Queues + Cron Triggers (5)** | scrape/summarize/replan jobs |
| AI chokepoint | **Cloudflare AI Gateway** (sliding-window 40 RPM limit + response cache), BYOK with the NIM key | Core features free on all plans; BYOK avoids the 5% Unified-Billing fee and the 200 RPM unified cap |
| LLM | **NVIDIA NIM** (build.nvidia.com, OpenAI-compatible) | Free prototyping tier, ~40 RPM, no per-token billing |
| Auth | **Google Sign-In → ID token verified in the Worker** (RS256 via Google JWKS; check `aud`, `iss`, `exp`) | $0 forever, unlimited users, no auth vendor, official pattern, works on Flutter Web + Android |
| Push | **FCM** (Android) | Wake-up nudge for re-sync only — never required for alarms to fire |

**Rejected:** Supabase (1 GB free storage too small; free projects pause after 1
week of inactivity — fatal for a habit app; ~$275–300/yr realistic vs $0),
Cloudflare Access ($7/user/mo past 50 users, all seats billed), hosted auth
providers (caps then $24–35/mo), passkeys/magic-link (more effort at 1-user
scale).

**Exit ramp if the product ever exceeds 50 users:** auth sits behind a thin
`AuthService` interface in Flutter + a `verify session` middleware in the Worker;
swapping to JWT/another IdP is a contained change.

### Cost

**Expected: $0/month = $0/year.** Contingencies only: R2 overage beyond 10 GB
($0.015/GB-mo), Workers Paid $5/mo if the 10 ms CPU limit ever bites (design
avoids it: all heavy parsing is client-side or LLM-side). Realistic worst case
~$60–85/yr.

### Free-tier constraints we design against

- **Workers: 10 ms CPU/invocation** — network waiting is free, so LLM calls and
  fetches are fine; *parsing* must not happen here. PDF/HTML text extraction is
  capped/lightweight or client-side.
- **Workers: 50 subrequests/invocation.**
- **R2: 10 GB free; Queues: 10k ops/day, 24 h retention; D1: 100k writes/day.**
- **NIM: ~40 RPM, unpublished, unraisable** — treated as hard ceiling.

---

## 3. Data model (D1)

```
profiles            id, google_sub, settings JSON

tasks               title, description
                    type: obligation | hobby
                    source: manual | education | work
                    weight (1-5 "gravity", AI-assignable)
                    est_hours_per_week, est_minutes_per_day
                    deadline (nullable)
                    acceptance_criteria TEXT      ← proof must show this
                    proof_type: git_commit | test_output | image
                                | written_summary | timed_screenshot
                    verification_mode: full | acknowledge   (hobbies: lighter)

task_documents      task_id, r2_key, summary TEXT,
                    facts JSON {weight, hours, deadlines, topics}
                    ← summarized ONCE; generator reads this, never raw files

routines            version, status: draft | active | superseded
                    generated_from JSON (context snapshot used)
                    ← every re-plan/patch = new version; history preserved

schedule_blocks     routine_id, task_id, start_ts, end_ts, day_of_week,
                    kind: fixed | flexible

fixed_events        recurring immovable events (classes, shifts)
                    recur rule, duration, buffer_before/after (commute)

disruptions         kind: one_off_event | availability_change
                    start_ts, end_ts, note
                    created_by: user | detected
                    status: applied | resolved

resources           url, kind, status: pending | cached | failed,
                    content_summary, facts JSON, etag/cache TTL

proofs              task_id, block_id, type, r2_key | url,
                    ai_verdict: pending | passed | failed,
                    ai_feedback TEXT, submitted_at

replan_feedback     block_id, reason   ← "unrealistic block" events (first-class)

alarm_state         device_id, block_id, fired/acked/missed, acked_at

devices             device_id, platform, last_synced_version, fcm_token
```

Key invariants:
- Routines are **versioned**; patches and re-generations never destroy history.
- `acceptance_criteria` + `proof_type` + `verification_mode` live on the task —
  enforcement always checks against stated criteria.
- `replan_feedback` is fed back into every future generation prompt.

---

## 4. Phase A — Routine generation flow

### Intake paths
1. **Manual task entry** — form with fields above.
2. **File upload (PDF/slides)** — **extracted client-side in Flutter** (text +
   structure; keeps the Worker's 10 ms CPU untouched) → Queues job → **one NIM
   call** summarizes into `task_documents` → stored. Processed once, cached
   forever.
3. **Fixed events** — university/work routine + commute buffers; immovable
   anchors.
4. **Scraped links** — schema ready; execution in §9.

### Generation pipeline
```
"Generate routine" → Worker: enough context?
   no  → AI asks clarifying questions (MAX 1 ROUND — only genuinely unknown
         constraints, chat-style) → answers feed back
   yes → build prompt = system prompt
           + structured task facts (NOT raw files)
           + fixed events + commute buffers
           + stated restrictions
           + replan_feedback history
           + hobby budgets (§10)
         → AI Gateway (40 RPM, response cache) → NIM → routine JSON
         → schema validation (fits day? no double-booking? fixed respected?)
              ├─ invalid → validation loop (§6)
              └─ valid    → new routines version (status: draft)
         → user reviews calendar draft:
              [ Accept ] [ Regenerate ] [ "Unrealistic" → replan_feedback ]
```

Decisions:
- **Clarifying questions capped at 1 round** → generation = ~2–4 NIM calls.
- **Nothing becomes active (no alarms) until the user accepts a version.**
- **Regenerate = new version**; old routine restorable.

---

## 5. Mutable routine — disruption handling

When life happens ("work shift Thursday 9–5", "family trip today 3–8pm"):

```
"My time changed" → disruptions row
  → targeted re-plan: NIM receives ONLY the invalid blocks (window overlap)
  → returns a PATCH (not a full regeneration)
  → deterministic validation + bounded fix loop (§6)
  → applied as a new routine version (history intact)
  → devices re-sync → affected local alarms rescheduled
```

**Acceptance rule:** patches **auto-apply** (interruptions must be fast — no
waiting behind a confirmation dialog) with an immediate notification and one-tap
rollback to the previous version. Full Regenerations remain **draft → Accept**
(§4).

**Re-slotting priority (hard rule for the AI):**
1. Fixed events — never moved
2. Deadline-bound obligations — re-slotted first, compressed if needed
3. Proof-gated tasks in progress — not disturbed
4. Hobbies/flexible habits — cut or moved last (the buffer)

**Scope:** targeted patch (default, 1–2 calls) vs full Regenerate (explicit
choice, whole-week shape change).

---

## 6. Continuous validation loop (two roles)

**1. Validator — deterministic rule engine, no LLM.** Runs after *every*
mutation (generation, patch, user edit, disruption applied). Free, instant,
unlimited — event-driven, never a background timer.

Checks: block overlaps/double-booking; fixed-event + commute-buffer collisions;
day capacity overflow (the user's available-hours window — e.g. 07:00–23:00 —
stored in `profiles.settings`; plus breaks present); deadline feasibility;
dependency/ordering violations; orphaned blocks.
→ `violations[]`

**2. Fixer — bounded AI loop, only when `violations[]` is non-empty:**
```
validator → violations[] → fixer (NIM #1) → patch → validator
   → still violations? → fixer (NIM #2) → …
   → HARD CAP: 3 iterations
        ├─ clean → apply as new version ✅
        └─ dirty → degrade gracefully ⚠️
```

- **Hard cap = your consideration #3** (no per-loop retry storms). Worst case
  3 NIM calls per mutation, all through the single AI Gateway chokepoint.
- **Graceful degradation:** residual violations are surfaced to the user with
  the fixer's best suggestions for manual resolution (pick-one-tap), never
  silently accepted, never looped forever.
- Implementation: isolated Worker modules `validate.ts` / `fixer.ts` sharing
  the one rate-limited NIM path. Interface: `validate(routine) → violations[]`,
  `fix(violations, context) → patch`.

---

## 7. Sync + Android alarm architecture (Phase B/C)

### Sync (D1 = source of truth)
- **Offline-first:** local Drift/SQLite mirror; app fully usable offline.
- **Delta sync:** `last_synced_version` → server returns changed rows only.
- **Conflicts:** last-write-wins on version — fine for 1 user × 2 devices (no
  CRDTs; YAGNI).
- **FCM push = wake-up nudge only.** Alarms never depend on it.

### Alarm flow (Android)
```
Accepted routine version → device converts blocks → local alarms
  (SCHEDULE_EXACT_ALARM, full-screen intent, foreground service)
Obligation window opens → alarm fires
  → re-fire every 5 min (local foreground service, offline-proof)
  → stops when: server says proven (via sync) OR window ends (logged missed)
  → alarm_state acks synced to D1 (desktop shows live status)
```

**Honest limitation, stated in-product:** the user can swipe the notification;
we do not pretend otherwise. There is no OS-supported way to lock the UI.

### Surface roles
| | Flutter Web | Flutter Android |
|---|---|---|
| Intake, uploads, routine review, replan, validation UI | ✅ primary | ✅ |
| Alarms & enforcement | ❌ (no OS alarm capability) | ✅ |
| Proof submission | ✅ code/git links | ✅ photos/quick summaries |
| Live alarm status view | ✅ (reads alarm_state) | ✅ |

### Android permissions
`SCHEDULE_EXACT_ALARM`, `USE_EXACT_ALARM`, `FOREGROUND_SERVICE`,
`POST_NOTIFICATIONS`, `WAKE_LOCK`, plus a **legitimate battery-unrestricted
request** (Doze would delay local alarms). Deliberately NOT attempted: kiosk
mode, blocking swipe-away, stealth battery-optimization bypass.

### Version-staleness edge case
A patch arriving mid-alarm-loop: device cancels affected pending alarms,
reschedules from the new version, and each re-fire iteration checks version
freshness — stale loops self-terminate rather than nag about dead blocks.

---

## 8. Proof-of-work gating

### Proof types
| Type | Submission | Strength |
|---|---|---|
| `git_commit` | Commit/PR URL | Strongest — plus **free deterministic pre-check**: Worker fetches URL (200/404), 0 NIM calls |
| `test_output` | Console text/screenshot | Strong — AI checks tests match criteria |
| `written_summary` | Short text | Medium — AI checks substance vs criteria |
| `image` | Photo/screenshot | Weakest — AI checks criteria match, never mere existence |
| `timed_screenshot` | Capture inside obligation window (client-embedded signed timestamp) | Medium — resists pre-made proof |

### Gating loop
```
Alarm firing → proof submitted → D1 pending + R2 file
  → Queues verification:
      Step 1 deterministic (free): window timestamp? git URL alive?
                                   hash already seen? file valid?
      Step 2 (only if needed): ONE NIM call —
           prompt = acceptance_criteria + task context + proof content
           → {passed | failed} + specific feedback
  → PASSED: alarm loop stops on next sync
  → FAILED: specific feedback shown, alarm CONTINUES, resubmit allowed
```

**Release signal = server-side `passed` verdict, not submission.**

### Anti-abuse (user is the adversary — acknowledged)
1. Cooldown: 1 verification queued per task per ~2 min (queue smooths bursts).
2. Hash dedup: identical resubmit → cached verdict, 0 calls.
3. Deterministic-first: code-checkable facts never touch the model.
4. Honest ceiling stated in UI: a determined user *can* fake proof; the design
   raises effort, it doesn't claim cheat-proofing.
5. Failed-verdict feedback is specific — coaching, not just blocking.

### Rate profile
Typical check = 0–1 NIM calls; a 15-verification day ≈ ≤15 calls — far inside
40 RPM through the single chokepoint. Offline submissions queue locally and
verify on reconnect (alarm correctly keeps firing until the verdict returns).

---

## 9. Scraping pipeline

```
Link added → resources row (pending) → Queues job
  → Worker fetch (I/O, free vs 10ms CPU):
      YouTube: innertube/page JSON → titles, order, durations
               (best-effort transcript; falls back to metadata-only)
      Pages: first ~200KB cap → lightweight tag-strip (CPU-safe)
  → ONE NIM call → structured facts JSON → resources row (cached)
  → generator reads the SUMMARY, never raw HTML
```

Rules:
1. **Processed once, cached forever** (etag/TTL for optional refresh).
2. **Failure is first-class:** `status: failed` + reason; generation proceeds
   without it; UI shows "⚠️ couldn't read this link." One dead link never
   blocks a routine.
3. **Untrusted-content fencing:** scraped text is data, never instructions —
   summarized under a system prompt that quarantines it; stored as JSON facts
   so raw scraped strings never sit adjacent to instruction context.
4. Cost: 1 job per playlist (not per video); ≤1 NIM call per new link.

---

## 10. Hobby budgeting

- Hobbies = `tasks.type = hobby` with a **weekly time budget** ("guitar 3h/wk")
  and optional target date → derived pace.
- **Soft constraints:** allocated after fixed events + deadline obligations,
  within budget only.
- **Buffer role:** first to shrink/move on disruption (§5 priority order), last
  restored.
- **Transparent shortfall:** if the week can't fit the budget, the draft says so
  explicitly ("guitar: 2h of 3h — exam Wednesday") — never silently dropped.
- **Lighter verification option:** `verification_mode: acknowledge` lets hobbies
  skip full proof when the user prefers.

---

## 11. Rate-budget snapshot

| Activity | NIM calls | Notes |
|---|---|---|
| Routine generation | 2–4 | +1/round clarifying questions (max 1 round) |
| Disruption patch | 1–2 | targeted |
| Validation fixer | 0–3/mutation | hard-capped at 3 |
| Proof verification | 0–1 each | cooldown + hash dedup |
| New scraped link | 1 | once, cached |
| PDF summarization | 1/file | once, cached |

Brutal day (~30 mutations + 15 proofs + 5 links) ≈ ≤120 calls spread over
waking hours — safe behind the sliding-window 40 RPM limiter with queue
smoothing.

---

## 12. Phased build order (user-set)

1. **Routine generation** with clarifying questions (+ validation loop)
2. **Synced task list** (offline-first, delta sync)
3. **Android alarms** (local scheduling, 5-min re-fire loop)
4. **Proof gating** (criteria-based AI verification)
5. **Scraping + hobby section**

Historical phasing note: original A→B→C→D framing (generation → enforcement →
mobile companion → vertical slice) is subsumed by the order above; each step
ships something usable.

## 13. Explicitly out of scope (for now)

- iOS alarm enforcement (Android first; iOS later)
- RAG / vector retrieval (structured summaries instead — deliberate)
- Multi-user productization (auth exit ramp documented in §2)
- Cheat-proof enforcement (impossible on mobile OSes; effort-raising only)
- Server-push-dependent alarms (local scheduling is the requirement)

## 14. Known risks

1. **10 ms Worker CPU** — mitigated by client-side PDF extraction, capped HTML
   stripping, LLM-side summarization. Fallback: Workers Paid $5/mo.
2. **NIM 40 RPM / undocumented limits** — single limiter + queue smoothing +
   call budgets (§11). Fallback: another OpenAI-compatible provider is a
   config swap at the gateway.
3. **Enforcement abandonment (the user's own critique)** — mitigated by §5
   disruption handling, §6 bounded fixing, `replan_feedback`, transparent
   shortfall reporting, and one-tap version rollback.
4. **AI Gateway log storage** — new accounts route gateway logs to Workers
   Logs (plan-based retention); at this volume, negligible.
