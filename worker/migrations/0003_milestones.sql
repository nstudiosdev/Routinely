-- Phase B (spec §3.4): daily milestones with proof documents. A milestone is
-- one tickable item for a calendar day, optionally pinned to a task
-- (SET NULL: the day's list survives a task deletion) with a `source` line
-- recording where it came from (acceptance criteria, document, deadline…).
-- milestone_documents mirrors task_documents (client-side extraction
-- pipeline reused for proof docs).

CREATE TABLE milestones (
  id         TEXT PRIMARY KEY,
  task_id    TEXT REFERENCES tasks(id) ON DELETE SET NULL,
  day        TEXT NOT NULL,       -- 'YYYY-MM-DD' (UTC)
  title      TEXT NOT NULL,
  due_time   TEXT,                -- 'HH:MM', nullable
  source     TEXT NOT NULL DEFAULT '',
  done       INTEGER NOT NULL DEFAULT 0, -- 0/1, read back as boolean
  created_at TEXT NOT NULL        -- ISO 8601 timestamp
);

CREATE INDEX idx_milestones_day ON milestones(day);

CREATE TABLE milestone_documents (
  milestone_id TEXT NOT NULL REFERENCES milestones(id) ON DELETE CASCADE,
  filename     TEXT NOT NULL,
  text         TEXT NOT NULL DEFAULT '',
  created_at   TEXT NOT NULL      -- ISO 8601 timestamp
);
