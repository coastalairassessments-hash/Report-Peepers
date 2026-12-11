// Run: npm run demo:server   then open http://localhost:8787
// A local prototype on fakes: in-memory store, fake email, fake payment. Synthetic data only. Not for the internet.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createHandler, MemoryTokenStore } from "../src/lou/http.js";
import { loadLouPool } from "../src/lou/pool.js";
import { loadLouSettings } from "../src/lou/settings.js";
import { FakeEmail, LouService, MemoryStore } from "../src/lou/service.js";

const KEY = "local-demo-key";
const scenarios = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../../data/synthetic/lou_scenarios.json"), "utf8")) as { id: string; report: any }[];
const page = readFileSync(resolve(import.meta.dirname, "public/index.html"), "utf8");
const service = new LouService({ store: new MemoryStore(), email: new FakeEmail(), pool: loadLouPool(), settings: loadLouSettings(), now: () => new Date().toISOString() });
const handle = createHandler({ service, tokens: new MemoryTokenStore(), serviceKey: KEY });
let n = 0;

createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (req.method === "GET" && url.pathname === "/") { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); res.end(page); return; }
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const body = Buffer.concat(chunks);
    const headers = new Headers(req.headers as Record<string, string>);
    let target = url;
    if (req.method === "POST" && url.pathname === "/demo/start") {
      // Stands in for "upload, quote, pay, pipeline". Opens a case from a synthetic report.
      // The richest synthetic report (most gaps, then health statements) so the demo shows a full review.
      const weight = (s: { report: any }) => s.report.gaps.length * 10 + s.report.facts.health_statements.length;
      const sc = [...scenarios].sort((a, b) => weight(b) - weight(a))[0]!; n++;
      headers.set("x-service-key", KEY);
      const open = await handle(new Request(new URL("/cases", url), { method: "POST", headers, body: JSON.stringify({ id: `demo-${Date.now()}-${n}`, name: "Pat", email: "pat@example.test", report: sc.report }) }));
      res.writeHead(open.status, { "content-type": "application/json" }); res.end(await open.text()); return;
    }
    target = url;
    const out = await handle(new Request(target, { method: req.method, headers, ...(body.length && req.method !== "GET" ? { body } : {}) }));
    res.writeHead(out.status, Object.fromEntries(out.headers)); res.end(await out.text());
  } catch (e) { res.writeHead(500); res.end(String(e)); }
}).listen(8787, () => console.log("Looky Lou local prototype: http://localhost:8787"));
