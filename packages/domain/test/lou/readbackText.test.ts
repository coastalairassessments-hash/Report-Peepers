import { describe, expect, it } from "vitest";
import { loadLouPool } from "../../src/lou/pool.js";
import { joinSentences, loadReadBackText, readBackSentence } from "../../src/lou/readbackText.js";
import { wordingProblems } from "../../src/integrity.js";

const EXCLUDED = ["s00a", "s00b", "s00c", "w19"];

describe("read-back sentences (Q8)", () => {
  const text = loadReadBackText();
  const pool = loadLouPool();
  const tap = pool.filter((q) => (q.options?.length ?? 0) > 0 && !EXCLUDED.includes(q.id));

  it("covers every option of every tap question", () => {
    for (const q of tap) for (const o of q.options!) expect(text[q.id]?.[o], `${q.id} / ${o}`).toBeTruthy();
  });
  it("every sentence starts 'You told me' and passes the wording filter", () => {
    for (const [id, m] of Object.entries(text)) for (const [o, s] of Object.entries(m)) {
      expect(s.startsWith("You told me"), `${id}/${o}`).toBe(true);
      expect(wordingProblems(s), `${id}/${o}: ${s}`).toEqual([]);
    }
  });
  it("never mentions health (E54)", () => {
    for (const m of Object.values(text)) for (const s of Object.values(m)) expect(/\b(health|sick|illness|symptoms?)\b/i.test(s)).toBe(false);
  });
  it("returns the sentence for one answer", () => {
    expect(readBackSentence("r05", ["worse"])).toBe("You told me it has gotten worse since you first noticed it.");
  });
  it("joins several taps on a multi question into one sentence per tap", () => {
    expect(readBackSentence("r06", ["A leak", "A storm"])).toHaveLength(2);
  });
  it("fails closed on an unknown question or answer", () => {
    expect(() => readBackSentence("zzz", ["x"])).toThrow(/Unknown/);
    expect(() => readBackSentence("r05", ["sideways"])).toThrow(/Unknown/);
  });
});

describe("joining several taps into one point", () => {
  it("keeps one 'You told me' and joins the rest with semicolons", () => {
    const j = joinSentences(["You told me you got the inspection because of a smell.", "You told me you got the inspection because of a stain."]);
    expect(j).toBe("You told me you got the inspection because of a smell; you got the inspection because of a stain.");
  });
  it("leaves a single sentence alone", () => {
    expect(joinSentences(["You told me it has gotten worse."])).toBe("You told me it has gotten worse.");
  });
});
