import { describe, expect, it } from "vitest";
import { wordingProblems } from "../../src/integrity.js";
import { CLOSE_TEXT, COMPLEXITY_PAUSE_TEXT, GREETING, deliveryEstimateText, loadEmails, loadWarmLines, pickWarmLine } from "../../src/lou/copy.js";
import { loadLouSettings } from "../../src/lou/settings.js";

describe("fixed Lou copy (CNV-001, STA-001, DLV-001)", () => {
  it("uses the approved greeting word for word", () => {
    expect(GREETING).toBe("Hi, I'm Lou, a computer program that reads your report. Thanks for letting me help you with this. I'd like to hear your side too. Skip anything you'd rather not answer.");
  });
  it("uses the approved close text and pause text", () => {
    expect(CLOSE_TEXT).toBe("I'm still looking it over. Thank you, and I'll send it over when I'm finished.");
    expect(COMPLEXITY_PAUSE_TEXT).toBe("Can you give me a few more minutes, or would you rather finish later by link?");
  });
  it("builds the delivery estimate from the setting", () => {
    expect(deliveryEstimateText(loadLouSettings())).toBe("Your review is emailed within about 2 hours after you finish Lou's questions.");
    expect(deliveryEstimateText({ ...loadLouSettings(), delivery_estimate_hours: 1 })).toContain("about 1 hour ");
  });
  it("every customer sentence passes the wording filter (CNV-006)", () => {
    const all = [GREETING, CLOSE_TEXT, COMPLEXITY_PAUSE_TEXT, ...loadWarmLines().map((w) => w.line), ...Object.values(loadEmails()).flatMap((e) => [e.subject, e.body])];
    for (const t of all) expect(wordingProblems(t), t).toEqual([]);
  });
  it("delivery states the closing date and the reopen fee; link emails carry a button", () => {
    const e = loadEmails();
    expect(e.delivery.body).toContain("{closing_date}");
    expect(e.delivery.body).toContain("{reopen_fee}");
    for (const k of ["delivery", "reminder_3", "reminder_10", "reminder_25", "limited_review", "updated_review", "failure_refund"]) expect(e[k as keyof typeof e].body, k).toMatch(/\[[^\]]+\]/);
  });
  it("warm lines: picks one by event, never repeats, never speaks to the inspector or health", () => {
    expect(pickWarmLine(["buying"], [])).toBe("Buying a home has a lot of moving parts. It's smart to look closely.");
    expect(pickWarmLine(["buying"], ["buying"])).toBeNull();
    expect(pickWarmLine(["unknown_event"], [])).toBeNull();
    for (const w of loadWarmLines()) expect(w.line).not.toMatch(/inspector|health|sick|safe|sorry|worry|good news|bad news/i);
  });
});
