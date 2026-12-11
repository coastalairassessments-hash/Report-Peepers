import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { LouService } from "../../src/lou/service.js";

interface Op { operationId: string; security?: unknown[]; tags?: string[] }
const api = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../../../docs/spec/build/lou_api.openapi.json"), "utf8")) as { paths: Record<string, Record<string, Op>> };
const ops = Object.values(api.paths).flatMap((p) => Object.values(p));
const methods = Object.getOwnPropertyNames(LouService.prototype).filter((m) => m !== "constructor" && !["load", "save"].includes(m));

describe("API spec matches the service", () => {
  it("has exactly one operation for every public service method", () => {
    expect(ops.map((o) => o.operationId).sort()).toEqual([...methods].sort());
  });
  it("every operation names its security", () => {
    for (const o of ops) expect(o.security?.length, o.operationId).toBeGreaterThan(0);
  });
  it("homeowner operations use the case link; internal ones use the service key", () => {
    for (const o of ops) {
      const scheme = Object.keys((o.security![0] as Record<string, unknown>))[0];
      expect(scheme, o.operationId).toBe(o.tags!.includes("internal") ? "serviceKey" : "caseLink");
    }
  });
  it("timer, purge, delivery and opening a case are never reachable by a homeowner", () => {
    for (const id of ["runTimer", "purgeExpired", "markDelivered", "open"]) expect(ops.find((o) => o.operationId === id)!.tags).toContain("internal");
  });
});
