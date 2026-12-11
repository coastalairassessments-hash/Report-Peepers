/** One anonymous row written when a case closes: category tags only, month not day, no case id, no text (CNT-001, E26). */
export interface CountRow { month: string; area: string; question_tag: string; answer_tag: string; gap_tag: string }

const TAG = /^[a-z0-9_]+$/;

export function makeCountRow(i: { closed_at: string; area: string; question_tag: string; answer_tag: string; gap_tag: string }): CountRow {
  for (const [k, v] of Object.entries({ area: i.area, question_tag: i.question_tag, answer_tag: i.answer_tag, gap_tag: i.gap_tag })) {
    if (!TAG.test(v)) throw new Error(`${k} must be a category tag (lowercase letters, numbers and underscores), not free text.`);
  }
  const d = new Date(i.closed_at);
  if (Number.isNaN(d.getTime())) throw new Error("closed_at must be a date.");
  return { month: d.toISOString().slice(0, 7), area: i.area, question_tag: i.question_tag, answer_tag: i.answer_tag, gap_tag: i.gap_tag };
}

/**
 * Counts one field at a time. A group below the minimum is hidden (count null), and no total is returned, so a hidden
 * group cannot be worked out by subtraction. Refuses to run until the minimum group size is set (L18).
 */
export function countByTag(rows: readonly CountRow[], field: "answer_tag" | "gap_tag" | "question_tag" | "area", minGroup: number | null): { tag: string; count: number | null }[] {
  if (minGroup === null || !Number.isInteger(minGroup) || minGroup < 2) throw new Error("A minimum group size of 2 or more is required before counting (L18).");
  const per = new Map<string, number>();
  for (const r of rows) per.set(r[field], (per.get(r[field]) ?? 0) + 1);
  return [...per.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([tag, n]) => ({ tag, count: n >= minGroup ? n : null }));
}
