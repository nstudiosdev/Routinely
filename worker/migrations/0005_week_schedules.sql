-- Per-week block independence.
--
-- `week_start` identifies the 7-day board window a block belongs to.
-- NULL means the block is the routine's weekly template (the seed for a new
-- week); the grid materialises a private copy of the template the first time
-- a week is opened, so moving/resizing/adding a block only changes that week.

ALTER TABLE schedule_blocks ADD COLUMN week_start TEXT;

CREATE INDEX idx_schedule_blocks_week
  ON schedule_blocks(routine_id, week_start);
