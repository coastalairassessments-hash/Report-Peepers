import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export interface LouSettings {
  delivery_estimate_hours: number;
  wait_window_days: number;
  link_window_days: number;
  reminder_days: number[];
  reopen_fee_cents: number;
  reopen_window_days: number;
  top_questions_count: number;
  review_questions_max: number;
  report_question_caps: { quick: number; ten: number; take_your_time: number };
  complexity_follow_up_threshold: number;
  many_gaps_threshold: number;
  extra_page_threshold: number;
  extra_page_cents: number;
  retention_days: number;
  checkin_days_after_delivery: number;
  late_notice_lead_minutes: number;
  base_fee_cents: number;
  page_ceiling: number;
}

const whole = (n: unknown, min: number): n is number => Number.isInteger(n) && (n as number) >= min;

const WHOLE_KEYS = [
  "delivery_estimate_hours",
  "wait_window_days",
  "link_window_days",
  "reopen_fee_cents",
  "reopen_window_days",
  "top_questions_count",
  "review_questions_max",
  "complexity_follow_up_threshold",
  "many_gaps_threshold",
  "extra_page_threshold",
  "extra_page_cents",
  "retention_days",
  "checkin_days_after_delivery",
  "late_notice_lead_minutes",
  "base_fee_cents",
  "page_ceiling",
] as const;

/** Reads and strictly checks data/rules/lou_settings.json. Any bad or missing value throws (fail closed). */
export function loadLouSettings(path = resolve(import.meta.dirname, "../../../../data/rules/lou_settings.json")): LouSettings {
  const s = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
  const bad = (m: string): never => { throw new Error(`lou_settings.json: ${m}`); };

  for (const k of WHOLE_KEYS) if (!whole(s[k], 0)) bad(`${k} must be a whole number of 0 or more.`);

  const days = s.reminder_days;
  if (!Array.isArray(days) || days.length === 0 || !days.every((d) => whole(d, 1))) bad("reminder_days must be a list of whole days of 1 or more.");
  const list = days as number[];
  if (!list.every((d, i) => i === 0 || d > list[i - 1]!)) bad("reminder_days must be strictly increasing.");
  if (list[list.length - 1]! > (s.wait_window_days as number)) bad("reminder_days must not run past wait_window_days.");

  const caps = s.report_question_caps as Record<string, unknown> | undefined;
  if (!caps || !whole(caps.quick, 0) || !whole(caps.ten, 0) || !whole(caps.take_your_time, 0)) {
    bad("report_question_caps needs whole numbers for quick, ten and take_your_time.");
  }
  return s as unknown as LouSettings;
}
