import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { ReportInput } from "./engine.js";
import type { LouService } from "./service.js";
import type { TimeChoice } from "./tiers.js";

/** Link tokens: 256 random bits, only the SHA-256 hash is kept, one case per token (SEC-007). */
export interface TokenStore {
  issue(caseId: string): Promise<string>;
  resolve(token: string): Promise<string | undefined>;
  revoke(caseId: string): Promise<void>;
}
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export class MemoryTokenStore implements TokenStore {
  private byHash = new Map<string, string>();
  async issue(caseId: string) { const t = randomBytes(32).toString("base64url"); this.byHash.set(sha(t), caseId); return t; }
  async resolve(token: string) { return this.byHash.get(sha(token)); }
  async revoke(caseId: string) { for (const [h, c] of this.byHash) if (c === caseId) this.byHash.delete(h); }
  /** For tests: what is actually stored. */
  dump() { return [...this.byHash.entries()]; }
}

class Bad extends Error {}
const bad = (m: string): never => { throw new Bad(m); };
const str = (v: unknown, name: string): string => (typeof v === "string" && v !== "" ? v : bad(`${name} must be a non-empty string.`));
const strs = (v: unknown, name: string): string[] => (Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === "string") ? (v as string[]) : bad(`${name} must be a list of strings.`));
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : bad("Body must be a JSON object."));

type Ctx = { service: LouService; id: string; params: Record<string, string>; body: Record<string, unknown> };
export interface Route { method: "GET" | "POST"; path: string; operationId: string; internal: boolean; run: (c: Ctx) => Promise<unknown>; status?: number; hasBody?: boolean }

const r = (method: Route["method"], path: string, operationId: string, run: Route["run"], o: { internal?: boolean; status?: number; hasBody?: boolean } = {}): Route => ({ method, path, operationId, internal: o.internal ?? false, run, ...(o.status ? { status: o.status } : {}), ...(o.hasBody ? { hasBody: true } : {}) });

export const ROUTES: Route[] = [
  r("POST", "/cases", "open", async () => { throw new Error("handled in createHandler"); }, { internal: true, status: 201, hasBody: true }),
  r("POST", "/cases/{id}/time", "chooseTime", async (c) => { await c.service.chooseTime(c.id, str(c.body.choice, "choice") as TimeChoice); return { ok: true }; }, { hasBody: true }),
  r("GET", "/cases/{id}/questions", "nextQuestions", (c) => c.service.nextQuestions(c.id)),
  r("POST", "/cases/{id}/answers", "answer", (c) => c.service.answer(c.id, str(c.body.question, "question"), strs(c.body.picks, "picks")), { hasBody: true }),
  r("POST", "/cases/{id}/pause-reply", "replyToPause", (c) => { const v = c.body.choice; return v === "continue" || v === "later" ? c.service.replyToPause(c.id, v) : bad("choice must be continue or later."); }, { hasBody: true }),
  r("GET", "/cases/{id}/read-back", "readBack", (c) => c.service.readBack(c.id)),
  r("POST", "/cases/{id}/read-back/{point}/confirm", "confirm", async (c) => { await c.service.confirm(c.id, c.params.point!); return { ok: true }; }),
  r("POST", "/cases/{id}/read-back/{point}/fix", "fix", (c) => c.service.fix(c.id, c.params.point!)),
  r("POST", "/cases/{id}/leave", "leaveEarly", async (c) => { await c.service.leaveEarly(c.id); return { ok: true }; }),
  r("POST", "/cases/{id}/resume", "resume", async (c) => { await c.service.resume(c.id); return { ok: true }; }),
  r("POST", "/cases/{id}/finish", "finish", async (c) => { await c.service.finish(c.id); return { ok: true }; }),
  r("GET", "/cases/{id}/review", "review", (c) => c.service.review(c.id)),
  r("GET", "/cases/{id}/status", "status", (c) => c.service.status(c.id)),
  r("POST", "/cases/{id}/unsubscribe", "unsubscribe", async (c) => { await c.service.unsubscribe(c.id); return { ok: true }; }),
  r("POST", "/cases/{id}/checkin", "tickCheckin", async (c) => { await c.service.tickCheckin(c.id); return { ok: true }; }),
  r("POST", "/cases/{id}/notes", "addNote", (c) => c.service.addNote(c.id, str(c.body.finding_id, "finding_id"), str(c.body.text, "text")), { hasBody: true }),
  r("POST", "/internal/cases/{id}/deliver", "markDelivered", async (c) => { await c.service.markDelivered(c.id); return { ok: true }; }, { internal: true }),
  r("POST", "/internal/timer", "runTimer", (c) => c.service.runTimer(), { internal: true }),
  r("POST", "/internal/purge", "purgeExpired", (c) => c.service.purgeExpired(), { internal: true }),
];

