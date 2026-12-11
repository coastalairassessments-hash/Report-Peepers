import type { LouSettings } from "./settings.js";

/** Flat fee covers the first extra_page_threshold pages; each page past that is charged (E06). */
export function quoteFee(pages: number, s: LouSettings): { total_cents: number; extra_pages: number } {
  if (!Number.isInteger(pages) || pages < 1) throw new Error("Pages must be a whole number of 1 or more.");
  if (pages > s.page_ceiling) throw new Error(`Report is over the ${s.page_ceiling}-page ceiling (E05).`);
  const extra = Math.max(0, pages - s.extra_page_threshold);
  return { total_cents: s.base_fee_cents + extra * s.extra_page_cents, extra_pages: extra };
}

/** The payment port. The real one is Stripe, wired by the engineer after Cory approves payments. This fake never moves money. */
export type ChargeReason = "review" | "reopen";
export interface PaymentPort {
  charge(i: { case_id: string; cents: number; reason: ChargeReason }): Promise<{ id: string }>;
  refund(i: { charge_id: string; cents: number }): Promise<void>;
}

export class FakePayments implements PaymentPort {
  log: { type: "charge" | "refund"; id: string; cents: number }[] = [];
  private charged = new Map<string, number>();
  private refunded = new Map<string, number>();
  async charge(i: { case_id: string; cents: number; reason: ChargeReason }) {
    if (!Number.isInteger(i.cents) || i.cents <= 0) throw new Error("Charge amount must be a positive whole number of cents.");
    const id = `fake_ch_${this.log.length + 1}`;
    this.charged.set(id, i.cents);
    this.log.push({ type: "charge", id, cents: i.cents });
    return { id };
  }
  async refund(i: { charge_id: string; cents: number }) {
    const total = this.charged.get(i.charge_id);
    if (total === undefined) throw new Error(`Unknown charge: ${i.charge_id}.`);
    const done = this.refunded.get(i.charge_id) ?? 0;
    if (i.cents <= 0 || done + i.cents > total) throw new Error("Cannot refund more than was charged.");
    this.refunded.set(i.charge_id, done + i.cents);
    this.log.push({ type: "refund", id: i.charge_id, cents: i.cents });
  }
}
