import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { LouSettings } from "./settings.js";

/** Fixed customer text. Changing any of it needs Cory's approval (E28, E31). */
export const GREETING =
  "Hi, I'm Lou, a computer program that reads your report. Thanks for letting me help you with this. I'd like to hear your side too. Skip anything you'd rather not answer.";
export const CLOSE_TEXT = "I'm still looking it over. Thank you, and I'll send it over when I'm finished.";
export const COMPLEXITY_PAUSE_TEXT = "Can you give me a few more minutes, or would you rather finish later by link?";

export function deliveryEstimateText(s: Pick<LouSettings, "delivery_estimate_hours">): string {
  const h = s.delivery_estimate_hours;
  return `Your review is emailed within about ${h} ${h === 1 ? "hour" : "hours"} after you finish Lou's questions.`;
}

const dataPath = (f: string) => resolve(import.meta.dirname, "../../../../data/rules", f);

export interface Email { subject: string; body: string }
export const EMAIL_KINDS = ["delivery", "reminder_3", "reminder_10", "reminder_25", "limited_review", "updated_review", "late_notice", "check_in", "failure_refund"] as const;
export type EmailKind = (typeof EMAIL_KINDS)[number];

export function loadEmails(path = dataPath("lou_emails.json")): Record<EmailKind, Email> {
  const e = JSON.parse(readFileSync(path, "utf8")) as Record<string, Email>;
  for (const k of EMAIL_KINDS) if (!e[k] || !e[k]!.subject || !e[k]!.body) throw new Error(`lou_emails.json: missing email ${k}.`);
  return e as Record<EmailKind, Email>;
}

export interface WarmLine { event: string; when: string; line: string }
export const loadWarmLines = (path = dataPath("lou_warm_lines.json")): WarmLine[] => JSON.parse(readFileSync(path, "utf8")) as WarmLine[];

/** Picks the first warm line for a tapped event that has not been used in this case. Plain code, never typed text. */
export function pickWarmLine(events: string[], used: string[], lines: WarmLine[] = loadWarmLines()): string | null {
  for (const ev of events) {
    if (used.includes(ev)) continue;
    const hit = lines.find((l) => l.event === ev);
    if (hit) return hit.line;
  }
  return null;
}
