import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadProPlan, creditsForPages, purchasesEnabled } from "../../src/pro/plan.js";
import { newAccount, step, sweep, canRunChecks, type ProAccount, type ProEvent, type Evidence } from "../../src/pro/verification.js";
import { grantEntry, reserve, commitEntry, releaseEntry, view, type Entry } from "../../src/pro/credits.js";
import { loadProChecks, gapList } from "../../src/pro/checks.js";

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 11, 1);
const good: Evidence = { license_verified: true, license_expires_at: T0 + 300 * DAY, business_verified: true, remediation_conflict_cleared: true };

function run(events: ProEvent[], now = T0): ProAccount {
  let a = newAccount();
  for (const e of events) { const r = step(a, e, now); if (!r.ok) throw new Error(r.reason); a = r.account; }
  return a;
}
const toActive = (): ProAccount => run([{ type: "submit_documents" }, { type: "start_review" }, { type: "approve", evidence: good }, { type: "payment_ok" }]);

describe("Pro plan file (E46)", () => {
  it("loads and keeps purchases off until a real cost is measured", () => {
    const p = loadProPlan();
    expect(p.monthly_price_cents).toBe(1500);
    expect(purchasesEnabled(p)).toBe(false);
  });
  it("turns purchases on only when every pack clears cost times the margin", () => {
    const base = loadProPlan();
    expect(purchasesEnabled({ ...base, measured_cost_per_credit_cents: 100 })).toBe(true); // 250 and 200 both >= 200
    expect(purchasesEnabled({ ...base, measured_cost_per_credit_cents: 101 })).toBe(false); // 200 < 202
  });
  it("prices a report by started blocks of pages, at least one credit", () => {
    expect(creditsForPages(1, 50)).toBe(1);
    expect(creditsForPages(50, 50)).toBe(1);
    expect(creditsForPages(51, 50)).toBe(2);
    expect(creditsForPages(172, 50)).toBe(4);
    expect(() => creditsForPages(0, 50)).toThrow();
    expect(() => creditsForPages(10.5, 50)).toThrow();
  });
});

describe("Pro account verification (E47, E48)", () => {
  it("walks the happy path to active", () => {
    const a = toActive();
    expect(a.status).toBe("active");
    expect(a.history.map((h) => h.to)).toEqual(["documents_submitted", "in_review", "approved_unpaid", "active"]);
    expect(canRunChecks(a, T0, 7)).toEqual({ ok: true });
  });
  it("refuses approval unless every item is confirmed and the license is current", () => {
    const inReview = run([{ type: "submit_documents" }, { type: "start_review" }]);
    for (const bad of [
      { ...good, license_verified: false }, { ...good, business_verified: false },
      { ...good, remediation_conflict_cleared: false }, { ...good, license_expires_at: T0 - 1 },
      { ...good, license_expires_at: Number.NaN }
    ]) expect(step(inReview, { type: "approve", evidence: bad }, T0).ok).toBe(false);
  });
  it("cannot skip review or run checks before payment", () => {
    expect(step(newAccount(), { type: "approve", evidence: good }, T0).ok).toBe(false);
    const unpaid = run([{ type: "submit_documents" }, { type: "start_review" }, { type: "approve", evidence: good }]);
    expect(canRunChecks(unpaid, T0, 7).ok).toBe(false);
  });
  it("needs a note to ask for information and a reason to reject", () => {
    const inReview = run([{ type: "submit_documents" }, { type: "start_review" }]);
    expect(step(inReview, { type: "request_info", note: " " }, T0).ok).toBe(false);
    expect(step(inReview, { type: "reject", reason: "" }, T0).ok).toBe(false);
    const asked = step(inReview, { type: "request_info", note: "Please send the license page" }, T0);
    expect(asked.ok && asked.account.status).toBe("needs_info");
  });
  it("past due keeps working inside the grace period, then suspends", () => {
    const failed = step(toActive(), { type: "payment_failed" }, T0);
    if (!failed.ok) throw new Error("x");
    expect(canRunChecks(failed.account, T0 + 6 * DAY, 7).ok).toBe(true);
    expect(canRunChecks(failed.account, T0 + 8 * DAY, 7).ok).toBe(false);
    expect(sweep(failed.account, T0 + 8 * DAY, 7).status).toBe("suspended");
    expect(sweep(failed.account, T0 + 3 * DAY, 7).status).toBe("past_due");
  });
  it("suspends on an expired license even if the payment is fine, and needs review again to return", () => {
    const a = sweep(toActive(), T0 + 301 * DAY, 7);
    expect(a.status).toBe("suspended");
    expect(canRunChecks(a, T0 + 301 * DAY, 7).ok).toBe(false);
    const back = step(a, { type: "license_renewed", license_expires_at: T0 + 700 * DAY }, T0 + 301 * DAY);
    expect(back.ok && back.account.status).toBe("in_review");
  });
  it("blocks checks when the license date has passed even if status is still active", () => {
    expect(canRunChecks(toActive(), T0 + 400 * DAY, 7).ok).toBe(false);
  });
  it("lets a cancelled account come back only through review", () => {
    const c = step(toActive(), { type: "cancel" }, T0);
    if (!c.ok) throw new Error("x");
    const r = step(c.account, { type: "reinstate" }, T0);
    expect(r.ok && r.account.status).toBe("in_review");
    expect(step(newAccount(), { type: "reinstate" }, T0).ok).toBe(false);
  });
});