const compile = (path: string) => new RegExp("^" + path.replace(/\{(\w+)\}/g, "(?<$1>[^/]+)") + "$");
const COMPILED = ROUTES.map((route) => ({ route, re: compile(route.path) }));

export interface HandlerDeps {
  service: LouService;
  tokens: TokenStore;
  serviceKey: string;
  now?: () => number;
  /** Requests per caller per window. Default: none (the platform's own limiter may be used instead). */
  limit?: { max: number; windowMs: number };
}

const MAX_BODY = 100_000;

export function createHandler(d: HandlerDeps): (req: Request) => Promise<Response> {
  const now = d.now ?? Date.now;
  const hits = new Map<string, { start: number; n: number }>();
  const send = (status: number, body: unknown, extra: Record<string, string> = {}) =>
    new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff", ...extra } });
  const keyOk = (given: string | null) => {
    if (!given) return false;
    const a = Buffer.from(given), b = Buffer.from(d.serviceKey);
    return a.length === b.length && timingSafeEqual(a, b);
  };

  return async (req) => {
    try {
      const url = new URL(req.url);
      const hit = COMPILED.map((c) => ({ ...c, m: c.re.exec(url.pathname) })).filter((c) => c.m);
      if (hit.length === 0) return send(404, { error: "Not found." });
      const found = hit.find((h) => h.route.method === req.method);
      if (!found) return send(405, { error: "Method not allowed." }, { allow: [...new Set(hit.map((h) => h.route.method))].join(", ") });

      if (d.limit) {
        const caller = (req.headers.get("x-forwarded-for") ?? "unknown").split(",")[0]!.trim();
        const t = now();
        const w = hits.get(caller);
        const cur = w && t - w.start < d.limit.windowMs ? { start: w.start, n: w.n + 1 } : { start: t, n: 1 };
        hits.set(caller, cur);
        if (cur.n > d.limit.max) return send(429, { error: "Too many requests." }, { "retry-after": String(Math.max(1, Math.ceil((cur.start + d.limit.windowMs - t) / 1000))) });
      }

      const route = found.route;
      const params = { ...(found.m!.groups ?? {}) } as Record<string, string>;

      if (route.internal) {
        if (!keyOk(req.headers.get("x-service-key"))) return send(401, { error: "Not authorized." });
      } else {
        const auth = req.headers.get("authorization") ?? "";
        const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
        const caseId = token ? await d.tokens.resolve(token) : undefined;
        if (!caseId) return send(401, { error: "Not authorized." });
        if (caseId !== params.id) return send(404, { error: "Not found." });
      }

      let body: Record<string, unknown> = {};
      if (route.hasBody) {
        const text = await req.text();
        if (text.length > MAX_BODY) return send(400, { error: "Request too large." });
        try { body = obj(JSON.parse(text)); } catch (e) { return send(400, { error: e instanceof Bad ? e.message : "Body must be valid JSON." }); }
      }

      if (route.operationId === "open") {
        const id = str(body.id, "id");
        const report = obj(body.report) as unknown as ReportInput;
        if (!Array.isArray(report.gaps) || !report.facts || typeof report.facts !== "object") bad("report needs gaps and facts.");
        await d.service.open({ id, name: str(body.name, "name"), email: str(body.email, "email"), report });
        return send(201, { id, token: await d.tokens.issue(id) });
      }

      const out = await route.run({ service: d.service, id: params.id ?? "", params, body });
      return send(route.status ?? 200, out);
    } catch (e) {
      if (e instanceof Bad) return send(400, { error: e.message });
      if (e instanceof Error && /^Unknown case/.test(e.message)) return send(404, { error: "Not found." });
      if (e instanceof Error && !(e instanceof TypeError || e instanceof RangeError)) return send(400, { error: e.message });
      return send(500, { error: "Something went wrong." });
    }
  };
}
