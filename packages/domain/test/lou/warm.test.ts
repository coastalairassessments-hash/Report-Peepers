import { describe, expect, it } from "vitest";
import { loadLouPool } from "../../src/lou/pool.js";
import { loadLouSettings } from "../../src/lou/settings.js";
import { loadWarmLines } from "../../src/lou/copy.js";
import { loadWarmTriggers, warmEventsFor } from "../../src/lou/warm.js";
import * as E from "../../src/lou/engine.js";

const S = loadLouSettings();
const pool = loadLouPool();
const T0 = "2026-12-10T12:00:00Z";
const report = { gaps: [], facts: { states_credentials: true, states_basis: true, mentions_medical: false, health_statements: [] } };
const open = () => E.openCase({ id: "w", name: "W", email: "w@example.test", paid_at: T0, report }, S);

describe("warm-line triggers (Q9)", () => {
  const triggers = loadWarmTriggers();
  it("every trigger names a real question, a real answer and a real warm-line event", () => {
    const events = loadWarmLines().map((l) => l.event);
    for (const t of triggers) {
      const q = pool.find((p) => p.id === t.question);
      expect(q, t.question).toBeDefined();
      expect(q!.options, `${t.question}/${t.answer}`).toContain(t.answer);
      expect(events, t.event).toContain(t.event);
    }
  });
  it("maps taps to events", () => {
    expect(warmEventsFor("r01", ["A smell", "Buying"], triggers)).toEqual(["buying"]);
    expect(warmEventsFor("s00c", ["A few minutes (about 5)"], triggers)).toEqual(["short_on_time"]);
    expect(warmEventsFor("r05", ["worse"], triggers)).toEqual([]);
  });
  it("never reacts to typed text", () => {
    expect(warmEventsFor("s02", ["I am buying a home"], triggers)).toEqual([]);
  });
});

describe("warm lines in the engine", () => {
  it("returns a warm line once per event", () => {
    let c = E.recordTime(open(), "ten");
    const r1 = E.recordAnswer(c, "r01", ["Buying"], pool, S);
    expect(r1.warm).toMatch(/Buying a home/);
    const r2 = E.recordAnswer(r1.case, "r01", ["Buying"], pool, S);
    expect(r2.warm).toBeNull();
  });
  it("returns the fix-this line when a read-back point is fixed", () => {
    let c = E.recordTime(open(), "ten");
    c = E.recordAnswer(c, "r05", ["worse"], pool, S).case;
    const r = E.fixReadBack(c, "r05");
    expect(r.warm).toMatch(/Thanks for catching that/);
  });
});