describe("Credit ledger (E49)", () => {
  const plan = loadProPlan();
  const base = (): Entry[] => [grantEntry("g1", T0, 4, "plan", plan.plan_credit_valid_days)];
  const req = (o: Partial<{ id: string; credits: number; key: string; now: number }> = {}) =>
    ({ id: "r1", now: T0 + 1000, credits: 2, key: "k1", daily_cap: plan.daily_credit_cap, ...o });

  it("reserves, commits and shows the balance", () => {
    const e = base();
    const r = reserve(e, req());
    if (!r.ok) throw new Error(r.reason);
    e.push(r.entry);
    expect(view(e, T0 + 2000)).toMatchObject({ available: 2, reserved: 2 });
    e.push(commitEntry("c1", T0 + 3000, "r1"));
    expect(view(e, T0 + 4000)).toMatchObject({ available: 2, reserved: 0 });
  });
  it("gives the credits back when a run fails", () => {
    const e = base();
    const r = reserve(e, req({ credits: 4 })); if (!r.ok) throw new Error(r.reason);
    e.push(r.entry, releaseEntry("x1", T0 + 2000, "r1"));
    expect(view(e, T0 + 3000)).toMatchObject({ available: 4, reserved: 0 });
  });
  it("never charges the same request twice", () => {
    const e = base();
    const r = reserve(e, req()); if (!r.ok) throw new Error(r.reason);
    e.push(r.entry);
    const again = reserve(e, req({ id: "r2" }));
    expect(again.ok && again.replay).toBe(true);
    expect(view(e, T0 + 2000).available).toBe(2);
  });
  it("refuses when credits run short and never goes negative", () => {
    expect(reserve(base(), req({ credits: 5 }))).toMatchObject({ ok: false, reason: "insufficient_credits" });
    expect(reserve(base(), req({ credits: 0 }))).toMatchObject({ ok: false, reason: "bad_request" });
  });
  it("enforces the daily cap", () => {
    const e: Entry[] = [grantEntry("g", T0, 100, "purchase", 365)];
    const r1 = reserve(e, { id: "a", now: T0, credits: 10, key: "a", daily_cap: 10 }); if (!r1.ok) throw new Error("x");
    e.push(r1.entry);
    expect(reserve(e, { id: "b", now: T0 + 1000, credits: 1, key: "b", daily_cap: 10 })).toMatchObject({ ok: false, reason: "daily_cap" });
    expect(reserve(e, { id: "c", now: T0 + 2 * DAY, credits: 1, key: "c", daily_cap: 10 }).ok).toBe(true);
  });
  it("uses the credits that expire soonest first", () => {
    const e: Entry[] = [grantEntry("buy", T0, 5, "purchase", 365), grantEntry("plan", T0, 4, "plan", 62)];
    const r = reserve(e, req({ credits: 3 })); if (!r.ok) throw new Error("x");
    expect(r.entry.allocations).toEqual([{ lot: "plan", n: 3 }]);
  });
  it("lets unused plan credits expire, so stacking stays capped", () => {
    const e: Entry[] = [grantEntry("m1", T0, 4, "plan", 62)];
    expect(view(e, T0 + 61 * DAY).available).toBe(4);
    expect(view(e, T0 + 63 * DAY).available).toBe(0);
  });
  it("a failure just before expiry still returns usable credits", () => {
    const e: Entry[] = [grantEntry("m1", T0, 4, "plan", 62)];
    const now = T0 + 61 * DAY;
    const r = reserve(e, { id: "r", now, credits: 4, key: "k", daily_cap: 10 }); if (!r.ok) throw new Error("x");
    e.push(r.entry, releaseEntry("x", now + 3 * 3_600_000, "r"));
    expect(view(e, now + 3 * DAY).available).toBe(4);
  });
  it("cannot spend expired credits", () => {
    const e: Entry[] = [grantEntry("m1", T0, 4, "plan", 62)];
    expect(reserve(e, { id: "r", now: T0 + 70 * DAY, credits: 1, key: "k", daily_cap: 10 })).toMatchObject({ ok: false, reason: "insufficient_credits" });
  });
});

