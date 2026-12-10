export const STAGES = ["paid", "questioning", "left_early", "core_done", "review_ready", "delivered", "limited_delivered", "reopened", "closed"] as const;
export type Stage = (typeof STAGES)[number];
export type StatusLine = "Received" | "Reading" | "Waiting on you" | "Ready";

const MAP: Record<Stage, StatusLine> = {
  paid: "Received",
  questioning: "Reading",
  left_early: "Waiting on you",
  core_done: "Reading",
  review_ready: "Reading",
  delivered: "Ready",
  limited_delivered: "Ready",
  reopened: "Waiting on you",
  closed: "Ready",
};

/** One of four values, never more detail and never blank (E31, STA-002). */
export function statusLine(stage: Stage): StatusLine {
  const v = MAP[stage];
  if (!v) throw new Error(`Unknown stage: ${String(stage)}.`);
  return v;
}
