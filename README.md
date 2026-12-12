<p align="center">
  <img src="docs/logo.svg" width="84" height="84" alt="Routinely logo">
</p>

<h1 align="center">Routinely</h1>

<p align="center"><strong>A context-based routine creator.</strong><br>
Turn tasks, deadlines, documents and fixed commitments into a weekly routine that fits how you actually live.</p>

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white">
  <img alt="Cloudflare Workers" src="https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflareworkers&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white">
  <img alt="D1" src="https://img.shields.io/badge/Cloudflare-D1-F38020?logo=cloudflare&logoColor=white">
</p>

Routinely plans a week from the user's real constraints instead of a generic template. It reads tasks, estimates, deadlines, attachment summaries and recurring off-times, asks the model once for a draft, then puts that draft through deterministic validation, a hard-capped repair loop, and a final bounds/overlap sanitizer before anything is saved. The result is a routine you can drag, resize, submit, and chat with.

The app is a Next.js client (`web/`) and a Cloudflare Worker API (`worker/`) backed by D1, Queues and a small model registry on NVIDIA NIM.

## Highlights

- **Week grid you can actually edit**: 24-hour canvas with 12-hour labels, a rolling seven-day window starting today, 15-minute drag and resize, off-time bands, an amber now-line, and per-day free hours.
- **Exact-time block dialog**: click a block to edit the task title, description, day, start time and duration down to the minute, or submit/undo the occurrence.
- **Per-occurrence completion**: submitted blocks are green; unsubmitted blocks whose end has passed are red. State is stored per block and calendar date, so next week starts fresh.
- **Midnight rollover**: when a day ends the window slides forward and offers to move that day's unfinished blocks to the new day.
- **Task management from the routine tab**: a Tasks popup replaces the old standalone page, with quick add, full edit dialog, documents and delete. Adding a task with a date and time also creates its block.
- **Documents that stay in the browser**: PDF/plain-text extraction runs client-side (`pdfjs-dist`); the worker only receives `{ filename, text }` and queues a structured summary.
- **Daily milestones with proof**: generated one day at a time, tickable, attachable proof documents, overdue rows in red, done rows in green.
- **A chat assistant with real tools**: move/resize blocks, create/update/delete tasks and off-times, tick milestones, regenerate or reset routines, change hours and models. Capped at four tool rounds.
- **Age-aware chronotype presets**: Early bird, Night owl, and a flexible Custom mode (the whole 24-hour board), derived from published sleep-need and mid-sleep-by-age data.
- **Streaming chat**: the Next route handler proxies the worker's SSE stream without buffering, so tool progress and tokens appear live.
- **Google sign-in, verified server-side**: the Worker verifies the Google ID token against Google's JWKS and issues its own seven-day session JWT. A dev-only auto-mint exists for local work.

## Architecture

```mermaid
flowchart LR
  Browser["Next.js 16 client<br/>(web/)"] -->|"/api/* proxy"| Worker["Cloudflare Worker<br/>(worker/)"]
  Worker --> D1[("D1 SQLite")]
  Worker --> KV[("KV cache")]
  Worker --> Queue["Summarize queue"]
  Queue --> Worker
  Worker -->|"single gateway<br/>40 req/min"| NIM["NVIDIA NIM"]
  Browser -->|"PDF text extraction"| Browser
```

The browser never talks to the model provider. Every model call goes through the worker's gateway, which enforces a 40-requests-per-minute sliding window, one attempt per call, and explicit timeouts: 120 seconds for chat, 300 seconds for generation, repair and milestones.

```mermaid
flowchart LR
  A["Context snapshot"] --> B["Sufficiency check"]
  B -->|questions| Q["needs_questions"]
  B -->|draft| V["Deterministic validator"]
  V -->|violations| F["Bounded fixer<br/>max 3 calls"]
  F --> S["Bounds + overlap sanitizer"]
  V -->|clean| S
  S --> P[("routines + schedule_blocks")]
```

## Tech stack

