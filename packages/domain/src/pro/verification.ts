/**
 * Pro account lifecycle (E47, E48). Pure functions, no storage, no payments.
 * Rule: nothing runs unless the account is verified, paid and its license is current.
 */
export type ProStatus =
  | "applied" | "documents_submitted" | "in_review" | "needs_info" | "rejected"
  | "approved_unpaid" | "active" | "past_due" | "suspended" | "cancelled";

/** What a human reviewer must confirm before approval. Dates are epoch milliseconds. */
export interface Evidence {
  license_verified: boolean;          // assessor license looked up on the state record by a person
  license_expires_at: number;         // from that record
  business_verified: boolean;         // a real business entity, active
  remediation_conflict_cleared: boolean; // not a remediation-only business; no remediation interest in jobs checked here
}

export interface HistoryItem { at: number; from: ProStatus; to: ProStatus; why: string }
export interface ProAccount {
  status: ProStatus;
  license_expires_at: number | null;
  past_due_since: number | null;
  history: HistoryItem[];
}

export type ProEvent =
  | { type: "submit_documents" }
  | { type: "start_review" }
  | { type: "request_info"; note: string }
  | { type: "approve"; evidence: Evidence }
  | { type: "reject"; reason: string }
  | { type: "payment_ok" }
  | { type: "payment_failed" }
  | { type: "license_lapsed" }
  | { type: "license_renewed"; license_expires_at: number }
  | { type: "cancel" }
  | { type: "reinstate" };

export type StepResult = { ok: true; account: ProAccount } | { ok: false; reason: string };

export const newAccount = (): ProAccount => ({ status: "applied", license_expires_at: null, past_due_since: null, history: [] });

function move(a: ProAccount, to: ProStatus, at: number, why: string, patch: Partial<ProAccount> = {}): StepResult {
  return { ok: true, account: { ...a, ...patch, status: to, history: [...a.history, { at, from: a.status, to, why }] } };
}
const no = (reason: string): StepResult => ({ ok: false, reason });

export function step(a: ProAccount, e: ProEvent, now: number): StepResult {
  switch (e.type) {
    case "submit_documents":
      return a.status === "applied" || a.status === "needs_info" ? move(a, "documents_submitted", now, "documents submitted") : no(`cannot submit documents from ${a.status}`);
    case "start_review":
      return a.status === "documents_submitted" ? move(a, "in_review", now, "review started") : no(`cannot start review from ${a.status}`);
    case "request_info":
      return a.status === "in_review" && e.note.trim() ? move(a, "needs_info", now, `more information requested: ${e.note.trim()}`) : no("a note is required and the account must be in review");
    case "reject":
      return a.status === "in_review" && e.reason.trim() ? move(a, "rejected", now, `rejected: ${e.reason.trim()}`) : no("a reason is required and the account must be in review");
    case "approve": {
      if (a.status !== "in_review") return no(`cannot approve from ${a.status}`);
      const ev = e.evidence;
      if (!ev.license_verified) return no("license not verified");
      if (!ev.business_verified) return no("business not verified");
      if (!ev.remediation_conflict_cleared) return no("remediation conflict not cleared");
      if (!Number.isFinite(ev.license_expires_at) || ev.license_expires_at <= now) return no("license is expired or has no valid expiry date");
      return move(a, "approved_unpaid", now, "approved by reviewer", { license_expires_at: ev.license_expires_at });
    }
    case "payment_ok":
      if (a.status === "approved_unpaid") return move(a, "active", now, "first payment received");
      if (a.status === "past_due") return move(a, "active", now, "payment received", { past_due_since: null });
      return no(`payment does not apply to ${a.status}`);
    case "payment_failed":
      if (a.status === "active") return move(a, "past_due", now, "payment failed", { past_due_since: now });
      return no(`payment failure does not apply to ${a.status}`);
    case "license_lapsed":
      return a.status === "active" || a.status === "past_due" || a.status === "approved_unpaid" ? move(a, "suspended", now, "license lapsed") : no(`license lapse does not apply to ${a.status}`);
    case "license_renewed":
      if (a.status !== "suspended") return no(`license renewal does not apply to ${a.status}`);
      if (!Number.isFinite(e.license_expires_at) || e.license_expires_at <= now) return no("new expiry date is not in the future");
      return move(a, "in_review", now, "license renewed, back to review", { license_expires_at: e.license_expires_at });
    case "cancel":
      return a.status === "cancelled" || a.status === "rejected" ? no(`cannot cancel from ${a.status}`) : move(a, "cancelled", now, "cancelled by the account holder");
    case "reinstate":
      return a.status === "cancelled" ? move(a, "in_review", now, "reinstated, back to review") : no("only a cancelled account can be reinstated");
  }
}

/** Day-count rules that run on a timer, not on an event. Call daily. */
export function sweep(a: ProAccount, now: number, graceDays: number): ProAccount {
  let cur = a;
  if (cur.license_expires_at !== null && cur.license_expires_at <= now && (cur.status === "active" || cur.status === "past_due" || cur.status === "approved_unpaid")) {
    const r = step(cur, { type: "license_lapsed" }, now);
    if (r.ok) cur = r.account;
  }
  if (cur.status === "past_due" && cur.past_due_since !== null && now - cur.past_due_since > graceDays * 86_400_000) {
    cur = { ...cur, status: "suspended", history: [...cur.history, { at: now, from: "past_due", to: "suspended", why: "grace period over" }] };
  }
  return cur;
}

/** The one gate every Pro check must pass. Fails closed. */
export function canRunChecks(a: ProAccount, now: number, graceDays: number): { ok: true } | { ok: false; reason: string } {
  if (a.license_expires_at === null || a.license_expires_at <= now) return { ok: false, reason: "license is not current" };
  if (a.status === "active") return { ok: true };
  if (a.status === "past_due" && a.past_due_since !== null && now - a.past_due_since <= graceDays * 86_400_000) return { ok: true };
  return { ok: false, reason: `account is ${a.status}` };
}
