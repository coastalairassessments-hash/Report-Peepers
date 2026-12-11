import type { LouSettings } from "./settings.js";

/** Approved fixed line shown in the limits statement at the start (E54). */
export const HEALTH_LINE = "Lou can't speak to health. For health questions, please talk to your doctor.";

function span(days: number): string {
  const years = Math.round(days / 365);
  const n = ["zero", "one", "two", "three", "four", "five"][years] ?? String(years);
  return `${n} ${years === 1 ? "year" : "years"}`;
}

/** Five plain lines for the payment screen and greeting (SUP-004). Attorney approves the final wording. */
export function privacyLines(s: Pick<LouSettings, "retention_days">): string[] {
  return [
    `Your files and answers are kept for ${span(s.retention_days)}, then deleted.`,
    "Only you and our software can see them.",
    "Your information is never sold.",
    "No AI reads what you type.",
    "Your answers are counted without names.",
  ];
}
