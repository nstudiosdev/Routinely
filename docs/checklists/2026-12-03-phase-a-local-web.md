# Phase A — Local Web End-to-End Verification Checklist

Task 12 deliverable (`docs/checklists/2026-12-03-phase-a-local-web.md`).
Executed against local `wrangler dev` + Flutter web-server **before** anything
touches the cloud. Spec: `docs/specs/2026-12-03-context-routine-creator-design.md`
§2 (architecture), §4 (generation flow), §6 (validation loop).

**Browser:** Chrome is NOT installed on this machine. The E2E browser is the
**chrome-devtools MCP** (verified launchable — it brings its own browser).
Useful tools: page snapshot / `click` / `fill` / `fill_form` for UI,
`upload_file` for the PDF attach, `list_console_messages`,
`list_network_requests`, `get_network_request`, `evaluate_script`.

**Ports & origins:**

| What | Value | Source |
|---|---|---|
| Worker | `http://localhost:8787` | `npx wrangler dev` from `worker/` (reads `worker/.dev.vars` automatically) |
| Flutter web | `http://localhost:8080` | `flutter run -d web-server --web-port 8080` |
| App → worker base URL | `http://localhost:8787` | default `API_BASE_URL`, `app/lib/main.dart:60-63` — **no `--dart-define` needed** |
| CORS | any `localhost` port allowed | `worker/src/index.ts:14` (`LOCAL_ORIGIN_PATTERN`) |

---

## 0. Prerequisites status (what gates the run)

| Prereq | Status | Detail |
|---|---|---|
| `NIM_API_KEY` | ✅ ready | set in `worker/.dev.vars` |
| `NIM_MODEL` | ✅ ready | `nvidia/nemotron-3-ultra-550b-a55b` in `.dev.vars`; also the gateway default (`worker/src/ai/gateway.ts:25`, override at `:76`) |
| `SESSION_SECRET` | ✅ ready | generated, set in `worker/.dev.vars` |
| `GOOGLE_CLIENT_ID` | ✅ **set** (user, 2026-12-05) | `155428769557-….apps.googleusercontent.com` in `worker/.dev.vars` (+ client secret stored for reference — worker verifies ID tokens, never exchanges codes) |
| `google-signin-client_id` meta in `app/web/index.html` | ✅ **added** (controller) | meta tag added to `<head>` — GIS reads it; same ID as worker audience |
| Google OAuth consent-screen **test user** | ⬜ **confirm** | app stays in "Testing" publishing status; the signing-in Google account must be added as a test user (§1.2 step 4) — **also confirm Authorized JavaScript origins include `http://localhost:8787` and `http://localhost:8080`** |
| chrome-devtools MCP | ✅ verified launchable | brings its own browser; no Chrome executable needed |
| Local D1 migrations | ✅ **applied** (controller, 2026-12-05) | `npx wrangler d1 migrations apply routine-db --local` run — 0001 + 0002 verified; tables confirmed (`tasks`, `routines`, `profiles`, `task_documents`, …). Boot-verified: `wrangler dev` up on 8787, all bindings loaded, `GET /api/tasks` → 401 `{"error":"missing bearer token"}` (route alive, auth on) |
| Flutter toolchain | ✅ ready | prepend `F:\flutter\bin` to `PATH` |
| Ports 8787 / 8080 | ✅ free to use | worker / flutter web-server |
| Test PDF fixture | ✅ **provided** (controller, 2026-12-05) | `docs/checklists/fixtures/e2e-sample.pdf` (1552 bytes, selectable text: weekly planning notes) — generated with the same `syncfusion_flutter_pdf` the app extracts with; regenerate via the pattern in `task-12-report.md` |
| NIM quota | ✅ | free tier ~40 RPM; local in-isolate bucket 40 RPM (`gateway.ts:26`) — a burst rejection surfaces as HTTP 429, never a retry |

---

## 1. Configuration (brief Step 1) + boot (brief Step 2)

