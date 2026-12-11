import { describe, expect, it } from "vitest";
import { loadLouPool } from "../../src/lou/pool.js";
import { loadLouSettings } from "../../src/lou/settings.js";
import * as E from "../../src/lou/engine.js";

const S = loadLouSettings();
const pool = loadLouPool();
const T0 = "2026-12-10T12:00:00Z";
const hours = (iso: string, h: number) => new Date(Date.parse(iso) + h * 3_600_000).toISOString();
const days = (iso: string, d: number) => hours(iso, d * 24);
const report: E.ReportInput = {
  gaps: [
    { id: "g1", text: "Why were the attic readings not recorded?", why: "The report lists no attic readings.", tags: ["tools_used"], importance: 9 },
    { id: "g2", text: "Which rooms were not reached?", why: "Access limits are not listed.", tags: ["access_limits"], importance: 7 },
  ],
  facts: { states_credentials: false, states_basis: true, mentions_medical: false, health_statements: [] },
};
const open = () => E.openCase({ id: "c1", name: "Pat", email: "pat@example.test", paid_at: T0, report }, S);

describe("homeowner case engine", () => {
  it("opens a case as paid with a delivery estimate", () => {
    const c = open();
    expect(c.stage).toBe("paid");
    expect(E.status(c)).toBe("Received");
    expect(c.estimate_due_at).toBe(hours(T0, S.delivery_estimate_hours));
  });
  it("first answer moves the case to questioning and stores a read-back point for a tap answer", () => {
    let c = open();
    c = E.recordTime(c, "ten");
    c = E.recordAnswer(c, "r05", ["worse"], pool, S).case;
    expect(c.stage).toBe("questioning");
    expect(c.points.find((p) => p.id === "r05")?.text).toMatch(/^You told me/);
  });
  it("typed text is kept verbatim and never becomes a read-back point (E25)", () => {
    let c = E.recordTime(open(), "ten");
    c = E.recordAnswer(c, "s02", ["my own words here"], pool, S).case;
    expect(c.session.answers.s02).toEqual(["my own words here"]);
    expect(c.points.some((p) => p.id === "s02")).toBe(false);
  });
  it("rejects an unknown question or an option the question does not offer", () => {
    const c = E.recordTime(open(), "ten");
    expect(() => E.recordAnswer(c, "zzz", ["x"], pool, S)).toThrow(/Unknown/);
    expect(() => E.recordAnswer(c, "r05", ["sideways"], pool, S)).toThrow(/Unknown/);
  });
  it("a single-choice question refuses two picks", () => {
    const c = E.recordTime(open(), "ten");
    expect(() => E.recordAnswer(c, "r05", ["worse", "same"], pool, S)).toThrow(/one/);
  });
  it("leaving early starts the clock; resuming stops it", () => {
    let c = E.recordTime(open(), "quick");
    c = E.recordAnswer(c, "r05", ["same"], pool, S).case;
    c = E.leaveEarly(c, hours(T0, 1));
    expect(c.stage).toBe("left_early");
    expect(E.status(c)).toBe("Waiting on you");
    c = E.resume(c);
    expect(c.stage).toBe("questioning");
    expect(c.left_early_at).toBeNull();
  });
  it("reminders go out on day 3, only once, then the limited review at day 30", () => {
    let c = E.recordTime(open(), "quick");
    c = E.leaveEarly(E.recordAnswer(c, "r05", ["same"], pool, S).case, T0);
    const sent: string[] = [];
    const send = (k: string) => { sent.push(k); };
    c = E.tick(c, days(T0, 3), S, send);
    c = E.tick(c, days(T0, 3), S, send);
    expect(sent).toEqual(["reminder_3"]);
    c = E.tick(c, days(T0, 30), S, send);
    expect(sent).toContain("limited_review");
    expect(c.stage).toBe("limited_delivered");
  });
  it("full path: answers, finish, review built, delivered, delivery email sent once", () => {
    let c = E.recordTime(open(), "ten");
    c = E.recordAnswer(c, "r05", ["worse"], pool, S).case;
    c = E.confirmReadBack(c, "r05");
    c = E.finishCore(c);
    expect(c.stage).toBe("core_done");
    c = E.buildReview(c, S);
    expect(c.stage).toBe("review_ready");
    expect(c.review).not.toBeNull();
    const told = c.review!.sections.find((s) => s.id === "what_you_told_me")!;
    expect(told.items.map((i) => i.id)).toEqual(["r05"]);
    const sent: string[] = [];
    c = E.tick(c, hours(T0, 1), S, (k) => { sent.push(k); });
    c = E.tick(c, hours(T0, 1), S, (k) => { sent.push(k); });
    expect(sent).toEqual(["delivery"]);
    c = E.deliver(c, hours(T0, 1));
    expect(E.status(c)).toBe("Ready");
  });
  it("an unconfirmed point stays out of 'what you told me'", () => {
    let c = E.recordTime(open(), "ten");
    c = E.recordAnswer(c, "r05", ["worse"], pool, S).case;
    c = E.buildReview(E.finishCore(c), S);
    expect(c.review!.sections.find((s) => s.id === "what_you_told_me")!.items).toEqual([]);
  });
  it("shows the pause once when follow-ups pass the threshold", () => {
    const tight = { ...S, complexity_follow_up_threshold: 0 };
    let c = E.recordTime(open(), "take_your_time");
    const opener = pool.find((q) => (q.opens ?? []).length > 0)!;
    const r1 = E.recordAnswer(c, opener.id, [opener.options![0]!], pool, tight);
    c = r1.case;
    const followUp = pool.find((q) => opener.opens!.includes(q.id))!;
    const r2 = E.recordAnswer(c, followUp.id, followUp.options?.[0] ? [followUp.options[0]] : ["text"], pool, tight);
    expect(r2.pause).toBe(true);
    const r3 = E.recordAnswer(r2.case, "r05", ["same"], pool, tight);
    expect(r3.pause).toBe(false);
  });
  it("invalid stage jumps fail closed", () => {
    expect(() => E.deliver(open(), T0)).toThrow(/cannot go/);
  });
  it("reopen after delivery is free inside the window and costs the fee after it", () => {
    expect(E.reopenQuoteFor({ ...open(), delivered_at: T0 }, days(T0, 5), S)).toEqual({ free: true, fee_cents: 0 });
    expect(E.reopenQuoteFor({ ...open(), delivered_at: T0 }, days(T0, 40), S).fee_cents).toBe(900);
  });
});

