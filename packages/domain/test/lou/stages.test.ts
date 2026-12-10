import { describe, expect, it } from "vitest";
import { allowedNext, moveTo } from "../../src/lou/stages.js";
import { STAGES } from "../../src/lou/status.js";

describe("client conversation stages (build spec section 0)", () => {
  it("follows the happy path: paid, questioning, core_done, review_ready, delivered, closed", () => {
    let s = "paid" as (typeof STAGES)[number];
    for (const next of ["questioning", "core_done", "review_ready", "delivered", "closed"] as const) s = moveTo(s, next);
    expect(s).toBe("closed");
  });
  it("a client can leave early and come back, or finish", () => {
    expect(moveTo("questioning", "left_early")).toBe("left_early");
    expect(moveTo("left_early", "questioning")).toBe("questioning");
    expect(moveTo("left_early", "core_done")).toBe("core_done");
  });
  it("day 30 moves left_early to a limited review, which can be reopened and then finished", () => {
    expect(moveTo("left_early", "limited_delivered")).toBe("limited_delivered");
    expect(moveTo("limited_delivered", "reopened")).toBe("reopened");
    expect(moveTo("reopened", "core_done")).toBe("core_done");
    expect(moveTo("limited_delivered", "closed")).toBe("closed");
  });
  it("a delivered review can be reopened by adding answers inside the window", () => {
    expect(allowedNext("delivered")).toContain("questioning");
  });
  it("refuses jumps that skip a step, and nothing leaves closed", () => {
    expect(() => moveTo("paid", "delivered")).toThrow(/paid.*delivered/);
    expect(() => moveTo("review_ready", "questioning")).toThrow();
    expect(allowedNext("closed")).toEqual([]);
  });
  it("every stage is reachable from paid", () => {
    const seen = new Set<string>(["paid"]);
    const q = ["paid"] as (typeof STAGES)[number][];
    while (q.length) for (const n of allowedNext(q.shift()!)) if (!seen.has(n)) { seen.add(n); q.push(n); }
    expect([...seen].sort()).toEqual([...STAGES].sort());
  });
});
