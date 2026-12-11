import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { loadLouSettings } from "../../src/lou/settings.js";

const shipped = resolve(import.meta.dirname, "../../../../data/rules/lou_settings.json");
const good = () => JSON.parse(readFileSync(shipped, "utf8")) as Record<string, unknown>;
const tmpWith = (obj: unknown) => {
  const p = join(mkdtempSync(join(tmpdir(), "lou-set-")), "lou_settings.json");
  writeFileSync(p, JSON.stringify(obj));
  return p;
};

describe("lou settings (SET-001)", () => {
  it("loads the shipped file with the spec values", () => {
    const s = loadLouSettings();
    expect(s).toEqual({
      delivery_estimate_hours: 2,
      wait_window_days: 30,
      link_window_days: 30,
      reminder_days: [3, 10, 25],
      reopen_fee_cents: 900,
      reopen_window_days: 30,
      top_questions_count: 5,
      review_questions_max: 25,
      report_question_caps: { quick: 3, ten: 6, take_your_time: 10 },
      complexity_follow_up_threshold: 8,
      many_gaps_threshold: 10,
      extra_page_threshold: 150,
      extra_page_cents: 26,
      retention_days: 730,
      checkin_days_after_delivery: 7,
      late_notice_lead_minutes: 15,
      base_fee_cents: 3900,
      page_ceiling: 500,
    });
  });

  it("rejects a missing many_gaps_threshold, naming it", () => {
    const o = good();
    delete o.many_gaps_threshold;
    expect(() => loadLouSettings(tmpWith(o))).toThrow(/many_gaps_threshold/);
  });

  it("rejects a missing key, naming it", () => {
    const o = good();
    delete o.reopen_fee_cents;
    expect(() => loadLouSettings(tmpWith(o))).toThrow(/reopen_fee_cents/);
  });

  it.each([["30", "wait_window_days"], [30.5, "retention_days"], [-1, "extra_page_cents"]])(
    "rejects a string, fraction or negative value (%s for %s)",
    (value, key) => {
      const o = good();
      o[key as string] = value;
      expect(() => loadLouSettings(tmpWith(o))).toThrow(new RegExp(key as string));
    },
  );

  it("rejects reminder_days that are not increasing or run past the wait window", () => {
    const a = good(); a.reminder_days = [10, 3, 25];
    expect(() => loadLouSettings(tmpWith(a))).toThrow(/reminder_days/);
    const b = good(); b.reminder_days = [3, 10, 31];
    expect(() => loadLouSettings(tmpWith(b))).toThrow(/reminder_days/);
  });

  it("rejects caps with a missing tier", () => {
    const o = good(); o.report_question_caps = { quick: 3, ten: 6 };
    expect(() => loadLouSettings(tmpWith(o))).toThrow(/report_question_caps/);
  });

  it("keeps the spec numbers out of the lou source (loaded from data only)", () => {
    const dir = resolve(import.meta.dirname, "../../src/lou");
    for (const f of readdirSync(dir).filter((n) => n.endsWith(".ts") && n !== "settings.ts")) {
      const src = readFileSync(join(dir, f), "utf8");
      for (const n of ["900", "150", "730"]) expect(src, `${f} has a hard-coded ${n}`).not.toMatch(new RegExp(`\\b${n}\\b`));
    }
  });
});
