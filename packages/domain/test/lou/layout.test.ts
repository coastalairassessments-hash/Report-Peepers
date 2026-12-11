import { describe, expect, it } from "vitest";
import { buildLayout, type LayoutGap } from "../../src/lou/layout.js";
import { loadLouSettings } from "../../src/lou/settings.js";

const S = loadLouSettings();
const gaps = (n: number): LayoutGap[] => Array.from({ length: n }, (_, i) => ({ id: `g${String(i + 1).padStart(2, "0")}`, text: `Question ${i + 1}?`, why: "because", importance: 100 - i }));
const stated = { states_credentials: true, states_basis: true, mentions_medical: false, health_statements: [] as string[] };

describe("review layout (LAY-001 to LAY-003)", () => {
  it("orders the sections as specified", () => {
    expect(buildLayout({ gaps: gaps(3), report: stated }, S).sections.map((s) => s.id)).toEqual([
      "top_questions", "more_questions", "marked_up_report", "what_you_told_me", "inspector_note", "thank_you", "full_detail",
    ]);
  });
  it("shows the 5 most important first, then more, capped at 25 with an 'N more' notice", () => {
    const l = buildLayout({ gaps: gaps(26), report: stated }, S);
    const top = l.sections.find((s) => s.id === "top_questions")!;
    const more = l.sections.find((s) => s.id === "more_questions")!;
    expect(top.items.map((i) => i.id)).toEqual(["g01", "g02", "g03", "g04", "g05"]);
    expect(top.items.length + more.items.length).toBe(25);
    expect(more.notice).toBe("1 more");
  });
  it("shows no notice when everything fits", () => {
    const more = buildLayout({ gaps: gaps(12), report: stated }, S).sections.find((s) => s.id === "more_questions")!;
    expect(more.notice).toBeUndefined();
  });
  it("adds the three standing questions when the report does not state them (E55)", () => {
    const l = buildLayout({ gaps: gaps(2), report: { states_credentials: false, states_basis: false, mentions_medical: true, health_statements: [] } }, S);
    const note = l.sections.find((s) => s.id === "inspector_note")!.items.map((i) => i.id);
    expect(note).toEqual(expect.arrayContaining(["standing_credentials", "standing_basis", "standing_medical"]));
    const all = [...l.sections.find((s) => s.id === "top_questions")!.items, ...l.sections.find((s) => s.id === "more_questions")!.items].map((i) => i.id);
    expect(all).toEqual(expect.arrayContaining(["standing_credentials", "standing_basis", "standing_medical"]));
  });
  it("leaves the standing questions out when the report already states the answer", () => {
    const l = buildLayout({ gaps: gaps(2), report: stated }, S);
    expect(JSON.stringify(l)).not.toMatch(/standing_/);
  });
  it("shows a health statement as stated, with the question and the doctor line, and no verdict", () => {
    const l = buildLayout({ gaps: [], report: { ...stated, health_statements: ["This will make your family sick."] } }, S);
    const note = l.sections.find((s) => s.id === "inspector_note")!;
    const item = note.items.find((i) => i.id.startsWith("health_statement"))!;
    expect(item.text).toContain("What is this health statement based on, and are you qualified to make it?");
    expect(item.quote).toBe("This will make your family sick.");
    expect(item.note).toBe("Health questions are for a doctor.");
  });
  it("the note is friendly and never accuses", () => {
    const l = buildLayout({ gaps: gaps(1), report: stated }, S);
    const intro = l.sections.find((s) => s.id === "inspector_note")!.intro!;
    expect(intro).not.toMatch(/wrong|failed|negligen|mistake|fault/i);
  });
});
