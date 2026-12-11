import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { wordingProblems } from "../../src/integrity.js";
import { DOCTOR_LINE, HEALTH_STATEMENT_QUESTION } from "../../src/lou/layout.js";
import { loadLouPool } from "../../src/lou/pool.js";
import { loadLouSettings } from "../../src/lou/settings.js";
import type { TimeChoice } from "../../src/lou/tiers.js";
import type { ReportInput } from "../../src/lou/engine.js";
import { FakeEmail, LouService, MemoryStore } from "../../src/lou/service.js";

interface Scenario { id: string; description: string; report: ReportInput; time_choice: TimeChoice; answers: [string, string[]][]; confirm_all: boolean; end: string }
const scenarios = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../../../data/synthetic/lou_scenarios.json"), "utf8")) as Scenario[];
const S = loadLouSettings();
const pool = loadLouPool();
const T0 = "2026-12-10T12:00:00Z";
const plus = (d: number) => new Date(Date.parse(T0) + d * 86_400_000).toISOString();

async function run(sc: Scenario) {
  let now = T0;
  const email = new FakeEmail();
  const store = new MemoryStore();
  const svc = new LouService({ store, email, pool, settings: S, now: () => now });
  await svc.open({ id: sc.id, name: "Synthetic", email: "synthetic@example.test", report: sc.report });
  await svc.chooseTime(sc.id, sc.time_choice);
  for (const [q, picks] of sc.answers) await svc.answer(sc.id, q, picks);
  if (sc.end === "limited_delivered") {
    await svc.leaveEarly(sc.id);
    for (const d of [3, 10, 25, 31]) { now = plus(d); await svc.runTimer(); }
    return { c: (await store.get(sc.id))!, email, svc };
  }
  if (sc.end === "delivered_after_return") { await svc.leaveEarly(sc.id); await svc.resume(sc.id); }
  const c0 = (await store.get(sc.id))!;
  if (sc.confirm_all) for (const p of c0.points) await svc.confirm(sc.id, p.id);
  await svc.finish(sc.id);
  await svc.markDelivered(sc.id);
  return { c: (await store.get(sc.id))!, email, svc };
}

describe("synthetic homeowner scenarios", () => {
  for (const sc of scenarios) {
    it(`${sc.id}: ${sc.description}`, async () => {
      const { c, email } = await run(sc);
      expect(["delivered", "limited_delivered"]).toContain(c.stage);
      if (sc.end === "limited_delivered") {
        expect(email.sent.map((m) => m.kind)).toContain("limited_review");
        return;
      }
      const sections = Object.fromEntries(c.review!.sections.map((s) => [s.id, s]));
      const top = sections.top_questions!.items;
      const more = sections.more_questions!.items;
      expect(top.length).toBeLessThanOrEqual(S.top_questions_count);
      expect(top.length + more.length).toBeLessThanOrEqual(S.review_questions_max);
      for (const s of c.review!.sections) for (const it of s.items) {
        expect(wordingProblems(it.text), it.text).toEqual([]);
        if (it.why) expect(wordingProblems(it.why), it.why).toEqual([]);
      }
      const note = sections.inspector_note!.items.map((i) => i.id);
      expect(note.includes("standing_credentials")).toBe(!sc.report.facts.states_credentials);
      expect(note.includes("standing_basis")).toBe(!sc.report.facts.states_basis);
      expect(note.includes("standing_medical")).toBe(sc.report.facts.mentions_medical);
      const health = sections.inspector_note!.items.filter((i) => i.id.startsWith("health_statement"));
      expect(health.length).toBe(sc.report.facts.health_statements.length);
      for (const h of health) { expect(h.text).toBe(HEALTH_STATEMENT_QUESTION); expect(h.note).toBe(DOCTOR_LINE); }
      const told = sections.what_you_told_me!.items.map((i) => i.id);
      for (const id of told) expect(c.points.find((p) => p.id === id)?.status).toBe("confirmed");
      expect(JSON.stringify(c.review)).not.toMatch(/typed text/i);
    });
  }
});