describe("preferences and notes", () => {
  it("unsubscribing stops reminders but the limited review still goes out", () => {
    let c = E.recordTime(open(), "quick");
    c = E.leaveEarly(E.recordAnswer(c, "r05", ["same"], pool, S).case, T0);
    c = E.unsubscribe(c);
    const sent: string[] = [];
    c = E.tick(c, days(T0, 3), S, (k) => { sent.push(k); });
    c = E.tick(c, days(T0, 30), S, (k) => { sent.push(k); });
    expect(sent).toEqual(["limited_review"]);
  });
  it("the check-in tick sends the check-in email 7 days after delivery, once", () => {
    let c = E.recordTime(open(), "ten");
    c = E.buildReview(E.finishCore(E.recordAnswer(c, "r05", ["same"], pool, S).case), S);
    c = E.deliver(c, T0);
    c = E.tickCheckin(c);
    const sent: string[] = [];
    c = E.tick(c, days(T0, 6), S, (k) => { sent.push(k); });
    c = E.tick(c, days(T0, 8), S, (k) => { sent.push(k); });
    c = E.tick(c, days(T0, 9), S, (k) => { sent.push(k); });
    expect(sent.filter((k) => k === "check_in")).toEqual(["check_in"]);
  });
  it("saves a typed note word for word and replies with the fixed thank-you", () => {
    let c = open();
    const r = E.addFeedbackNote(c, { finding_id: "g1", text: "I think the attic was checked." }, T0);
    expect(r.case.notes).toEqual([{ finding_id: "g1", text: "I think the attic was checked.", at: T0, source: "typed" }]);
    expect(r.reply).toMatch(/Thank you for telling me/);
    expect(() => E.addFeedbackNote(c, { finding_id: "g1", text: "  " }, T0)).toThrow(/empty/);
  });
});

describe("input limits and reopening a case id", () => {
  it("typed answers are limited to 2000 characters", () => {
    const c = E.recordTime(open(), "ten");
    expect(() => E.recordAnswer(c, "s02", ["x".repeat(2001)], pool, S)).toThrow(/2000/);
    expect(() => E.recordAnswer(c, "s02", ["x".repeat(2000)], pool, S)).not.toThrow();
  });
});
