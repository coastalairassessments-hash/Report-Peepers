import { describe, expect, it } from "vitest";
import { openCase, type LouCase } from "../../../src/lou/engine.js";
import { loadLouSettings } from "../../../src/lou/settings.js";
import type { CaseStore } from "../../../src/lou/service.js";

const S = loadLouSettings();
const T0 = "2026-12-10T12:00:00.000Z";
const report = { gaps: [{ id: "g1", text: "Why no attic readings?", why: "None listed.", tags: ["tools_used"], importance: 5 }], facts: { states_credentials: true, states_basis: true, mentions_medical: false, health_statements: ["A statement."] } };
export const sample = (id: string, over: Partial<LouCase> = {}): LouCase => ({
  ...openCase({ id, name: "Pat O'Neil", email: `${id}@example.test`, paid_at: T0, report }, S),
  ...over,
});

/** Every CaseStore must pass these. Run against MemoryStore and PgCaseStore. */
export function storeContract(name: string, make: () => Promise<CaseStore> | CaseStore) {
  describe(`CaseStore contract: ${name}`, () => {
    it("round-trips a case exactly, including awkward text", async () => {
      const s = await make();
      const c = sample("a", { name: "Zoë \"Z\" O'Neil; DROP TABLE lou_cases;--", session: { time_choice: "ten", answers: { s02: ["line1\nline2 \u{1F600}"] } }, sent: ["reminder_3"], notes: [{ finding_id: "g1", text: "it's \"fine\"", at: T0, source: "typed" }] });
      await s.put(c);
      expect(await s.get("a")).toEqual(c);
    });
    it("returns undefined for an unknown id", async () => { expect(await (await make()).get("nope")).toBeUndefined(); });
    it("put twice updates the same row", async () => {
      const s = await make();
      await s.put(sample("b"));
      await s.put(sample("b", { stage: "questioning" }));
      expect((await s.all()).filter((c) => c.id === "b")).toHaveLength(1);
      expect((await s.get("b"))!.stage).toBe("questioning");
    });
    it("all returns every case", async () => {
      const s = await make();
      await s.put(sample("c1")); await s.put(sample("c2"));
      expect((await s.all()).map((c) => c.id).sort()).toEqual(["c1", "c2"]);
    });
    it("delete removes a case and ignores an unknown id", async () => {
      const s = await make();
      await s.put(sample("d"));
      await s.delete("d"); await s.delete("never-existed");
      expect(await s.get("d")).toBeUndefined();
    });
    it("keeps nullable fields null", async () => {
      const s = await make();
      await s.put(sample("e"));
      const c = (await s.get("e"))!;
      expect([c.left_early_at, c.delivered_at, c.review]).toEqual([null, null, null]);
    });
  });
}
