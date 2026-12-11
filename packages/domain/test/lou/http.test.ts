import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadLouPool } from "../../src/lou/pool.js";
import { loadLouSettings } from "../../src/lou/settings.js";
import { FakeEmail, LouService, MemoryStore } from "../../src/lou/service.js";
import { createHandler, MemoryTokenStore, ROUTES } from "../../src/lou/http.js";

const KEY = "service-key-for-tests";
const T0 = "2026-12-10T12:00:00Z";
const report = { gaps: [{ id: "g1", text: "Why no attic readings?", why: "None listed.", tags: ["tools_used"], importance: 5 }], facts: { states_credentials: true, states_basis: true, mentions_medical: false, health_statements: [] } };

function setup(over: { limit?: { max: number; windowMs: number } } = {}) {
  let now = T0;
  const service = new LouService({ store: new MemoryStore(), email: new FakeEmail(), pool: loadLouPool(), settings: loadLouSettings(), now: () => now });
  const tokens = new MemoryTokenStore();
  const handle = createHandler({ service, tokens, serviceKey: KEY, now: () => Date.parse(now), ...(over.limit ? { limit: over.limit } : {}) });
  const call = async (method: string, path: string, o: { token?: string; key?: string; body?: unknown; raw?: string; ip?: string } = {}) => {
    const headers: Record<string, string> = { "content-type": "application/json", "x-forwarded-for": o.ip ?? "1.1.1.1" };
    if (o.token) headers.authorization = `Bearer ${o.token}`;
    if (o.key) headers["x-service-key"] = o.key;
    const init: RequestInit = { method, headers };
    if (o.raw !== undefined) init.body = o.raw; else if (o.body !== undefined) init.body = JSON.stringify(o.body);
    const res = await handle(new Request(`https://lou.test${path}`, init));
    const text = await res.text();
    return { status: res.status, headers: res.headers, json: text ? JSON.parse(text) : null, text };
  };
  const open = async (id: string) => (await call("POST", "/cases", { key: KEY, body: { id, name: "Pat", email: `${id}@example.test`, report } })).json as { id: string; token: string };
  return { call, open, tokens, setNow: (v: string) => { now = v; }, service };
}

