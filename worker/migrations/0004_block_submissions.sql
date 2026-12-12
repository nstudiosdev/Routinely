-- Phase B: per-occurrence block submissions.
--
-- A routine block is a weekly template row, so "done" cannot live on the row
-- itself (it would leak into every week). A submission is keyed by the block
-- AND the calendar date of the occurrence the user actually completed.
CREATE TABLE block_submissions (
  block_id   TEXT NOT NULL REFERENCES schedule_blocks(id) ON DELETE CASCADE,
  day        TEXT NOT NULL, -- 'YYYY-MM-DD' local date of the occurrence
  created_at TEXT NOT NULL, -- ISO 8601 timestamp
  PRIMARY KEY (block_id, day)
);

CREATE INDEX idx_block_submissions_day ON block_submissions(day);
