import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export type CheckStatus = "found" | "partly_found" | "not_found";
export interface ProCheck { id: string; area: string; looks_for: string; homeowner_question: string; inspector_action: string }
export interface ProChecks { areas: string[]; statuses: CheckStatus[]; checks: ProCheck[] }

/** Words that would turn a gap list into a grade. C01 and C02 forbid them everywhere. */
export const FORBIDDEN_WORDS = ["score", "grade", "pass", "fail", "verdict", "rating", "rank"];

export function loadProChecks(path = resolve(import.meta.dirname, "../../../../data/rules/pro_checks.json")): ProChecks {
  const c = JSON.parse(readFileSync(path, "utf8")) as ProChecks;
  const ids = new Set<string>();
  for (const k of c.checks) {
    if (ids.has(k.id)) throw new Error(`pro_checks.json: duplicate id ${k.id}`);
    ids.add(k.id);
    if (!c.areas.includes(k.area)) throw new Error(`pro_checks.json: ${k.id} has unknown area ${k.area}`);
    const text = `${k.looks_for} ${k.homeowner_question} ${k.inspector_action}`.toLowerCase();
    for (const w of FORBIDDEN_WORDS) if (new RegExp(`\\b${w}`).test(text)) throw new Error(`pro_checks.json: ${k.id} uses forbidden word "${w}"`);
  }
  return c;
}

/** One line per check, status only. There is deliberately no total, percentage or overall result. */
export interface CheckResult { id: string; status: CheckStatus; where_found?: string }
export function gapList(catalog: ProChecks, results: CheckResult[]): { id: string; question: string; action: string; status: CheckStatus }[] {
  const byId = new Map(results.map((r) => [r.id, r]));
  const out: { id: string; question: string; action: string; status: CheckStatus }[] = [];
  for (const k of catalog.checks) {
    const r = byId.get(k.id);
    const status: CheckStatus = r ? r.status : "not_found"; // a check nobody ran counts as not found, never as found
    if (status !== "found") out.push({ id: k.id, question: k.homeowner_question, action: k.inspector_action, status });
  }
  return out;
}
