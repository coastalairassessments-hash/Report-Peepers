import type { LouSettings } from "./settings.js";
import type { TimeChoice } from "./tiers.js";

export interface ReportGap { id: string; text: string; why: string; tags: string[]; importance: number }
const TAG = /^[a-z0-9_]+(:[a-z0-9_]+)?$/;

/**
 * Picks the report gaps to ask about: gaps touching what the client expected first, then by importance,
 * capped by the client's time choice. Every gap not asked still goes into the review (RPT-002).
 * Expectations are category tags from tap answers; free text can never reach matching.
 */
export function selectReportQuestions(gaps: ReportGap[], expectations: string[], choice: TimeChoice, s: LouSettings): { asked: ReportGap[]; not_asked: ReportGap[] } {
  for (const e of expectations) if (!TAG.test(e)) throw new Error("Expectations must be category tags, not typed text.");
  const touches = (g: ReportGap) => g.tags.some((t) => expectations.includes(t));
  const ordered = [...gaps].sort((a, b) => Number(touches(b)) - Number(touches(a)) || b.importance - a.importance || a.id.localeCompare(b.id));
  const cap = s.report_question_caps[choice];
  return { asked: ordered.slice(0, cap), not_asked: ordered.slice(cap) };
}
