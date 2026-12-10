import type { EmailKind } from "./copy.js";
import { EMAIL_KINDS } from "./copy.js";
import type { LouSettings } from "./settings.js";
import type { Stage } from "./status.js";

export interface CaseClock {
  stage: Stage;
  left_early_at: string | null;
  core_done: boolean;
  unsubscribed: boolean;
  delivered_at: string | null;
  estimate_due_at: string | null;
  checkin_ticked: boolean;
  sent: string[];
}

const DAY = 86_400_000;
const at = (iso: string) => Date.parse(iso);

/** Emails due now. Pure: the caller sends them and then calls markSent, so a replayed timer sends nothing twice. */
export function dueEmails(c: CaseClock, nowIso: string, s: LouSettings): EmailKind[] {
  const now = at(nowIso);
  const out: EmailKind[] = [];
  const unsent = (k: string) => !c.sent.includes(k);

  if (c.stage === "review_ready" && unsent("delivery")) out.push("delivery");

  if (c.stage === "left_early" && !c.core_done && c.left_early_at) {
    const since = at(c.left_early_at);
    if (now >= since + s.wait_window_days * DAY) {
      if (unsent("limited_review")) out.push("limited_review");
    } else if (!c.unsubscribed) {
      const passed = s.reminder_days.filter((d) => now >= since + d * DAY);
      const latest = passed[passed.length - 1];
      if (latest !== undefined && unsent(`reminder_${latest}`)) out.push(`reminder_${latest}` as EmailKind);
    }
  }

  if (c.estimate_due_at && ["paid", "questioning", "core_done"].includes(c.stage) && unsent("late_notice")) {
    if (now >= at(c.estimate_due_at) - s.late_notice_lead_minutes * 60_000) out.push("late_notice");
  }

  if (c.checkin_ticked && c.delivered_at && unsent("check_in") && now >= at(c.delivered_at) + s.checkin_days_after_delivery * DAY) out.push("check_in");
  return out;
}

export function markSent(c: CaseClock, kind: EmailKind): CaseClock {
  if (!(EMAIL_KINDS as readonly string[]).includes(kind)) throw new Error(`Unknown email kind: ${String(kind)}.`);
  return { ...c, sent: [...c.sent, kind] };
}

/** Reopening is free inside the window after delivery; after it, the reopen fee applies (E41). */
export function reopenQuote(deliveredAt: string, nowIso: string, s: LouSettings): { free: boolean; fee_cents: number } {
  const free = at(nowIso) <= at(deliveredAt) + s.reopen_window_days * DAY;
  return free ? { free: true, fee_cents: 0 } : { free: false, fee_cents: s.reopen_fee_cents };
}
