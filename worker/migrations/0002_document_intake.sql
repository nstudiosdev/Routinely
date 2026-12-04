-- Task 7 (document intake): task_documents gains the lifecycle the brief
-- requires — a stable documentId (hash of task + filename so retries are
-- idempotent), status (pending/cached/failed), the failure TEXT and the
-- delivery-attempt counter the consumer uses to stop after 3 attempts.
-- Phase A is pre-release: no rows exist yet, so the old shape is replaced
-- outright rather than data-migrated.

DROP TABLE task_documents;

CREATE TABLE task_documents (
  id         TEXT PRIMARY KEY, -- sha256(taskId + "/" + filename): retry-safe
  task_id    TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  r2_key     TEXT NOT NULL,    -- future R2 object key (Phase A: derived placeholder)
  filename   TEXT NOT NULL,
  summary    TEXT NOT NULL DEFAULT '',
  facts      TEXT NOT NULL DEFAULT '{}', -- JSON {weight, hours, deadlines, topics}
  status     TEXT NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending', 'cached', 'failed')),
  error      TEXT,             -- last summarize failure message (set when failed)
  attempts   INTEGER NOT NULL DEFAULT 0, -- delivery attempts consumed so far
  created_at TEXT NOT NULL     -- ISO 8601 timestamp
);

CREATE INDEX idx_task_documents_task ON task_documents(task_id);
