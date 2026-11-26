/**
 * Credit ledger (E49). Append-only, pure functions, no money handling.
 * A check reserves credits first, commits on success, and releases on failure,
 * so a failed run never costs the inspector and a run never starts without credits.
 */
export type GrantSource = "plan" | "purchase" | "adjustment";
export interface Alloc { lot: string; n: number }

export type Entry =
  | { kind: "grant"; id: string; at: number; credits: number; source: GrantSource; expires_at: number | null }
  | { kind: "reserve"; id: string; at: number; credits: number; key: string; allocations: Alloc[] }
  | { kind: "commit"; id: string; at: number; reserve_id: string }
  | { kind: "release"; id: string; at: number; reserve_id: string };

const DAY = 86_400_000;
const GRACE_AFTER_RELEASE_DAYS = 7;

export interface View { available: number; reserved: number; lots: Map<string, { remaining: number; expires_at: number | null }>; states: Map<string, "pending" | "committed" | "released"> }

export function view(entries: Entry[], now: number): View {
  const lots = new Map<string, { remaining: number; expires_at: number | null }>();
  const states = new Map<string, "pending" | "committed" | "released">();
  const reserves = new Map<string, Extract<Entry, { kind: "reserve" }>>();
  for (const e of entries) {
    if (e.kind === "grant") lots.set(e.id, { remaining: e.credits, expires_at: e.expires_at });
    else if (e.kind === "reserve") {
      reserves.set(e.id, e); states.set(e.id, "pending");
      for (const a of e.allocations) { const l = lots.get(a.lot); if (l) l.remaining -= a.n; }
    } else if (e.kind === "commit") states.set(e.reserve_id, "committed");
    else if (e.kind === "release") {
      const r = reserves.get(e.reserve_id);
      if (r && states.get(e.reserve_id) === "pending") {
        states.set(e.reserve_id, "released");
        // Returned credits live at least a week, so a failure near expiry never costs the inspector.
        for (const a of r.allocations) {
          const old = lots.get(a.lot)?.expires_at ?? null;
          const exp = old === null ? null : Math.max(old, e.at + GRACE_AFTER_RELEASE_DAYS * DAY);
          lots.set(`${e.id}:${a.lot}`, { remaining: a.n, expires_at: exp });
        }
      }
    }
  }
  let available = 0;
  for (const l of lots.values()) if (l.expires_at === null || l.expires_at > now) available += l.remaining;
  let reserved = 0;
  for (const [id, s] of states) if (s === "pending") reserved += reserves.get(id)!.credits;
  return { available, reserved, lots, states };
}

export function grantEntry(id: string, now: number, credits: number, source: GrantSource, validDays: number | null): Entry {
  if (!Number.isInteger(credits) || credits < 1) throw new Error("credits must be a whole number of 1 or more.");
  return { kind: "grant", id, at: now, credits, source, expires_at: validDays === null ? null : now + validDays * DAY };
}

export type ReserveResult = { ok: true; entry: Extract<Entry, { kind: "reserve" }>; replay: boolean } | { ok: false; reason: "insufficient_credits" | "daily_cap" | "bad_request" };

export function reserve(entries: Entry[], req: { id: string; now: number; credits: number; key: string; daily_cap: number }): ReserveResult {
  if (!Number.isInteger(req.credits) || req.credits < 1 || !req.key) return { ok: false, reason: "bad_request" };
  const prior = entries.find((e): e is Extract<Entry, { kind: "reserve" }> => e.kind === "reserve" && e.key === req.key);
  if (prior) return { ok: true, entry: prior, replay: true }; // same request twice never charges twice
  const v = view(entries, req.now);
  let usedToday = 0;
  for (const e of entries) if (e.kind === "reserve" && req.now - e.at < DAY && v.states.get(e.id) !== "released") usedToday += e.credits;
  if (usedToday + req.credits > req.daily_cap) return { ok: false, reason: "daily_cap" };
  if (v.available < req.credits) return { ok: false, reason: "insufficient_credits" };
  const usable = [...v.lots.entries()]
    .filter(([, l]) => l.remaining > 0 && (l.expires_at === null || l.expires_at > req.now))
    .sort((a, b) => (a[1].expires_at ?? Infinity) - (b[1].expires_at ?? Infinity) || (a[0] < b[0] ? -1 : 1));
  let need = req.credits; const allocations: Alloc[] = [];
  for (const [lot, l] of usable) { if (need === 0) break; const n = Math.min(l.remaining, need); allocations.push({ lot, n }); need -= n; }
  return { ok: true, replay: false, entry: { kind: "reserve", id: req.id, at: req.now, credits: req.credits, key: req.key, allocations } };
}

export const commitEntry = (id: string, now: number, reserve_id: string): Entry => ({ kind: "commit", id, at: now, reserve_id });
export const releaseEntry = (id: string, now: number, reserve_id: string): Entry => ({ kind: "release", id, at: now, reserve_id });
