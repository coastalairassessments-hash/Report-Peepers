import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export interface PackOption { credits: number; price_cents: number }
export interface ProPlan {
  monthly_price_cents: number;
  included_credits_per_month: number;
  plan_credit_valid_days: number;
  pages_per_credit: number;
  pack_options: PackOption[];
  purchased_credit_valid_days: number;
  daily_credit_cap: number;
  past_due_grace_days: number;
  min_margin_multiple: number;
  measured_cost_per_credit_cents: number | null;
}

const whole = (n: unknown, min: number): n is number => Number.isInteger(n) && (n as number) >= min;

export function loadProPlan(path = resolve(import.meta.dirname, "../../../../data/rules/pro_plan.json")): ProPlan {
  const p = JSON.parse(readFileSync(path, "utf8")) as ProPlan;
  const bad = (m: string) => { throw new Error(`pro_plan.json: ${m}`); };
  if (!whole(p.monthly_price_cents, 1)) bad("monthly_price_cents must be a whole number of 1 or more.");
  if (!whole(p.included_credits_per_month, 0)) bad("included_credits_per_month must be a whole number of 0 or more.");
  if (!whole(p.plan_credit_valid_days, 1)) bad("plan_credit_valid_days must be a whole number of 1 or more.");
  if (!whole(p.pages_per_credit, 1)) bad("pages_per_credit must be a whole number of 1 or more.");
  if (!whole(p.purchased_credit_valid_days, 1)) bad("purchased_credit_valid_days must be a whole number of 1 or more.");
  if (!whole(p.daily_credit_cap, 1)) bad("daily_credit_cap must be a whole number of 1 or more.");
  if (!whole(p.past_due_grace_days, 0)) bad("past_due_grace_days must be a whole number of 0 or more.");
  if (!(typeof p.min_margin_multiple === "number" && p.min_margin_multiple >= 1)) bad("min_margin_multiple must be 1 or more.");
  if (p.measured_cost_per_credit_cents !== null && !(typeof p.measured_cost_per_credit_cents === "number" && p.measured_cost_per_credit_cents > 0)) bad("measured_cost_per_credit_cents must be null or above 0.");
  if (!Array.isArray(p.pack_options)) bad("pack_options must be a list.");
  for (const k of p.pack_options) if (!whole(k.credits, 1) || !whole(k.price_cents, 1)) bad("each pack needs whole-number credits and price_cents of 1 or more.");
  return p;
}

/** Credits a report costs: one per started block of pages, never less than one. Fails closed on bad input. */
export function creditsForPages(pages: number, pagesPerCredit: number): number {
  if (!Number.isInteger(pages) || pages < 1) throw new Error("pages must be a whole number of 1 or more.");
  if (!Number.isInteger(pagesPerCredit) || pagesPerCredit < 1) throw new Error("pagesPerCredit must be a whole number of 1 or more.");
  return Math.max(1, Math.ceil(pages / pagesPerCredit));
}

/**
 * Buying credits stays OFF until a real cost per credit has been measured and every pack
 * is priced at or above cost times the margin multiple. No measured cost means no sales.
 */
export function purchasesEnabled(plan: ProPlan): boolean {
  const cost = plan.measured_cost_per_credit_cents;
  if (cost === null) return false;
  if (plan.pack_options.length === 0) return false;
  return plan.pack_options.every((k) => k.price_cents / k.credits >= cost * plan.min_margin_multiple);
}
