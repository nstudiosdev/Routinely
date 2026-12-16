// Client-side text limits, aligned with the worker's schemas.
//
// Titles are intentionally short enough to stay legible when a routine block
// clamps its label (1 line, or 2 on tall blocks). The full title remains in
// Task Details and in the block's hover tooltip.
export const TASK_TITLE_MAX = 120;
export const COMMITMENT_TITLE_MAX = 80;
export const DESCRIPTION_MAX = 2_000;
export const ACCEPTANCE_MAX = 200;
export const ANSWER_MAX = 2_000;
export const CHAT_MESSAGE_MAX = 8_000;
export const HHMM_MAX = 5;