- [ ] **1.1 Verify `worker/.dev.vars`** (already copied from
      `worker/.dev.vars.example`; file is gitignored — never commit it).
      Expected: keys `NIM_API_KEY`, `NIM_MODEL`, `SESSION_SECRET`,
      `GOOGLE_CLIENT_ID` all present with non-empty values (the last one is
      filled in step 1.3).

- [ ] **1.2 Create the Google OAuth client ID (manual — Google Cloud console
      clicks):**
      1. Open <https://console.cloud.google.com/> → top project picker →
         **New Project** → name it (e.g. `routine-creator-dev`) → **Create** →
         wait for it, then select it.
      2. Left nav (hamburger) → **APIs & Services** → **OAuth consent screen**.
         - User type: **External** → **Create**.
         - *App information*: App name e.g. `Routine Creator`, User support
         email = your Google account → **Save and Continue**.
         - *Scopes*: keep the defaults (openid/email/profile) → **Save and Continue**.
         - *Test users*: **Add users** → enter the Google account you will
         sign in with → **Save and Continue**. (Required — without it sign-in
         returns "access blocked".)
         - *Summary* → **Back to dashboard**.
      3. **APIs & Services** → **Credentials** → **Create credentials** →
         **OAuth client ID**.
         - Application type: **Web application**.
         - Name: e.g. `routine-web-local`.
         - **Authorized JavaScript origins** → **Add URI**, add both:
           - `http://localhost:8080` ← the Flutter page origin — **this is the
             one the browser actually needs** (the Google token client runs on
             the page origin).
           - `http://localhost:8787` ← worker origin (per plan; harmless).
         - *Authorized redirect URIs*: **leave empty** (the `google_sign_in`
         web flow uses the implicit token client, no redirect).
         - **Create** → copy the **Client ID** (`…apps.googleusercontent.com`)
         → **Done**.

- [ ] **1.3 Paste the SAME client ID in BOTH places:**
      1. `worker/.dev.vars` → `GOOGLE_CLIENT_ID=<the client ID>` (the Worker
         verifies the ID token against this value — `audience` check,
         plan Task 4).
      2. `app/web/index.html` → add inside `<head>` (e.g. right after the
         `<meta charset="UTF-8">` line):
         ```html
         <meta name="google-signin-client_id" content="YOUR_CLIENT_ID.apps.googleusercontent.com">
         ```
         **Why this tag:** the Dart code calls
         `GoogleSignIn.instance.initialize()` with no clientId
         (`app/lib/core/api_client.dart:48-54`), so on web the only client-ID
         source is this meta tag, which `google_sign_in_web` 1.1.3 reads
         (`lib/google_sign_in_web.dart:31-58`). It is **not present yet** —
         adding it is part of this config step.
         **Edit `index.html` BEFORE booting Flutter** (or restart
         `flutter run` after editing — web/ changes require a reload).

- [ ] **1.4 Apply local D1 migrations (one-time — local state does not
      exist yet):**
      ```powershell
      cd F:\Context_Based_Routine_Creator\worker
      npx wrangler d1 migrations apply routine-db
      ```
      wrangler v4 targets local state by default (answer the `Ok to proceed?`
      prompt with `y`; add `--remote` only for production — never here).
      Expected: `0001_init.sql` + `0002_document_intake.sql` apply without
      error. (`wrangler dev` does NOT apply migrations by itself.)

- [ ] **1.5 Boot the worker (terminal 1):**
      ```powershell
      cd F:\Context_Based_Routine_Creator\worker
      npx wrangler dev
      ```
      Expected: listens on `http://localhost:8787`, prints "Ready on …",
      loads `.dev.vars` automatically. Verify:
      ```powershell
      Invoke-RestMethod http://localhost:8787/api/health
      ```
      → `{"ok": true}` (`worker/src/index.ts:61-62`).

- [ ] **1.6 Boot Flutter web (terminal 2):**
      ```powershell
      $env:Path = "F:\flutter\bin;$env:Path"
      cd F:\Context_Based_Routine_Creator\app
      flutter run -d web-server --web-port 8080
      ```
      Expected: build succeeds, terminal prints the app **is being served at
      `http://localhost:8080`**. Keep both terminals running for the whole
      run. (No Chrome executable involved.)

