import type { Stage } from "./status.js";

const NEXT: Record<Stage, Stage[]> = {
  paid: ["questioning"],
  questioning: ["left_early", "core_done"],
  left_early: ["questioning", "core_done", "limited_delivered"],
  core_done: ["review_ready"],
  review_ready: ["delivered"],
  delivered: ["questioning", "closed"],
  limited_delivered: ["reopened", "closed"],
  reopened: ["core_done", "closed"],
  closed: [],
};

export const allowedNext = (from: Stage): Stage[] => [...NEXT[from]];

/** Moves a case to its next stage. Jumps the table does not allow throw (fail closed). */
export function moveTo(from: Stage, to: Stage): Stage {
  if (!NEXT[from]?.includes(to)) throw new Error(`A case cannot go from ${from} to ${to}.`);
  return to;
}
