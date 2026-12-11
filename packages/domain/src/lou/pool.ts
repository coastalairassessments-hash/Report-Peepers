import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/** Interview order of the areas (docs/lou_questions/1 to 7). */
export const POOL_AREAS = ["start", "agreed", "why", "who", "done", "building", "since"] as const;
export type Tier = 0 | 1 | 2 | 3;

export interface PoolQuestion {
  id: string;
  area: (typeof POOL_AREAS)[number];
  order: number;
  tier: Tier;
  kind: "tap" | "typed";
  text: string;
  options?: string[];
  /** Tap all that fit (tap questions with two or more options only). */
  multi?: boolean;
  opens?: string[];
  /** Answers of this question that open its follow-ups. Absent means any answer opens them. */
  opens_when?: string[];
  learns: string[];
  why_group: string;
  source: string;
}

const TAG = /^[a-z0-9_]+(:[a-z0-9_]+)?$/;
// Whole words only, so "will" and "still" are fine (E54: Lou does not ask about health).
const HEALTH = /\b(health|sick|ill|illness|unwell|symptoms?)\b/i;

/** Reads and strictly checks the question pool. Any problem throws (fail closed). */
export function loadLouPool(path = resolve(import.meta.dirname, "../../../../data/rules/lou_pool.json")): PoolQuestion[] {
  const pool = JSON.parse(readFileSync(path, "utf8")) as PoolQuestion[];
  const bad = (m: string): never => { throw new Error(`lou_pool.json: ${m}`); };
  if (!Array.isArray(pool) || pool.length === 0) bad("the pool must be a non-empty list.");

  const ids = new Set<string>();
  for (const q of pool) {
    if (typeof q.id !== "string" || q.id === "") bad("every question needs an id.");
    if (ids.has(q.id)) bad(`duplicate id ${q.id}.`);
    ids.add(q.id);
  }
  for (const q of pool) {
    if (!POOL_AREAS.includes(q.area)) bad(`${q.id}: unknown area ${String(q.area)}.`);
    if (!Number.isInteger(q.order) || q.order < 0) bad(`${q.id}: order must be a whole number of 0 or more.`);
    if (!Number.isInteger(q.tier) || q.tier < 0 || q.tier > 3) bad(`${q.id}: tier must be 0, 1, 2 or 3.`);
    if (q.kind !== "tap" && q.kind !== "typed") bad(`${q.id}: kind must be tap or typed.`);
    if (typeof q.text !== "string" || q.text.trim() === "") bad(`${q.id}: text is required.`);
    if (HEALTH.test(q.text)) bad(`${q.id}: Lou does not ask health questions (E54).`);
    if (q.kind === "tap" && (!Array.isArray(q.options) || q.options.length === 0)) bad(`${q.id}: a tap question needs options.`);
    if (q.multi !== undefined && (q.multi !== true || q.kind !== "tap" || (q.options?.length ?? 0) < 2)) bad(`${q.id}: multi is only for a tap question with two or more options.`);
    for (const o of q.opens ?? []) if (!ids.has(o)) bad(`${q.id}: opens ${o}, which does not exist.`);
    if (q.opens_when !== undefined && ((q.opens ?? []).length === 0 || !q.opens_when.every((a) => q.options?.includes(a)))) bad(`${q.id}: opens_when needs opens and answers the question offers.`);
    if (!Array.isArray(q.learns) || !q.learns.every((t) => typeof t === "string" && TAG.test(t))) {
      bad(`${q.id}: learns holds category tags only (lowercase, no spaces).`);
    }
  }
  return pool;
}

/** Questions a client sees at or below their tier, in interview order. */
export function questionsForTier(pool: PoolQuestion[], tier: Tier): PoolQuestion[] {
  return pool
    .filter((q) => q.tier <= tier)
    .sort((a, b) => POOL_AREAS.indexOf(a.area) - POOL_AREAS.indexOf(b.area) || a.order - b.order);
}
