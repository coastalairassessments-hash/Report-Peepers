import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadWarmLines } from "./copy.js";

export interface WarmTrigger { question: string; answer: string; event: string }
const dataPath = (f: string) => resolve(import.meta.dirname, "../../../../data/rules", f);

/** Tap answers that earn a warm line. Matches on exact option text only, so typed words can never trigger one (E25). */
export const loadWarmTriggers = (path = dataPath("lou_warm_triggers.json")): WarmTrigger[] => JSON.parse(readFileSync(path, "utf8")) as WarmTrigger[];

export function warmEventsFor(question: string, picks: string[], triggers: WarmTrigger[]): string[] {
  const out: string[] = [];
  for (const t of triggers) if (t.question === question && picks.includes(t.answer) && !out.includes(t.event)) out.push(t.event);
  return out;
}

/** The first event not yet used that has a line. Each event speaks once per case. */
export function nextWarm(events: string[], used: string[], lines = loadWarmLines()): { event: string; line: string } | null {
  for (const ev of events) {
    if (used.includes(ev)) continue;
    const hit = lines.find((l) => l.event === ev);
    if (hit) return { event: ev, line: hit.line };
  }
  return null;
}
