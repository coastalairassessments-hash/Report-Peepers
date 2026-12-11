import { describe, expect, it } from "vitest";
import { wordingProblems } from "../../src/integrity.js";
import { HEALTH_LINE, privacyLines } from "../../src/lou/support.js";
import { loadLouSettings } from "../../src/lou/settings.js";

describe("support and safety copy (SUP-001 to SUP-004)", () => {
  it("states the approved health line word for word", () => {
    expect(HEALTH_LINE).toBe("Lou can't speak to health. For health questions, please talk to your doctor.");
  });
  it("shows five plain privacy lines, with the retention period taken from settings", () => {
    const lines = privacyLines(loadLouSettings());
    expect(lines).toHaveLength(5);
    expect(lines[0]).toContain("two years");
    expect(privacyLines({ ...loadLouSettings(), retention_days: 365 })[0]).toContain("one year");
  });
  it("says only the client and our software see it, never sold, no AI reads typed text, counted without names", () => {
    const text = privacyLines(loadLouSettings()).join(" ");
    expect(text).toMatch(/only you and our software/i);
    expect(text).toMatch(/never sold/i);
    expect(text).toMatch(/no AI reads what you type/i);
    expect(text).toMatch(/without names/i);
  });
  it("passes the wording filter", () => {
    for (const l of [HEALTH_LINE, ...privacyLines(loadLouSettings())]) expect(wordingProblems(l), l).toEqual([]);
  });
});