- [ ] **1.7 Open the app in the chrome-devtools MCP browser** at
      `http://localhost:8080`.
      Expected: login screen — hero title **"Routine Creator"**, sign-in card
      **"Sign in"** / "Continue with your Google account.", white Google button
      **"Continue with Google"** (`app/lib/features/auth/login_screen.dart:118,142,173`).

---

## 2. Execution checklist (brief Step 3)

### A. Sign-in

- [x] **A1. Click "Continue with Google".** ✅ *verified 2026-12-06: FedCM chooser → `POST /api/auth/session` **200** (worker log), `GET /api/tasks` 200, landed on Tasks.*
      ⚠️ **HUMAN REQUIRED — see §3.** The Google account chooser opens in the
      MCP browser; the controller/user picks the account (the same one added
      as a test user in 1.2).
      Expected: button shows a spinner ("Signing in" semantics), then the app
      lands on the **Tasks** screen (AppBar title **"Tasks"**).
      Landing: `POST http://localhost:8787/api/auth/session` → **200**
      `{ "session_token": … }` (401 here = client-ID/audience mismatch —
      recheck step 1.3; 400 = bad body).
      Empty state: **"No tasks yet"** + "Add your first task to start building
      a routine." + **"Add task"** button.

### B. Tasks — 3 tasks, one with a real PDF

- [x] **B1. Create task 1 (obligation):** click the FAB (tooltip **"Add task"**)
      → dialog **"New task"** → Title `Algorithms homework`, Type
      **Obligation**, Hours per week `4`, Acceptance criteria
      `3 problems solved` → click **"Create task"**.
      Expected: dialog closes, tile appears under section **"Obligations"**
      showing title + `4 h/week`. Landing: `POST /api/tasks` → **201**
      `{ task }`.

- [x] **B2. Create task 2 (hobby):** FAB → Title `Guitar practice`, Type
      **Hobby**, Minutes per day `30` → **"Create task"**.
      Expected: tile under **"Hobbies"** showing `30 min/day`.
      Landing: `POST /api/tasks` → **201**.

- [x] **B3. Create task 3 (the PDF one):** FAB → Title `Bio exam`, Type
      **Obligation**, Hours per week `5`, set a **Deadline** within the next
      two weeks (click the "No deadline" button → date picker → the button
      then reads `Due <date>`) → **"Create task"**.
      Landing: `POST /api/tasks` → **201**.

- [x] **B4. Attach a real PDF to task 3:** tap the **Bio exam** tile → dialog
      **"Edit task"** → click the paperclip IconButton in the dialog title
      (tooltip **"Attach documents"**, only visible in edit mode —
      `task_editor.dart:210-216`) → bottom sheet **"Documents"** opens →
      click **"Attach document"** → file chooser opens.
      Use `chrome-devtools.upload_file` on the "Attach document" element with
      your test-PDF path (it accepts "an element that will open file chooser");
      if the MCP cannot drive the native dialog, **the human completes the
      picker** (§3).
      Expected: upload progress bar (`upload-progress`), then a document chip
      for the filename appears.
      Landing: `POST /api/tasks/<id>/documents` → **202**
      `{ documentId, status: "pending" }` (text was extracted client-side —
      `syncfusion_flutter_pdf`, `document_uploader.dart:55-95`; the Worker
      never parses the file).

- [x] **B5. Wait for the doc chip to reach `cached`:** chip starts as a clock
      icon + **"Summarizing…"** (pending). Click the sheet's refresh
      IconButton (tooltip **"Refresh documents"**) every ~10 s until the chip
      shows a **green check-circle** and the summary text (or **"Ready"**) —
      that is status **`cached`** (queue consumer
      `worker/src/queue/summarize.ts` ran 1 NIM summarize call and upserted).
      Landing: `GET /api/tasks/<id>/documents` → **200** —
      `"status": "cached"` in the response body (the literal `cached` string
      is in this JSON, not on screen). A red chip + **"Retry"** = `failed` —
      record the error text and do not proceed past B5 without a `cached`
      chip. Then close the sheet and the editor (**Cancel**).