describe("HTTP layer", () => {
  it("opening a case needs the service key and returns a one-case token", async () => {
    const { call } = setup();
    expect((await call("POST", "/cases", { body: { id: "a", name: "A", email: "a@example.test", report } })).status).toBe(401);
    expect((await call("POST", "/cases", { key: "wrong", body: { id: "a", name: "A", email: "a@example.test", report } })).status).toBe(401);
    const r = await call("POST", "/cases", { key: KEY, body: { id: "a", name: "A", email: "a@example.test", report } });
    expect(r.status).toBe(201);
    expect(r.json.token.length).toBeGreaterThanOrEqual(40);
  });
  it("stores only a hash of the token", async () => {
    const { open, tokens } = setup();
    const { token } = await open("a");
    expect(JSON.stringify(tokens.dump())).not.toContain(token);
  });
  it("runs a homeowner through the whole flow", async () => {
    const { call, open } = setup();
    const { token } = await open("a");
    expect((await call("GET", "/cases/a/status", { token })).json).toEqual("Received");
    expect((await call("GET", "/cases/a/questions", { token })).json.map((q: { id: string }) => q.id)).toEqual(["s00a", "s00b", "s00c"]);
    expect((await call("POST", "/cases/a/time", { token, body: { choice: "ten" } })).status).toBe(200);
    const ans = await call("POST", "/cases/a/answers", { token, body: { question: "r01", picks: ["Buying"] } });
    expect(ans.json).toMatchObject({ pause: false });
    expect(ans.json.warm).toMatch(/Buying a home/);
    const rb = await call("GET", "/cases/a/read-back", { token });
    expect(rb.json.map((p: { id: string }) => p.id)).toEqual(["r01"]);
    expect((await call("POST", "/cases/a/read-back/r01/confirm", { token })).status).toBe(200);
    expect((await call("GET", "/cases/a/review", { token })).json).toBeNull();
    expect((await call("POST", "/cases/a/finish", { token })).status).toBe(200);
    const rev = await call("GET", "/cases/a/review", { token });
    expect(rev.json.sections.map((s: { id: string }) => s.id)[0]).toBe("top_questions");
    expect((await call("GET", "/cases/a/status", { token })).json).toBe("Reading");
  });
  it("one homeowner's token never opens another case", async () => {
    const { call, open } = setup();
    const a = await open("a"); await open("b");
    for (const [m, p] of [["GET", "/cases/b/status"], ["GET", "/cases/b/review"], ["GET", "/cases/b/read-back"], ["POST", "/cases/b/finish"]] as const) {
      expect((await call(m, p, { token: a.token })).status, p).toBe(404);
    }
  });
  it("no token or a made-up token is 401; a revoked token stops working", async () => {
    const { call, open, tokens } = setup();
    const a = await open("a");
    expect((await call("GET", "/cases/a/status")).status).toBe(401);
    expect((await call("GET", "/cases/a/status", { token: "x".repeat(43) })).status).toBe(401);
    await tokens.revoke("a");
    expect((await call("GET", "/cases/a/status", { token: a.token })).status).toBe(401);
  });
  it("internal routes refuse a homeowner token", async () => {
    const { call, open } = setup();
    const a = await open("a");
    for (const p of ["/internal/timer", "/internal/purge", "/internal/cases/a/deliver"]) expect((await call("POST", p, { token: a.token })).status, p).toBe(401);
    expect((await call("POST", "/internal/timer", { key: KEY })).status).toBe(200);
  });
  it("rejects bad input with 400 and never a stack trace", async () => {
    const { call, open } = setup();
    const { token } = await open("a");
    await call("POST", "/cases/a/time", { token, body: { choice: "ten" } });
    for (const b of [{ question: "zzz", picks: ["x"] }, { question: "r05", picks: ["sideways"] }, { question: "r05" }, { picks: [] }, { question: "r05", picks: [1] }]) {
      const r = await call("POST", "/cases/a/answers", { token, body: b });
      expect(r.status, JSON.stringify(b)).toBe(400);
      expect(r.text).not.toMatch(/\bat .*\.ts|node_modules/);
    }
    expect((await call("POST", "/cases/a/answers", { token, raw: "{not json" })).status).toBe(400);
  });
  it("refuses typed text over 2000 characters and bodies over 100 KB", async () => {
    const { call, open } = setup();
    const { token } = await open("a");
    await call("POST", "/cases/a/time", { token, body: { choice: "ten" } });
    expect((await call("POST", "/cases/a/answers", { token, body: { question: "s02", picks: ["x".repeat(2001)] } })).status).toBe(400);
    expect((await call("POST", "/cases/a/answers", { token, raw: JSON.stringify({ question: "s02", picks: ["x".repeat(200_000)] }) })).status).toBe(400);
  });
  it("unknown path is 404, wrong method is 405", async () => {
    const { call, open } = setup();
    const { token } = await open("a");
    expect((await call("GET", "/nope", { token })).status).toBe(404);
    expect((await call("DELETE", "/cases/a/status", { token })).status).toBe(405);
  });
  it("sends no-store and nosniff on every response", async () => {
    const { call, open } = setup();
    const { token } = await open("a");
    for (const r of [await call("GET", "/cases/a/status", { token }), await call("GET", "/nope")]) {
      expect(r.headers.get("cache-control")).toBe("no-store");
      expect(r.headers.get("x-content-type-options")).toBe("nosniff");
    }
  });
  it("limits requests per caller and says when to retry", async () => {
    const { call, open } = setup({ limit: { max: 3, windowMs: 60_000 } });
    const { token } = await open("a");
    const codes: number[] = [];
    for (let i = 0; i < 5; i++) codes.push((await call("GET", "/cases/a/status", { token, ip: "9.9.9.9" })).status);
    expect(codes).toEqual([200, 200, 200, 429, 429]);
    expect((await call("GET", "/cases/a/status", { token, ip: "8.8.8.8" })).status).toBe(200);
  });
  it("saves a note and returns the fixed thank-you; unsubscribe works", async () => {
    const { call, open } = setup();
    const { token } = await open("a");
    const n = await call("POST", "/cases/a/notes", { token, body: { finding_id: "g1", text: "I think it was checked." } });
    expect(n.json.reply).toMatch(/Thank you for telling me/);
    expect((await call("POST", "/cases/a/unsubscribe", { token })).status).toBe(200);
  });
  it("has a route for every operation in the OpenAPI file and no others", () => {
    const api = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../../../docs/spec/build/lou_api.openapi.json"), "utf8")) as { paths: Record<string, Record<string, { operationId: string }>> };
    const spec = Object.entries(api.paths).flatMap(([p, m]) => Object.entries(m).map(([method, o]) => `${method.toUpperCase()} ${p} ${o.operationId}`)).sort();
    expect(ROUTES.map((r) => `${r.method} ${r.path} ${r.operationId}`).sort()).toEqual(spec);
  });
});
