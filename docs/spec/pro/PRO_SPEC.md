# Looky Lou Pro: inspector companion (PROPOSED, awaiting Cory)

Working name: Looky Lou Pro. Name and brand are placeholders until trademark clearance and Cory's choice.
Status of every item here: proposal. Nothing is a confirmed decision until Cory approves it in DECISIONS.md (E46 to E52).

## 1. What it is, in one line
A private pre-delivery check for inspectors: before a report goes to the client, Pro lists the questions a homeowner would likely ask that the draft does not yet answer.

## 2. Why inspectors would pay
- Fewer callbacks and "what does this mean" emails.
- Clients who feel informed rate the inspector better.
- A private second look, with no score and no record kept for anyone else.

## 3. What Pro does and does not do
Does:
- Reads the inspector's own draft report (PDF).
- Shows a gap list: one line per check, status found, partly found or not found, the homeowner question behind it, and what the inspector can add.
- Offers plain-words term explanations from the same library Lou uses (E36) for the inspector to paste in.
Does not:
- Write or change findings, readings or conclusions. The inspector stays the author.
- Score, grade, rank or say pass or fail (C01, C02). There is no total anywhere.
- Show the inspector anything from a homeowner's Lou conversation or review (E50).
- Rate or compare inspectors, or share an inspector's results with anyone.

## 4. Who can join (E47, E52)
Launch scope: Florida mold assessors only (Cory's field). Other states later, one at a time.
A person reviews, at beta: the assessor license on the state record, that the business is real and active, and that it is not a remediation-only business. Expiry date comes from the record. Checks run only while the license is current.

## 5. Account lifecycle (E48), implemented in packages/domain/src/pro/verification.ts
applied, documents_submitted, in_review (or needs_info, rejected), approved_unpaid, active, past_due (7-day grace), suspended, cancelled.
- Approval needs three confirmations plus a future license expiry. Fails closed.
- Daily sweep suspends on a lapsed license or an over-grace payment failure.
- A suspended or cancelled account returns only through review.

## 6. Price and credits (E49), implemented in plan.ts and credits.ts
- $15 per month. Includes a monthly set of credits (placeholder: 4).
- A credit pays for one check of up to a block of pages (placeholder: 50 pages). A 172-page report costs 4 credits.
- Plan credits last about two months, so they stack to at most about two months of credits.
- Extra credits come in packs (placeholders: 10 for $25, 30 for $60). Pack sales stay OFF until a real cost per credit is measured and every pack is priced at least a set multiple above it (placeholder: 2x).
- Reserve first, commit on success, release on failure. A failed run costs nothing. The same request twice never charges twice.
- Daily cap per account (placeholder: 10 credits) stops runaway use.
- "Tokens" in Cory's words means credits here. Raw AI tokens are an internal cost, never shown to the inspector.
- Payments are not connected (CLAUDE.md). The ledger only counts credits. A payment provider comes later, built by Johnathan.

## 7. Check catalog, data/rules/pro_checks.json
17 generic best-practice checks in 9 areas (basics, scope, findings, moisture, samples, lab, conclusions, independence, plain words). Written as a first draft for Cory's field validation. Not copied from any protected standard.
Method: the AI proposes what the draft says; plain code decides the status and builds the list ("AI proposes, plain code decides"). A check nobody ran counts as not found.

## 8. The inspector's screens (for the design pass)
1. Apply (business, license number, upload license page and entity proof)
2. Under review (status and what we need)
3. Welcome and pay
4. Home: credits left, upload a draft
5. Cost preview before running ("172 pages, 4 credits")
6. Gap list
7. Plain-words helper
8. Account (plan, credits, receipts, cancel in one tap)

## 9. Data rules (E50)
- Inspector uploads are the inspector's, kept only as long as needed (period to be set with the attorney, shorter than the homeowner 730 days), never used to train a model.
- No inspector names or report text go into industry data. Any inspector contribution to industry counts is OFF until the attorney agrees.
- The Pro code may not import any homeowner conversation, case or access code. A test enforces this.

## 10. Build order
1. Approve E46 to E52.
2. Attorney items (see PRO_REDTEAM.md).
3. Check catalog validation by Cory.
4. Design pass for the 8 screens.
5. Johnathan after IIQ alpha: wire storage, the reviewer queue, payments, the daily sweep.
6. Trial with 3 to 5 inspectors (Cory's contacts), synthetic or consented reports only, to measure cost per credit.

## 11. Reconciled with earlier records (E56, proposed)
- ADR-001 (accepted 2026-11-03): same credits model and pre-issue check. Pro waits until the homeowner product is proven.
- SUBSCRIPTION_SIDE (decided 2026-11-04): same price schedule for all, volume discounts, no grading. Added by E56: a private history of the inspector's own recurring gap types (off until attorney L19), a cheaper step-down plan (price open), and recurring gaps feeding template fixes on the IndoorIQ side from anonymous counts only. Pro never names or promotes any tool.
- Marketing line "built to become unnecessary": attorney first.

