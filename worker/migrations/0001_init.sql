-- Phase A schema (spec §3, Phase A subset only).
-- Later phases bring their own migrations for disruptions, resources, proofs,
-- alarm_state and devices.

CREATE TABLE profiles (
  id          TEXT PRIMARY KEY,
  google_sub  TEXT NOT NULL UNIQUE,
  settings    TEXT NOT NULL DEFAULT '{}' -- JSON
);

CREATE TABLE tasks (
  id                  TEXT PRIMARY KEY,
  title               TEXT NOT NULL,
  description         TEXT NOT NULL DEFAULT '',
  type                TEXT NOT NULL CHECK (type IN ('obligation', 'hobby')),
  source              TEXT NOT NULL CHECK (source IN ('manual', 'education', 'work')),
  weight              INTEGER CHECK (weight IS NULL OR weight BETWEEN 1 AND 5),
  est_hours_per_week  REAL NOT NULL DEFAULT 0,
  est_minutes_per_day INTEGER NOT NULL DEFAULT 0,
  deadline            TEXT, -- ISO 8601 timestamp, nullable
  acceptance_criteria TEXT,
  proof_type          TEXT,
  verification_mode   TEXT NOT NULL CHECK (verification_mode IN ('full', 'acknowledge')),
  created_at          TEXT NOT NULL -- ISO 8601 timestamp
);

CREATE INDEX idx_tasks_type ON tasks(type);

CREATE TABLE task_documents (
  task_id  TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  r2_key   TEXT NOT NULL,
  summary  TEXT NOT NULL DEFAULT '',
  facts    TEXT NOT NULL DEFAULT '{}' -- JSON {weight, hours, deadlines, topics}
);

CREATE TABLE routines (
  id             TEXT PRIMARY KEY,
  version        INTEGER NOT NULL UNIQUE, -- monotonic: MAX(version)+1 at insert
  status         TEXT NOT NULL DEFAULT 'draft'
                   CHECK (status IN ('draft', 'active', 'superseded')),
  generated_from TEXT NOT NULL DEFAULT '{}' -- JSON context snapshot
);

CREATE TABLE schedule_blocks (
  id          TEXT PRIMARY KEY,
  routine_id  TEXT NOT NULL REFERENCES routines(id) ON DELETE CASCADE,
  task_id     TEXT REFERENCES tasks(id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time  TEXT NOT NULL, -- 'HH:MM'
  end_time    TEXT NOT NULL, -- 'HH:MM'
  kind        TEXT NOT NULL CHECK (kind IN ('fixed', 'flexible'))
);

CREATE INDEX idx_schedule_blocks_routine ON schedule_blocks(routine_id);

CREATE TABLE fixed_events (
  id                  TEXT PRIMARY KEY,
  title               TEXT NOT NULL,
  recur_rule          TEXT NOT NULL, -- recurrence rule (e.g. RRULE)
  start_time          TEXT NOT NULL, -- 'HH:MM' within the recurrence day
  duration_minutes    INTEGER NOT NULL,
  buffer_before_minutes INTEGER NOT NULL DEFAULT 0, -- commute / prep
  buffer_after_minutes  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE replan_feedback (
  block_id TEXT NOT NULL REFERENCES schedule_blocks(id) ON DELETE CASCADE,
  reason   TEXT NOT NULL
);
