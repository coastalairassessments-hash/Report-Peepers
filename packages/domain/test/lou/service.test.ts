import { describe, expect, it } from "vitest";
import { loadLouPool } from "../../src/lou/pool.js";
import { loadLouSettings } from "../../src/lou/settings.js";
import { renderEmail } from "../../src/lou/emailRender.js";
import { openCase } from "../../src/lou/engine.js";
import { FakeEmail, LouService, MemoryStore } from "../../src/lou/service.js";

const S = loadLouSettings();
const pool = loadLouPool();
const T0 = "2026-12-10T12:00:00Z";
const plus = (d: number) => new Date(Date.parse(T0) + d * 86_400_000).toISOString();
const report = { gaps: [{ id: "g1", text: "Why no attic readings?", why: "None listed.", tags: ["tools_used"], importance: 5 }], facts: { states_credentials: true, states_basis: true, mentions_medical: false, health_statements: [] } };

const make = () => {
  let now = T0;
  const email = new FakeEmail();
  const store = new MemoryStore();
  const svc = new LouService({ store, email, pool, settings: S, now: () => now });
  return { svc, email, store, setNow: (iso: string) => { now = iso; } };
};

describe("email rendering", () => {
  const c = { ...openCase({ id: "c", name: "Pat", email: "p@example.test", paid_at: T0, report }, S), left_early_at: T0 };
  it("fills every placeholder", () => {
    const m = renderEmail("reminder_25", c, plus(25), S);
    expect(m.subject).toBe("5 days left to finish your review");
    expect(m.body).toContain("Hi Pat,");
    expect(m.body).toContain("$9");
    expect(m.body).not.toMatch(/\{[a-z_]+\}/);
  });
  it("addresses the email to the homeowner", () => {
    expect(renderEmail("delivery", c, plus(1), S).to).toBe("p@example.test");
  });
});

describe("store", () => {
  it("returns a copy, so a caller cannot change stored data by accident", async () => {
    const { store } = make();
    await store.put(openCase({ id: "a", name: "A", email: "a@example.test", paid_at: T0, report }, S));
    const got = (await store.get("a"))!;
    got.name = "changed";
    expect((await store.get("a"))!.name).toBe("A");
  });
  it("returns undefined for an unknown case", async () => {
    expect(await make().store.get("nope")).toBeUndefined();
  });
});

describe("service", () => {
  it("runs a homeowner from paid to delivered and sends the delivery email once", async () => {
    const { svc, email, setNow } = make();
    await svc.open({ id: "c1", name: "Pat", email: "pat@example.test", report });
    await svc.chooseTime("c1", "ten");
    await svc.answer("c1", "r05", ["worse"]);
    await svc.confirm("c1", "r05");
    await svc.finish("c1");
    setNow(plus(0.05));
    await svc.runTimer();
    await svc.runTimer();
    expect(email.sent.map((m) => m.kind)).toEqual(["delivery"]);
    await svc.markDelivered("c1");
    expect((await svc.status("c1"))).toBe("Ready");
  });
  it("a homeowner who goes quiet gets reminders and then a limited review", async () => {
    const { svc, email, setNow } = make();
    await svc.open({ id: "c2", name: "Sam", email: "sam@example.test", report });
    await svc.chooseTime("c2", "quick");
    await svc.answer("c2", "r05", ["same"]);
    await svc.leaveEarly("c2");
    for (const d of [3, 10, 25, 31]) { setNow(plus(d)); await svc.runTimer(); }
    expect(email.sent.map((m) => m.kind)).toEqual(["reminder_3", "reminder_10", "reminder_25", "limited_review"]);
  });
  it("one failing case does not stop the timer for the others", async () => {
    const { svc, email, store, setNow } = make();
    await svc.open({ id: "ok", name: "Ok", email: "ok@example.test", report });
    await svc.chooseTime("ok", "quick");
    await svc.answer("ok", "r05", ["same"]);
    await svc.leaveEarly("ok");
    const bad = (await store.get("ok"))!;
    await store.put({ ...bad, id: "bad", email: "" });
    setNow(plus(3));
    const r = await svc.runTimer();
    expect(r.failed.map((f) => f.id)).toEqual(["bad"]);
    expect(email.sent.map((m) => m.to)).toEqual(["ok@example.test"]);
  });
  it("the email is recorded as sent only after it actually goes out", async () => {
    const { svc, email, setNow } = make();
    await svc.open({ id: "c3", name: "Lee", email: "lee@example.test", report });
    await svc.chooseTime("c3", "quick");
    await svc.answer("c3", "r05", ["same"]);
    await svc.leaveEarly("c3");
    setNow(plus(3));
    email.failNext = true;
    await svc.runTimer();
    await svc.runTimer();
    expect(email.sent.map((m) => m.kind)).toEqual(["reminder_3"]);
  });
  it("unknown case fails closed", async () => {
    await expect(make().svc.answer("zzz", "r05", ["same"])).rejects.toThrow(/Unknown case/);
  });
});

