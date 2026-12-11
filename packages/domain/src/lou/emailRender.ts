import { loadEmails, type EmailKind } from "./copy.js";
import type { LouCase } from "./engine.js";
import type { LouSettings } from "./settings.js";

export interface EmailMessage { to: string; kind: EmailKind; subject: string; body: string }

const DAY = 86_400_000;
const money = (cents: number) => `$${cents % 100 === 0 ? cents / 100 : (cents / 100).toFixed(2)}`;

/** Fills an approved email template for one case. Any placeholder left unfilled, or a missing address, throws (fail closed). */
export function renderEmail(kind: EmailKind, c: LouCase, nowIso: string, s: LouSettings, templates = loadEmails()): EmailMessage {
  if (!c.email) throw new Error(`Case ${c.id} has no email address.`);
  const t = templates[kind];
  const since = c.left_early_at ? Date.parse(c.left_early_at) : Date.parse(nowIso);
  const daysLeft = Math.max(0, Math.ceil((since + s.wait_window_days * DAY - Date.parse(nowIso)) / DAY));
  const vars: Record<string, string> = {
    name: c.name,
    days_left: String(daysLeft),
    reopen_fee: money(s.reopen_fee_cents),
    closing_date: new Date(since + s.wait_window_days * DAY).toISOString().slice(0, 10),
    // Open question for Cory: how the new time in a late notice is chosen. For now: one more estimate window.
    new_time: new Date(Date.parse(c.estimate_due_at) + s.delivery_estimate_hours * 3_600_000).toISOString(),
  };
  const fill = (text: string) => text.replace(/\{([a-z_]+)\}/g, (_, k: string) => vars[k] ?? `{${k}}`);
  const subject = fill(t.subject);
  const body = fill(t.body);
  const left = /\{[a-z_]+\}/.exec(subject + body);
  if (left) throw new Error(`Email ${kind} has an unfilled placeholder ${left[0]}.`);
  return { to: c.email, kind, subject, body };
}