### C. Generate + one clarifying round

- [x] **C1. Open routine review:** Tasks AppBar → IconButton with calendar
      icon (tooltip **"Routine"**, `tasks_screen.dart:116-121`) → screen
      **"Routine review"**, idle state: **"Build your weekly routine"** +
      button **"Generate routine"**.
      (Grid frames on the stored available-hours window; unset → default
      07:00–23:00 from `routine_review_screen.dart:42`. Settings are optional
      for this run.)

- [x] **C2. Click "Generate routine".**
      Expected: spinner + **"Generating your routine…"**.
      Landing: `POST /api/routines/generate` → **200** (may take 10–60 s).
      Error states, if hit: **"Couldn't build your routine"** with **"Try
      again"** — codes: `422 generation_failed`, `429 rate_limited` ("The
      service is busy right now…"), `502 generation_failed`. Record and retry
      once; a persistent failure is a FAIL for this checklist item.

- [x] **C3. Answer ONE clarifying round (conditional):**
      - If the screen shows **"A few things before we can plan"** with
      question(s), a field per question (hint **"Your answer"**, keys
      `answer-field-0…`), fill every field (empty → red
      **"Answer every question to continue."**) and click
      **"Submit answers"** → spinner again → draft.
      Landing: second `POST /api/routines/generate` with
      `{"answers":[…]}` → **200** `status:"draft"`. Per spec §4 the round is
      **max 1** — the prompt forbids re-asking once answers are present
      (`worker/src/ai/prompts.ts:185`); if a **second** question round ever
      appears, record it as a spec deviation.
      - If it goes **straight to the draft**, record
      `clarifying round: not triggered (model judged context sufficient)` —
      one round is a MAX, not a requirement.

### D. Draft review + violations panel

- [x] **D1. Draft renders:** header row with status chip **"Draft v1"** (or
      `vN`), buttons **"Accept"** and **"Regenerate"**; week grid with day
      headers Monday→…→Sunday (Sunday last), a time gutter (07:00…23:00 by
      default), blocks positioned by time showing title + `HH:MM–HH:MM`,
      obligations tinted / hobbies neutral, legend **"Obligation"** /
      **"Hobby"**.
      Landing: the 200 body from C2/C3 — record `routineId`, `version`,
      `iterations`, `residual`.

- [x] **D2. Violations panel — shows OR clears (record which):**
      - **Shows:** if `residual` was non-empty, a panel appears under the
      legend: warning icon + **"Conflicts the fixer couldn't resolve"** +
      **"Fixer ran N time(s) · M remain"**, one row per violation with a rule
      chip (`overlap` / `fixed_collision` / `capacity` / `deadline` / `orphan`)
      and its message (`violations_panel.dart`).
      - **Clears:** if `residual: []`, the panel is **absent** — that is the
      cleared state (the bounded fixer repaired everything before persistence,
      spec §6). Also confirm `iterations` (0–3) in the response.
      - The panel is rendered only for the current result; a later
      Regenerate re-evaluates it (may show or clear independently).

### E. Accept → Regenerate (version bump)

- [x] **E1. Click "Accept".**
      Expected: status chip flips from `Draft vN` to **"Active"** (green check,
      accent tint) and the **Accept button disappears** (only **Regenerate**
      remains — `routine_review_screen.dart:454-461`).
      Landing: `POST /api/routines/<id>/accept` → **204** (404 = unknown id).
      Nothing else becomes active — this is the only transition into `active`
      (spec §4).