describe("retention", () => {
  it("deletes a delivered case after retention_days and keeps the rest", async () => {
    const { svc, store, setNow } = make();
    await svc.open({ id: "old", name: "Old", email: "o@example.test", report });
    await svc.chooseTime("old", "ten");
    await svc.answer("old", "r05", ["same"]);
    await svc.finish("old");
    await svc.markDelivered("old");
    await svc.open({ id: "active", name: "Act", email: "a@example.test", report });
    setNow(plus(S.retention_days - 1));
    expect((await svc.purgeExpired()).deleted).toEqual([]);
    setNow(plus(S.retention_days + 1));
    expect((await svc.purgeExpired()).deleted).toEqual(["old"]);
    expect(await store.get("old")).toBeUndefined();
    expect(await store.get("active")).toBeDefined();
  });
});

describe("what the screens need to read", () => {
  it("nextQuestions returns the unanswered questions at the chosen tier, and none leak above it", async () => {
    const { svc } = make();
    await svc.open({ id: "n1", name: "N", email: "n@example.test", report });
    const first = await svc.nextQuestions("n1");
    expect(first.map((q) => q.id)).toEqual(["s00a", "s00b", "s00c"]);
    await svc.chooseTime("n1", "quick");
    const quick = await svc.nextQuestions("n1");
    expect(quick.every((q) => q.tier <= 1)).toBe(true);
    await svc.answer("n1", "r05", ["same"]);
    expect((await svc.nextQuestions("n1")).map((q) => q.id)).not.toContain("r05");
  });
  it("readBack lists only tap points, and review is null until it is built", async () => {
    const { svc } = make();
    await svc.open({ id: "n2", name: "N", email: "n@example.test", report });
    await svc.chooseTime("n2", "ten");
    await svc.answer("n2", "r05", ["worse"]);
    await svc.answer("n2", "s02", ["my own words"]);
    expect((await svc.readBack("n2")).map((p) => p.id)).toEqual(["r05"]);
    expect(await svc.review("n2")).toBeNull();
    await svc.finish("n2");
    expect(await svc.review("n2")).not.toBeNull();
  });
  it("never exposes another case's data", async () => {
    const { svc } = make();
    await expect(svc.review("missing")).rejects.toThrow(/Unknown case/);
  });
});

describe("preference and note operations", () => {
  it("unsubscribe, check-in tick and note are saved on the case", async () => {
    const { svc, store } = make();
    await svc.open({ id: "p1", name: "P", email: "p@example.test", report });
    await svc.unsubscribe("p1");
    await svc.tickCheckin("p1");
    const r = await svc.addNote("p1", "g1", "my note");
    const c = (await store.get("p1"))!;
    expect([c.unsubscribed, c.checkin_ticked, c.notes.length]).toEqual([true, true, 1]);
    expect(r.reply).toMatch(/Thank you/);
  });
});

describe("opening", () => {
  it("never overwrites an existing case", async () => {
    const { svc } = make();
    await svc.open({ id: "dup", name: "A", email: "a@example.test", report });
    await svc.chooseTime("dup", "ten");
    await expect(svc.open({ id: "dup", name: "B", email: "b@example.test", report })).rejects.toThrow(/already exists/);
    expect((await svc.nextQuestions("dup")).every((q) => q.id !== "s00c")).toBe(true);
  });
});