| Layer | Choice |
|---|---|
| Client | Next.js 16 (App Router), React 19, TypeScript, hand-written CSS-variable design system, Geist and Geist Mono |
| API | Cloudflare Workers, TypeScript, `zod` validation, `jose` for session JWTs and Google JWKS |
| Data | Cloudflare D1 (SQLite) with migrations `0001` to `0004`, KV cache binding, Queues for document summaries |
| Model access | NVIDIA NIM through the worker gateway; code-level registry of Nemotron text and vision models |
| Documents | Client-side `pdfjs-dist` and text extraction; queued summarization; prompt-injection fencing around all stored text |
| Auth | Google Identity Services in the browser, Google ID token verified in the Worker, seven-day session JWT |
| Tests | Vitest with `@cloudflare/vitest-pool-workers` on the worker, Vitest and `node:test` on the web client |

## Project structure

```text
.
├── worker/                    Cloudflare Worker API
│   ├── migrations/            D1 schema (0001-0004)
│   ├── scripts/               model bake-off harness
│   ├── src/
│   │   ├── ai/                gateway, prompts, context, models, block ops
│   │   ├── db/                queries.ts (the typed data layer)
│   │   ├── middleware/        auth, session issuance, Google verification
│   │   ├── queue/             document summarize consumer
│   │   ├── routine/           deterministic reflow
│   │   ├── validate/          rules.ts, bounded fixer
│   │   ├── routes/            auth, tasks, documents, routines, settings, chat,
│   │   │                      off-times, milestones, models
│   │   └── index.ts           router, CORS, error mapping
│   ├── test/                  route, validation, fixer, chat and ops suites
│   └── wrangler.toml
├── web/                       Next.js client
│   ├── app/                   routine, daily, off-times, account, login, /api proxy
│   ├── components/            routine grid and dialogs, tasks, daily, shell
│   ├── lib/                   typed API clients, auth, slot math, completion, PDF
│   └── app/globals.css        the utilitarian design system
├── docs/
│   ├── designs/               approved UI mockups and the model bake-off report
│   ├── specs/                 product design and Next.js pivot spec
│   └── superpowers/plans/     implementation plans
├── PRODUCT.md
└── AGENTS.md
```

## Getting started

### Prerequisites

