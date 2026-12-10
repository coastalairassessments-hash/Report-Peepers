import type { LouSettings } from "./settings.js";

export interface LayoutGap { id: string; text: string; why: string; importance: number }
export interface ReportFacts {
  states_credentials: boolean;
  states_basis: boolean;
  mentions_medical: boolean;
  health_statements: string[];
}
export interface LayoutItem { id: string; text: string; why?: string; quote?: string; note?: string }
export interface Section { id: string; title: string; items: LayoutItem[]; intro?: string; notice?: string }
export interface Layout { sections: Section[] }

/** Standing questions (E55). Shown when the report does not already state the answer. */
export const STANDING = {
  credentials: "What are your license and training, and what are you qualified to speak to? (Health questions are for a doctor.)",
  basis: "How did you reach your conclusion, and what did you base it on?",
  medical: "Did your conclusion rely on any medical information? If so, what, and are you qualified to interpret it? (Health questions are for a doctor.)",
} as const;
export const HEALTH_STATEMENT_QUESTION = "What is this health statement based on, and are you qualified to make it?";
export const DOCTOR_LINE = "Health questions are for a doctor.";

const NOTE_INTRO = "Here are a few questions that came up as I read your report. They are meant to help you and your inspector understand each other, so please send them in whatever way feels right to you.";

/**
 * Builds the review in the specified order (LAY-001). Gaps are ordered by importance; the top few come first,
 * the rest follow up to the cap with an "N more" notice (LAY-002). Lou never contacts the inspector (E44-1).
 */
export function buildLayout(inp: { gaps: LayoutGap[]; report: ReportFacts }, s: LouSettings): Layout {
  const ordered = [...inp.gaps].sort((a, b) => b.importance - a.importance || a.id.localeCompare(b.id));
  const standing: LayoutItem[] = [];
  if (!inp.report.states_credentials) standing.push({ id: "standing_credentials", text: STANDING.credentials });
  if (!inp.report.states_basis) standing.push({ id: "standing_basis", text: STANDING.basis });
  if (inp.report.mentions_medical) standing.push({ id: "standing_medical", text: STANDING.medical });
  const health: LayoutItem[] = inp.report.health_statements.map((q, i) => ({
    id: `health_statement_${i + 1}`,
    text: HEALTH_STATEMENT_QUESTION,
    quote: q,
    note: DOCTOR_LINE,
  }));

  const fromGaps: LayoutItem[] = ordered.map((g) => ({ id: g.id, text: g.text, why: g.why }));
  const all = [...fromGaps, ...standing];
  const shown = all.slice(0, s.review_questions_max);
  const top = shown.slice(0, s.top_questions_count);
  const more = shown.slice(s.top_questions_count);
  const hidden = all.length - shown.length;

  return {
    sections: [
      { id: "top_questions", title: "Your top questions to ask your inspector", items: top },
      { id: "more_questions", title: "More questions you may want to ask", items: more, ...(hidden > 0 ? { notice: `${hidden} more` } : {}) },
      { id: "marked_up_report", title: "Your marked-up report", items: [] },
      { id: "what_you_told_me", title: "What you told me", items: [] },
      { id: "inspector_note", title: "A note you can send your inspector", intro: NOTE_INTRO, items: [...top, ...more, ...health, ...standing.filter((x) => !shown.includes(x))] },
      { id: "thank_you", title: "Thank you", items: [] },
      { id: "full_detail", title: "Full detail", items: [] },
    ],
  };
}