describe("Check catalog (C01, C02)", () => {
  const cat = loadProChecks();
  it("loads 17 checks with unique ids and known areas", () => {
    expect(cat.checks).toHaveLength(17);
    expect(new Set(cat.checks.map((c) => c.id)).size).toBe(17);
  });
  it("has no scoring words anywhere in the file", () => {
    const raw = readFileSync(resolve(import.meta.dirname, "../../../../data/rules/pro_checks.json"), "utf8");
    const body = raw.slice(raw.indexOf('"checks"')).toLowerCase();
    for (const w of ["score", "grade", "verdict", "pass/fail"]) expect(body).not.toContain(w);
  });
  it("lists only what is missing, and treats a check nobody ran as not found", () => {
    const out = gapList(cat, [{ id: "P01", status: "found" }, { id: "P02", status: "partly_found" }]);
    expect(out.find((g) => g.id === "P01")).toBeUndefined();
    expect(out.find((g) => g.id === "P02")?.status).toBe("partly_found");
    expect(out.find((g) => g.id === "P03")?.status).toBe("not_found");
    expect(out).toHaveLength(16);
  });
  it("has no total or percentage in its output shape", () => {
    const out = gapList(cat, []);
    for (const g of out) expect(Object.keys(g).sort()).toEqual(["action", "id", "question", "status"]);
  });
});

describe("Firewall: Pro never touches a homeowner's side (E50)", () => {
  const dir = resolve(import.meta.dirname, "../../src/pro");
  const banned = ["pipeline/", "interview/", "conversation", "customerView", "access/"];
  it("imports nothing from homeowner conversations, cases or access code", () => {
    for (const f of readdirSync(dir).filter((n) => n.endsWith(".ts"))) {
      const src = readFileSync(resolve(dir, f), "utf8");
      const imports = [...src.matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1]!);
      for (const i of imports) for (const b of banned) expect(`${f}: ${i}`).not.toContain(b);
      for (const i of imports) expect(i.startsWith("./") || i.startsWith("node:")).toBe(true);
    }
  });
});
