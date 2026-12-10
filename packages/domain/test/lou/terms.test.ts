import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { wordingProblems } from "../../src/integrity.js";
import { parseTerms } from "../../src/lou/terms.js";

const md = readFileSync(resolve(import.meta.dirname, "../../../../docs/lou_terms.md"), "utf8");

describe("term library (TRM-001)", () => {
  const terms = parseTerms(md);
  it("finds the eight drafted terms", () => {
    expect(terms.map((t) => t.title)).toEqual(expect.arrayContaining(["Moisture reading", "Types of water", "Spore count", "Scope of work", "Air sample", "Thermal camera", "Visible growth", "Remediation"]));
  });
  it("every term has what it is, where it fits, a question to ask and how it connects", () => {
    for (const t of terms) for (const k of ["what", "fits", "ask", "connects"] as const) expect(t[k].length, `${t.title} lacks ${k}`).toBeGreaterThan(10);
  });
  it("every term passes the wording filter", () => {
    for (const t of terms) for (const k of ["what", "fits", "ask", "connects"] as const) expect(wordingProblems(t[k]), `${t.title}/${k}`).toEqual([]);
  });
  it("rejects a term with a missing part", () => {
    expect(() => parseTerms("## 1. Broken (draft)\nWhat it is: A thing.\n")).toThrow(/Broken/);
  });
});
