import { describe, expect, it } from "vitest";
import { dueEmails, markSent, reopenQuote, type CaseClock } from "../../src/lou/schedule.js";
import { loadLouSettings } from "../../src/lou/settings.js";

const S = loadLouSettings();
const day = (n: number, h = 0) => new Date(Date.UTC(2026, 0, 1 + n, h)).toISOString();
const left = (over: Partial<CaseClock> = {}): CaseClock => ({
  stage: "left_early", left_early_at: day(0), core_done: false, unsubscribed: false, delivered_at: null, estimate_due_at: null, checkin_ticked: false, sent: [], ...over,
});

describe("timers and emails (DLV-001 to DLV-008)", () => {
  it("reminders go out on days 3, 10 and 25, each once", () => {
    let c = left();
    expect(dueEmails(c, day(2), S)).toEqual([]);
    expect(dueEmails(c, day(3), S)).toEqual(["reminder_3"]);
    c = markSent(c, "reminder_3");
    expect(dueEmails(c, day(3, 6), S)).toEqual([]);
    expect(dueEmails(c, day(10), S)).toEqual(["reminder_10"]);
    c = markSent(markSent(c, "reminder_10"), "reminder_25");
    expect(dueEmails(c, day(26), S)).toEqual([]);
  });
  it("a late timer sends only the latest reminder, not a burst", () => {
    expect(dueEmails(left(), day(12), S)).toEqual(["reminder_10"]);
  });
  it("reminders stop after finish or unsubscribe", () => {
    expect(dueEmails(left({ core_done: true }), day(10), S)).toEqual([]);
    expect(dueEmails(left({ unsubscribed: true }), day(10), S)).toEqual([]);
  });
  it("day 30 sends the limited review exactly once", () => {
    let c = left({ sent: ["reminder_3", "reminder_10", "reminder_25"] });
    expect(dueEmails(c, day(29), S)).toEqual([]);
    expect(dueEmails(c, day(30), S)).toEqual(["limited_review"]);
    c = markSent(c, "limited_review");
    expect(dueEmails(c, day(31), S)).toEqual([]);
  });
  it("a client who finishes on day 29 is delivered normally, with no limited review", () => {
    const c = left({ stage: "review_ready", core_done: true });
    expect(dueEmails(c, day(30), S)).toEqual(["delivery"]);
  });
  it("a replayed timer never sends a duplicate email", () => {
    const c = markSent(left({ stage: "review_ready", core_done: true }), "delivery");
    expect(dueEmails(c, day(1), S)).toEqual([]);
    expect(dueEmails(c, day(1), S)).toEqual([]);
  });
  it("sends the late notice before the promised time passes, once", () => {
    const due = day(5, 12);
    const c = left({ stage: "core_done", left_early_at: null, estimate_due_at: due });
    expect(dueEmails(c, day(5, 10), S)).toEqual([]);
    expect(dueEmails(c, new Date(Date.parse(due) - 5 * 60_000).toISOString(), S)).toEqual(["late_notice"]);
    expect(dueEmails(markSent(c, "late_notice"), due, S)).toEqual([]);
  });
  it("the check-in goes only to clients who ticked, 7 days after delivery, once", () => {
    const c = left({ stage: "delivered", left_early_at: null, delivered_at: day(0), checkin_ticked: true });
    expect(dueEmails(c, day(6), S)).toEqual([]);
    expect(dueEmails(c, day(7), S)).toEqual(["check_in"]);
    expect(dueEmails({ ...c, checkin_ticked: false }, day(7), S)).toEqual([]);
    expect(dueEmails(markSent(c, "check_in"), day(8), S)).toEqual([]);
  });
  it("the reopen fee applies only after the 30-day window", () => {
    expect(reopenQuote(day(0), day(30), S)).toEqual({ free: true, fee_cents: 0 });
    expect(reopenQuote(day(0), day(31), S)).toEqual({ free: false, fee_cents: 900 });
  });
  it("refuses an email kind it does not know", () => {
    expect(() => markSent(left(), "spam" as never)).toThrow(/email/);
  });
});