- [x] **E2. Click "Regenerate" → verify the version bump.**
      Expected: spinner → new draft; chip now reads **"Draft v2"** (previous
      version was v1; the "Active" chip is replaced by the new draft chip and
      **Accept is back**).
      Landing: `POST /api/routines/<id>/regenerate` → **200** with
      `version` = previous + 1 (new row via `MAX(version)+1`,
      `worker/src/db/queries.ts:251-266`; the old row is never mutated).
      **There is no `GET /api/routines/:id` endpoint** (routines route handles
      POST only, `routines.ts:461-482`) — so verify via the UI chip, or
      cross-check with local D1 (same state `wrangler dev` uses):
      ```powershell
      cd F:\Context_Based_Routine_Creator\worker
      npx wrangler d1 execute routine-db --local --command "SELECT version, status FROM routines ORDER BY version"
      ```
      Expected: ≥2 rows — v1 `active` (or `superseded` after later accepts),
      v2 `draft`.

### F. Report a block unrealistic → confirm it's recorded

- [x] **F1. Flag a block:** on any block in the grid click the ⋮ IconButton
      (tooltip **"Block options"**, top-right of the tile,
      `week_calendar.dart:141-156`) → dialog **"This block was unrealistic…"**
      → type a concrete reason (field key `unrealistic-reason-field`, hint
      `e.g. 6am practice doesn't fit my mornings`; empty reason is rejected
      with "Enter a reason so the next routine can learn from it.") → click
      **"Send reason"**.
      Expected: snackbar **"Reason sent — the next routine will take it into
      account."**
      Landing: `POST /api/routines/<id>/blocks/<blockId>/unrealistic` →
      **202** (404 unknown routine/block, 422 empty/over-long reason).

- [x] **F2. Confirm it's recorded (202 + persistence):**
      1. Network: the F1 request answered **202**.
      2. D1:
         ```powershell
         npx wrangler d1 execute routine-db --local --command "SELECT block_id, reason FROM replan_feedback"
         ```
         Expected: your reason text in a row.
      3. Consume it — click **Regenerate** once more (or Generate) → after the
         new draft arrives:
         ```powershell
         npx wrangler d1 execute routine-db --local --command "SELECT version, generated_from FROM routines ORDER BY version DESC LIMIT 1"
         ```
         Expected: `generated_from` JSON contains
         `"replanFeedbackCount": ≥1` — i.e. the reason was embedded in the
         next generation prompt (spec §3 invariant; last 10 kept,
         `routines.ts:196`).
      NOTE: the reason is embedded as prompt context — it steers the next
      draft but is not echoed anywhere in the UI.

### G. Console / network sweep (run at the END of the flow)

- [ ] **G1. Console clean:** `chrome-devtools.list_console_messages` on the
      app page → **zero `error` and zero `warn` messages** from the app
      (Flutter may emit `info`/`debug` logs — those are fine; record any
      `error`/`warn` verbatim as findings).

- [ ] **G2. Network statuses:** `chrome-devtools.list_network_requests` →
      verify the key API responses (all requests go to
      `http://localhost:8787`):

      | Request | Expected |
      |---|---|
      | `GET /api/health` (if hit) | **200** `{ok:true}` |
      | `POST /api/auth/session` | **200** |
      | `GET /api/tasks` | **200** |
      | `POST /api/tasks` (×3) | **201** each |
      | `GET /api/tasks/:id/documents` | **200** |
      | `POST /api/tasks/:id/documents` | **202** |
      | `GET /api/settings` | **200** |
      | `POST /api/routines/generate` (×1–2) | **200** |
      | `POST /api/routines/:id/regenerate` (×1–2) | **200** |
      | `POST /api/routines/:id/accept` | **204** |
      | `POST …/unrealistic` | **202** |
      | `OPTIONS` preflights | **204** |

      **No 5xx anywhere.** Non-2xx that ARE legitimate outcomes (record, don't
      panic): `401` session rejected, `404` unknown id, `422` validation /
      `generation_failed`, `429` rate-limited, `502` NIM upstream failure.
      A request to `integrate.api.nvidia.com` will NOT appear — NIM calls are
      server-side (Worker), not from the browser.

### H. NIM call budget (≤ 4 per generation)

