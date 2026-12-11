import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { loadLouPool, questionsForTier } from "../../src/lou/pool.js";

const fixture = resolve(import.meta.dirname, "fixtures/pool_small.json");
const base = () => JSON.parse(readFileSync(fixture, "utf8")) as Record<string, any>[];
const tmpWith = (obj: unknown) => {
  const p = join(mkdtempSync(join(tmpdir(), "lou-pool-")), "lou_pool.json");
  writeFileSync(p, JSON.stringify(obj));
  return p;
};
const withChange = (fn: (q: Record<string, any>[]) => void) => {
  const q = base();
  fn(q);
  return tmpWith(q);
};

describe("lou question pool (TIM-002)", () => {
  it("loads a valid pool", () => {
    expect(loadLouPool(fixture)).toHaveLength(6);
  });

  it("rejects duplicate ids", () => {
    expect(() => loadLouPool(withChange((q) => { q[2]!.id = "a01"; }))).toThrow(/duplicate id a01/);
  });

  it("rejects an unknown area", () => {
    expect(() => loadLouPool(withChange((q) => { q[1]!.area = "nowhere"; }))).toThrow(/area/);
  });

  it("rejects an opens id that does not exist", () => {
    expect(() => loadLouPool(withChange((q) => { q[1]!.opens = ["zz99"]; }))).toThrow(/opens.*zz99/);
  });

  it("rejects a tap question with no options", () => {
    expect(() => loadLouPool(withChange((q) => { q[3]!.options = []; }))).toThrow(/options/);
  });

  it.each([-1, 4, 1.5])("rejects tier %s", (tier) => {
    expect(() => loadLouPool(withChange((q) => { q[0]!.tier = tier; }))).toThrow(/tier/);
  });

  it("rejects a kind other than tap or typed", () => {
    expect(() => loadLouPool(withChange((q) => { q[0]!.kind = "voice"; }))).toThrow(/kind/);
  });

  it("rejects a learns tag with spaces, capitals or a name-like free text", () => {
    expect(() => loadLouPool(withChange((q) => { q[1]!.learns = ["Mr Smith said so"]; }))).toThrow(/learns/);
  });

  it("rejects a health question (E54) but allows ordinary words like will and still", () => {
    expect(() => loadLouPool(withChange((q) => { q[3]!.text = "Has anyone at home felt sick?"; }))).toThrow(/health/);
    expect(() => loadLouPool(withChange((q) => { q[3]!.text = "Will the work still be finished?"; }))).not.toThrow();
    expect(() => loadLouPool(withChange((q) => { q[3]!.text = 'Did the inspector say "I\'m not a doctor" about their limits?'; }))).not.toThrow();
  });

  it("questionsForTier keeps tiers at or below the asked tier, in area then order", () => {
    const pool = loadLouPool(fixture);
    const ids = questionsForTier(pool, 1).map((q) => q.id);
    expect(ids).toEqual(["s00a", "a01", "a01a"]);
    expect(questionsForTier(pool, 3)).toHaveLength(6);
  });

  it("the shipped pool loads, has no r17, and together with the pending list covers all 123 kept questions", () => {
    const pool = loadLouPool();
    const pending = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../../../data/rules/lou_pool.pending.json"), "utf8")) as { id: string }[];
    const ids = new Set(pool.map((q) => q.id));
    expect(ids.has("r17")).toBe(false);
    expect(pending.some((p) => p.id === "r17")).toBe(false);
    expect(pending.every((p) => !ids.has(p.id))).toBe(true);
    expect(pool.length + pending.length).toBe(123);
  });

  it("allows multi only on a tap question with at least two options", () => {
    expect(() => loadLouPool(withChange((q) => { q[3]!.multi = true; }))).not.toThrow();
    expect(() => loadLouPool(withChange((q) => { q[2]!.multi = true; }))).toThrow(/multi/);
    expect(() => loadLouPool(withChange((q) => { q[0]!.multi = true; }))).toThrow(/multi/);
  });

  it("the shipped pool leaves only the two questions whose choices come from the case", () => {
    const pending = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../../../data/rules/lou_pool.pending.json"), "utf8")) as { id: string }[];
    expect(pending.map((p) => p.id).sort()).toEqual(["a02", "m01"]);
  });
});

describe("what-we-learn tags (Q11)", () => {
  const SKIP = ["s00a", "s00b", "s00c", "w19"];
  it("every shipped question has at least one category tag, except greeting, mood, time and closing", () => {
    for (const q of loadLouPool()) if (!SKIP.includes(q.id)) expect(q.learns.length, q.id).toBeGreaterThan(0);
  });
});

describe("opens_when", () => {
  it("rejects an opens_when answer the opener does not offer", () => {
    expect(() => loadLouPool(withChange((q) => { q[0]!.opens_when = ["maybe"]; }))).toThrow(/opens_when/);
  });
});