- Node.js 20 or newer and npm
- A NVIDIA NIM API key from [build.nvidia.com](https://build.nvidia.com)
- Optional: a Google OAuth **Web** client if you want real sign-in instead of the local bypass

### 1. Install dependencies

```bash
cd worker && npm install
cd ../web && npm install
```

### 2. Configure and start the worker

```bash
cd worker
cp .dev.vars.example .dev.vars
```

Fill `.dev.vars`:

```dotenv
NIM_API_KEY=nvapi-...
NIM_MODEL=nvidia/nemotron-3-ultra-550b-a55b
SESSION_SECRET=<48 random bytes, base64>
GOOGLE_CLIENT_ID=<your Google Web client id>
```

Generate a session secret with `openssl rand -base64 48`. Then apply the local migrations and start the API:

```bash
npx wrangler d1 migrations apply routine-db --local
npm run dev
```

The worker listens on `http://127.0.0.1:8787`.

### 3. Start the web client

For local development without Google, create `web/.env.development.local` with:

```dotenv
NEXT_PUBLIC_DEV_AUTH=1
```

Then start the client:

```bash
cd web
npm run dev
```

For real Google sign-in, create `web/.env.local` with the same client id as the worker, and do not set the dev flag:

```dotenv
NEXT_PUBLIC_GOOGLE_CLIENT_ID=<your Google Web client id>
```

The dev origin must be authorized: `http://localhost:8080`. Open [http://localhost:8080](http://localhost:8080).

> [!IMPORTANT]
> The dev auth bypass is local-only. Never set `DEV_AUTH=1` on the worker or `NEXT_PUBLIC_DEV_AUTH=1` in a production build. Both are fail-closed by default.

> [!NOTE]
> The web client sends every request through its own `/api/*` route handler, which forwards to `WORKER_ORIGIN` (default `http://localhost:8787`) and passes the worker's stream back untouched. PDF and text parsing happen in the browser, never in the Worker.

## Environment variables

### Worker (`worker/.dev.vars`)

| Variable | Required | Purpose |
|---|---|---|
| `NIM_API_KEY` | Yes | NVIDIA NIM key used only by the worker gateway |
| `NIM_MODEL` | No | Default model override; falls back to the registry default |
| `SESSION_SECRET` | Yes | Signs the seven-day session JWT |
| `GOOGLE_CLIENT_ID` | For Google sign-in | Audience checked when verifying Google ID tokens |
| `DEV_AUTH` | Local only | `1` enables `POST /api/dev/session` for the browser bypass |

### Web (`web/.env.development.local` or `web/.env.local`)

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | For Google sign-in | Google Identity Services client id |
| `NEXT_PUBLIC_DEV_AUTH` | Local only | `1` auto-mints a dev session when the worker allows it |
| `WORKER_ORIGIN` | No | Worker base URL; defaults to `http://localhost:8787` |

## Testing

```bash
# Worker: routes, validation, fixer cap, gateway, chat, submissions, ops
cd worker && npx vitest run

# Web: API client + auth provider (node:test + Vitest)
cd web && npm test

# Web: the full Vitest suite
cd web && npx vitest run --exclude "**/api.test.ts"
```

> [!NOTE]
> `web/lib/api.test.ts` is a `node:test` file, not a Vitest suite, so the all-in-one Vitest run excludes it. `npm test` runs it with `node --test`.

On low-memory machines, add `--no-file-parallelism` to the worker suite; the Cloudflare test pool starts a worker per file and is memory-hungry.

## Design notes

- **Correctness before autonomy.** Generated drafts are validated deterministically; the model can repair at most three times, and anything still out of bounds is clamped or dropped with a visible residual.
- **Bounded everywhere.** Four chat tool rounds, one clarifying-question round, one model attempt per call, explicit timeouts.
- **Local-first.** The full stack runs on localhost against local D1; no paid Cloudflare plan is required for development. Resource IDs in `wrangler.toml` are placeholders.
- **Utilitarian UI.** Flat surfaces, a single border layer, 3px radii, no blur or shadows, tabular mono for times and counts, uppercase micro-labels, and a 15-minute grid.

## Deployment

1. Create the Cloudflare resources and replace the placeholders in `worker/wrangler.toml`: the D1 database id, the KV namespace id, and the queue name.
2. Set the worker secrets (`NIM_API_KEY`, `SESSION_SECRET`, `GOOGLE_CLIENT_ID`) with `npx wrangler secret put <NAME>`.
3. Apply migrations remotely: `npx wrangler d1 migrations apply routine-db --remote`.
4. Deploy the worker: `npx wrangler deploy`.
5. Deploy `web/` to your host and set `WORKER_ORIGIN` to the deployed worker URL. Add the deployed web origin to the Google OAuth authorized origins.

> [!WARNING]
> `worker/wrangler.toml` ships `local-dev-placeholder` ids so `wrangler dev` and the test suite work without Cloudflare credentials. Replace them before deploying, and never commit `.dev.vars` or `client_secret_*.json` (both are gitignored).

## Documentation

| Document | Contents |
|---|---|
| [Design spec](docs/specs/2026-12-03-context-routine-creator-design.md) | Original product design: alarms, proof gating, data model, cost constraints |
| [Next.js pivot spec](docs/specs/2026-12-07-nextjs-pivot-backend-design.md) | Client pivot, chat tools, model registry, off-times, milestones |
| [Client plan](docs/superpowers/plans/2026-12-07-nextjs-client.md) | Task-by-task implementation plan for the web app |
| [Backend prep plan](docs/superpowers/plans/2026-12-07-phase-b-backend-prep.md) | Phase B worker additions |
| [Model bake-off](docs/designs/2026-12-07-model-bakeoff.md) | Measured NIM candidate results and the chosen default |
| [UI mockups](docs/designs/) | The approved dark console and the utilitarian design reference |

## Status

Implemented today: the Next.js web client, the Cloudflare Worker API, D1 persistence, document intake and queued summaries, routine generation with validation and a bounded fixer, the chat assistant, off-times, daily milestones with proofs, the rolling week grid, per-block submissions, and the chronotype presets.

Still design-only from the original spec: on-device Android alarms, FCM wake-ups, the scraper/resource jobs, and server-side proof verification. The web app is the current surface.
