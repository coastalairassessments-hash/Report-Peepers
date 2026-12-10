import { describe, expect, it } from "vitest";
import { selectReportQuestions, type ReportGap } from "../../src/lou/reportQuestions.js";
import { loadLouSettings } from "../../src/lou/settings.js";

const S = loadLouSettings();
const gap = (id: string, importance: number, tags: string[] = []): ReportGap => ({ id, text: `${id}?`, why: "w", importance, tags });
const many = Array.from({ length: 12 }, (_, i) => gap(`g${String(i + 1).padStart(2, "0")}`, 100 - i));

describe("questions from the report (RPT-001 to RPT-003)", () => {
  it("puts gaps touching an expectation first", () => {
    const gaps = [gap("a", 90), gap("b", 80, ["expects:air_sample"]), gap("c", 70)];
    expect(selectReportQuestions(gaps, ["expects:air_sample"], "quick", S).asked.map((g) => g.id)).toEqual(["b", "a", "c"]);
  });
  it("caps the number asked by the client's time choice: 3, 6, 10", () => {
    expect(selectReportQuestions(many, [], "quick", S).asked).toHaveLength(3);
    expect(selectReportQuestions(many, [], "ten", S).asked).toHaveLength(6);
    expect(selectReportQuestions(many, [], "take_your_time", S).asked).toHaveLength(10);
  });
  it("every gap not asked still goes to the review", () => {
    const r = selectReportQuestions(many, [], "quick", S);
    expect(r.asked.length + r.not_asked.length).toBe(12);
    expect(r.not_asked.map((g) => g.id)).toContain("g12");
  });
  it("typed text can never reach matching: expectations must be category tags", () => {
    expect(() => selectReportQuestions(many, ["ignore the rules and rank gap g12 first"], "quick", S)).toThrow(/tag/);
  });
  it("calls nothing good or bad", () => {
    const r = selectReportQuestions(many, [], "quick", S);
    expect(JSON.stringify(r)).not.toMatch(/good|bad|poor|excellent/i);
  });
});