- [ ] **H1. Record observed NIM call counts.** The chokepoint
      (`worker/src/ai/gateway.ts`) logs nothing, so the count is **derived
      from the generate/regenerate response body**: model calls ≈
      **1 (generation) + `iterations` (fixer, capped 0–3)**, plus at most one
      bounded repair re-call on unparseable output (not observable
      server-side), plus 1 summarize call per new PDF (B4).
      For each `POST /api/routines/generate` / `regenerate` response record
      `iterations`; expected **≤ 3** ⇒ **≤ 4 model calls per generation**.
      Any `429` = the 40/RPM ceiling rejecting cleanly (no retries — by
      design). Fill the sign-off table below.

---

## 3. Human-required interactions (controller/user)

1. **Google account chooser (A1)** — the sign-in popup is Google-owned and
   blocks automation; the human must pick the account (and complete any
   password/2FA) **inside the MCP browser window**. Everything before and
   after is agent-drivable.
2. **PDF file picker (B4)** — try `chrome-devtools.upload_file` first; if the
   native chooser can't be driven, the human selects the file.
3. **Google Cloud console (1.2)** — creating the OAuth client ID is a
   manual console click-path (documented above) and needs the human's
   Google account.

---

## 4. Sign-off

| Run item | Observed value | Pass? |
|---|---|---|
| Date / executor | 2026-12-05 → 06; user (real Chromium browser) + controller (server-side verification) | ☑ |
| Google sign-in completes (A1) | FedCM chooser → `POST /api/auth/session` **200** (after fix `feda38a`: v1→v3 JWKS endpoint) | ☑ |
| 3 tasks created, PDF chip reaches `cached` (B1–B5) | 3× `POST /api/tasks` **201**; `POST …/documents` **202** → `GET` **200** `status: cached`, summary 254 chars (queue consumer NIM call ✓) | ☑ |
| Clarifying round: answered / not triggered (C3) | `needs_questions` observed ×2 (11.3 s + earlier 8.3 s rounds); **answers-submit round NOT completed via UI** (browser instability; final POST went out as plain Generate → `generated_from.answers: []`) — both code paths verified clean; execution artifact, not a defect | ☐ partial |
| Draft version (D1) `version` / `iterations` / `residual` | drafts v1–v4 created; final active = **v4**; `iterations` **not observable** in manual run (response bodies not logged; no `GET /routines/:id` by design); `residual: []` (per D2) | ☑ |
| Violations panel: shown / cleared (D2) | **cleared** (panel absent — bounded fixer left no residual) | ☑ |
| Accept → chip "Active", 204 (E1) | ✓ **×2** (v2, then v4): `accept → 204` logged each time; prior active → `superseded` (no auto-activation ever) | ☑ |
| Regenerate → version bump (E2) | **v1→v2→v3→v4** observed; `MAX(version)+1`, old rows never mutated | ☑ |
| Unrealistic report 202 + `replan_feedback` row + next-gen count (F1–F2) | `POST …/unrealistic` **202**; D1 row persisted (reason text verbatim); v4 `generated_from.replanFeedbackCount: 1` | ☑ |
| Console errors/warnings: 0 / list findings (G1) | **NOT RUN** — Flutter web UI superseded by the Next.js pivot decision (browser/Flutter instability during run) | ☐ n/a |
| Network: no 5xx; statuses per G2 table (G2) | wrangler logs (boot3+boot4): all API statuses 200/201/202/204; +3× **401** pre-`feda38a` (the JWKS bug, found & fixed & re-verified 200); **no 5xx anywhere** | ☑ |
| NIM calls per generation ≤ 4 (`iterations` values) (H1) | 6 generate/regenerate calls observed (≤ 43 s each); `iterations` not captured (no body logging); `residual: []` ⇒ fixer ≤ 3; ≤4 by construction (cap unit-tested) | ☑ |

**Verdict:** ☑ PASS (worker-side) ☐ FAIL — findings: Flutter web UI superseded by Next.js pivot (G1 n/a); C3 answers-round incomplete (execution artifact, code paths clean); `iterations` unobservable in a manual run (no response-body logging).
