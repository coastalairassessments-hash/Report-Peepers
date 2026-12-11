import type { Stage } from "./status.js";

export interface PauseInput { followUpsOpened: number; threshold: number; manyGaps: boolean; alreadyShown: boolean }

/** Show the "few more minutes" pause once, when follow-ups pass the threshold or the report has many gaps (CNV-008). */
export function decidePause(i: PauseInput): "pause" | "continue" {
  if (i.alreadyShown) return "continue";
  return i.followUpsOpened > i.threshold || i.manyGaps ? "pause" : "continue";
}

export type PauseResult = { stage: Stage; send_link: boolean; left_early_at?: string };

/** Yes continues; later moves the case to left_early, starts the clock and sends the link. */
export function answerPause(choice: "continue" | "later", now: string): PauseResult {
  return choice === "continue" ? { stage: "questioning", send_link: false } : { stage: "left_early", left_early_at: now, send_link: true };
}
