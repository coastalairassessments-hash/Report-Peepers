import { describe, expect, it } from "vitest";
import { countByTag, makeCountRow } from "../../src/lou/counts.js";

const row = (answer_tag: string) => makeCountRow({ closed_at: "2026-12-17T14:22:09Z", area: "conditions", question_tag: "water_seen", answer_tag, gap_tag: "no_dry_reference" });

describe("anonymous counts (CNT-001)", () => {
  it("a row holds exactly five tag fields and a month, no case id and no finer date", () => {
    const r = row("yes");
    expect(Object.keys(r).sort()).toEqual(["answer_tag", "area", "gap_tag", "month", "question_tag"]);
    expect(r.month).toBe("2026-12");
  });
  it("rejects anything that is not a category tag (free text cannot get in)", () => {
    expect(() => makeCountRow({ closed_at: "2026-12-17T00:00:00Z", area: "conditions", question_tag: "water_seen", answer_tag: "My name is Pat Lee", gap_tag: "x" })).toThrow(/tag/);
    expect(() => makeCountRow({ closed_at: "2026-12-17T00:00:00Z", area: "conditions", question_tag: "123 Main Street", answer_tag: "yes", gap_tag: "x" })).toThrow(/tag/);
  });
  it("hides groups below the minimum and never returns a total", () => {
    const rows = [row("yes"), row("yes"), row("yes"), row("no")];
    const out = countByTag(rows, "answer_tag", 3);
    expect(out).toEqual([{ tag: "no", count: null }, { tag: "yes", count: 3 }]);
    expect(JSON.stringify(out)).not.toMatch(/total/);
  });
  it("refuses to count until a minimum group size of 2 or more is set (L18)", () => {
    expect(() => countByTag([row("yes")], "answer_tag", null)).toThrow(/minimum/);
    expect(() => countByTag([row("yes")], "answer_tag", 1)).toThrow(/minimum/);
  });
});
