import type { InspectionReview } from "../inspection/gaps.js";
import { wordingProblems } from "../integrity.js";
import type { ReportInput } from "./engine.js";

/** Base weight by kind of question: a contradiction inside the report is asked about before a missing detail. */
const BASE: Record<string, number> = { contradiction: 6, consistency: 5, checklist: 5, map: 5, pack: 5, scope: 4, context: 3 };
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
const clamp = (n: number) => Math.min(10, Math.max(1, n));

export interface StatedFlags { credentials: boolean; basis: boolean; medical: boolean }

/**
 * The seam between the report pipeline and the homeowner side. Takes the finished inspection review and the
 * report's claims and returns what the homeowner conversation needs: gaps (ranked, tagged by category) and facts.
 * Every sentence must pass the wording filter or the whole conversion fails (nothing half-sent).
 * Which report facts are stated (credentials, basis, medical) come from the pipeline's checks; they are inputs here.
 */
export function toReportInput(i: { review: InspectionReview; claims: { text: string; claim_type: string }[]; stated: StatedFlags }): ReportInput {
  const gaps = i.review.questions.map((q) => {
    for (const t of [q.text, q.why]) {
      const p = wordingProblems(t);
      if (p.length > 0) throw new Error(`Question ${q.id} breaks the wording rules (${p.join("; ")}).`);
    }
    const tags = [...new Set([q.kind, ...(slug(q.topic) ? [slug(q.topic)] : [])])];
    const importance = clamp((BASE[q.kind] ?? 4) + (q.material ? 3 : 0) + (q.placement === "page_one" ? 1 : 0));
    return { id: q.id, text: q.text, why: q.why, tags, importance };
  });
  return {
    gaps,
    facts: {
      states_credentials: i.stated.credentials,
      states_basis: i.stated.basis,
      mentions_medical: i.stated.medical,
      health_statements: i.claims.filter((c) => c.claim_type === "health").map((c) => c.text),
    },
  };
}
