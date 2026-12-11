import { describe, expect, it } from "vitest";
import { loadLouSettings } from "../../src/lou/settings.js";
import { quoteFee } from "../../src/lou/pricing.js";
import { FakePayments } from "../../src/lou/pricing.js";

const S = loadLouSettings();

describe("fee quote (E06)", () => {
  it("is the flat fee up to the page threshold", () => {
    expect(quoteFee(150, S)).toEqual({ total_cents: 3900, extra_pages: 0 });
    expect(quoteFee(1, S).total_cents).toBe(3900);
  });
  it("adds the per-page charge past the threshold (219 pages is $56.94)", () => {
    expect(quoteFee(219, S)).toEqual({ total_cents: 5694, extra_pages: 69 });
  });
  it("refuses a report over the page ceiling or with no pages", () => {
    expect(() => quoteFee(501, S)).toThrow(/ceiling/);
    expect(() => quoteFee(0, S)).toThrow(/pages/i);
    expect(() => quoteFee(10.5, S)).toThrow(/pages/i);
  });
});

describe("fake payments (test mode only)", () => {
  it("records a charge and a refund, and refuses to refund more than was charged", async () => {
    const p = new FakePayments();
    const ch = await p.charge({ case_id: "c1", cents: 3900, reason: "review" });
    await p.refund({ charge_id: ch.id, cents: 3900 });
    await expect(p.refund({ charge_id: ch.id, cents: 1 })).rejects.toThrow(/more than/);
    expect(p.log.map((l) => l.type)).toEqual(["charge", "refund"]);
  });
  it("rejects a zero or negative charge", async () => {
    await expect(new FakePayments().charge({ case_id: "c1", cents: 0, reason: "review" })).rejects.toThrow(/amount/);
  });
});
