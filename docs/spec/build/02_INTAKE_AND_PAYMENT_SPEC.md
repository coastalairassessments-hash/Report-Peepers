# 02. Intake and payment (before the case opens)
Status: SPEC. Logic for the fee quote is built (`pricing.ts`). Upload, payment and screens are not.
Nothing here is live. Stripe and any deploy need Cory's written go-ahead (CLAUDE.md).

## Flow
1. **Landing and upload.** Homeowner adds the inspector's report (PDF). Checks run before anything else: file type is PDF by content, not name; size under the limit [engineer to set, suggest 50 MB]; page count 1 to `page_ceiling` (500, E05); file opens and has readable text or scannable pages. A failed check says what to fix in plain words and charges nothing.
2. **Quote.** `quoteFee(pages, settings)` shows the total before payment: flat $39 up to 150 pages, then $0.26 a page (219 pages is $56.94). The page count shown is the count the software read, and the homeowner can see it (INT-001).
3. **Acknowledgements.** The three plain notices in docs/legal/02 are shown and ticked. Wording is the attorney's; the app stores which version was ticked and when.
4. **Pay.** `PaymentPort.charge`. Card details are entered on the provider's hosted form only. We never see or store a card number (SEC-006).
5. **Open the case.** On a confirmed charge only: store the upload, run the report pipeline to produce `InspectionReview`, convert with `toReportInput` (spec 06), then `LouService.open`. The homeowner gets the conversation link on screen and by email.
6. **Start.** Lou's greeting, then the time question.

## Rules
- One charge per case. A repeated click or a retried webhook must not charge twice or open two cases (idempotency key = upload hash + email + day).
- The case opens only after the charge is confirmed. If the pipeline fails after payment, the homeowner is told, a person is alerted, and the charge is refunded if the review cannot be produced in the promised time (G05 wording open).
- A report that cannot be read (scan too poor, password protected, not an inspection report) is caught at step 1 when possible. If found later, full refund and a plain email saying why.
- Reopen after the 30-day wait costs `reopen_fee_cents` ($9) and uses the same `PaymentPort` with reason `reopen`. Inside the window it is free (`reopenQuote`).
- Refunds never exceed the amount charged (`FakePayments` enforces this; the real adapter must too).
- Receipt email: provider receipt only; no marketing, no upsell (C01).

## Failure table
| Event | Homeowner sees | System does |
|---|---|---|
| Upload fails a check | What to fix, no charge | Nothing stored |
| Payment declined | Provider message, retry | No case |
| Payment ok, pipeline fails | "Taking longer than expected" | Alert; retry; refund if past the estimate by a set margin |
| Review late | `late_notice` email | `dueEmails` sends it before the estimate passes |
| Duplicate submit | Same case link | Idempotency key returns the first case |

## Requirements
INT-001 quote before payment; INT-002 upload checks; INT-003 failure and refund handling; SEC-006 no card data.
Open for Cory or counsel: refund terms (G05), the late margin, upload size limit.
