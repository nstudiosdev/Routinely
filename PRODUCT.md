# Product

<!-- impeccable:product-schema 1 -->

> Every fact below is inferred from `docs/specs/2026-12-03-context-routine-creator-design.md`
> and `docs/superpowers/plans/2026-12-03-phase-a-web-foundation.md`. No live
> interview was possible (subagent session with no question tool); assumptions
> are labeled **[inferred]** and await owner confirmation.

## Platform

web

**[inferred]** Phase A ships Flutter Web first; the spec targets Flutter Android
in a later phase, so the design language must not preclude mobile later.

## Users

**[inferred]** People juggling studies, work obligations and hobbies who want an
AI-generated weekly routine that fits their real context — deadlines, fixed
events, commute buffers and available hours — instead of a generic template.

## Product Purpose

**[inferred]** Turn a person's tasks and obligations (including extracted PDF
facts) into a validated, conflict-checked weekly routine they can accept,
regenerate or flag as unrealistic. Success = a locally-runnable app where Google
sign-in leads to a generated routine that respects constraints.

## Positioning

**[inferred]** Deterministic validation gates every generated routine (bounded
3-iteration fixer, never unbounded AI loops), and all model traffic flows
through one rate-limited chokepoint — correctness and cost control are the
mechanism, not vibes.

## Operating Context

**[inferred]** Local development first: Flutter dev server + `wrangler dev`
worker on localhost; no paid Cloudflare plans; Google OAuth client ID configured
locally (web). Documents are parsed client-side before upload.

## Capabilities and Constraints

**[inferred]** Google sign-in → session JWT (7-day); task CRUD; per-task
document attachments (client-extracted PDF text → queued AI summary, chips
pending/cached/failed with retry); PDF text
extraction client-side; AI generation with max 1 clarifying-question round;
deterministic routine validation; accept/regenerate/report-unrealistic flows.
Clients never call the model provider directly.

## Evidence on Hand

- Design spec and Phase A plan (paths above); D1 schema, query layer, auth
  middleware and test harness in `worker/`; Flutter scaffold in `app/`.
- No brand assets, logo, name commitment, testimonials or marketing copy exist.
  Future work must not invent claims, customers or benchmarks.

## Product Principles

1. Correctness over autonomy: deterministic gates cap and check the AI; the user
   always explicitly accepts a routine.
2. Cost stays at zero: local-first, no paid services.
3. Local verifiability first: everything runs and is tested on localhost before
   any deployment.
4. Bounded everywhere: fixer loops, question rounds and rate limits are hard
   caps, not best efforts.

## Accessibility & Inclusion

No product-specific standard is established yet. Baseline: WCAG 2.2 AA contrast
and keyboard/focus support apply to the web surface until the owner says
otherwise.
