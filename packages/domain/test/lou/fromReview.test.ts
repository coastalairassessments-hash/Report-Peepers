import { describe, expect, it } from "vitest";
import type { InspectionReview, ReviewQuestion } from "../../src/inspection/gaps.js";
import { toReportInput } from "../../src/lou/fromReview.js";

const q = (o: Partial<ReviewQuestion>): ReviewQuestion => ({
  id: "q1", kind: "checklist", topic: "Moisture readings", material: false, text: "Where were readings taken?", why: "The report lists none.",
  request: null, page: 3, quotes: [], from_image: false, have_record: false, placement: "notes", ...o,
});
const review = (questions: ReviewQuestion[]): InspectionReview => ({ done_well: [], covered: [], questions, not_checked: [], not_expected: [], map: [], held_back: [] });
const stated = { credentials: true, basis: true, medical: false };

describe("report pipeline to homeowner side (adapter)", () => {
  it("turns review questions into gaps with id, text and reason", () => {
    const r = toReportInput({ review: review([q({})]), claims: [], stated });
    expect(r.gaps).toHaveLength(1);
    expect(r.gaps[0]).toMatchObject({ id: "q1", text: "Where were readings taken?", why: "The report lists none." });
  });
  it("ranks material and page-one questions above notes", () => {
    const r = toReportInput({ review: review([q({ id: "a" }), q({ id: "b", material: true, placement: "page_one" })]), claims: [], stated });
    const imp = Object.fromEntries(r.gaps.map((g) => [g.id, g.importance]));
    expect(imp.b!).toBeGreaterThan(imp.a!);
    for (const v of Object.values(imp)) { expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(10); }
  });
  it("makes lowercase category tags from the kind and the topic, never free text", () => {
    const r = toReportInput({ review: review([q({ topic: "Sampling: outdoor / control (Air)" })]), claims: [], stated });
    for (const t of r.gaps[0]!.tags) expect(t).toMatch(/^[a-z0-9_]+(:[a-z0-9_]+)?$/);
    expect(r.gaps[0]!.tags).toContain("checklist");
  });
  it("collects health statements from health claims only", () => {
    const claims = [{ text: "Mold here can make occupants ill.", claim_type: "health" as const }, { text: "Staining on the ceiling.", claim_type: "observation" as const }];
    const r = toReportInput({ review: review([]), claims, stated });
    expect(r.facts.health_statements).toEqual(["Mold here can make occupants ill."]);
  });
  it("carries the stated credentials, basis and medical flags through", () => {
    const r = toReportInput({ review: review([]), claims: [], stated: { credentials: false, basis: true, medical: true } });
    expect(r.facts).toMatchObject({ states_credentials: false, states_basis: true, mentions_medical: true });
  });
  it("fails closed on a question whose words break the wording rules", () => {
    expect(() => toReportInput({ review: review([q({ text: "The inspector failed to document readings." })]), claims: [], stated })).toThrow(/wording/i);
  });
});
