# 06. Joining the report pipeline to the homeowner conversation
Status: ADAPTER BUILT (`src/lou/fromReview.ts`, tested). Real reports and the gap engine run end to end only on synthetic data.

## The seam
Pipeline (existing): upload, read, extract claims, build `InspectionReview` (questions, done well, not expected, held back).
Homeowner side (new): `toReportInput({ review, claims, stated })` returns `ReportInput { gaps, facts }`, which `LouService.open` stores on the case.

## Mapping
| Pipeline | Homeowner side | Rule |
|---|---|---|
| `ReviewQuestion.id, text, why` | gap id, text, why | Both strings must pass `wordingProblems` or the conversion fails whole |
| `kind` + `topic` | `tags` | Lowercase category tags only, never free text |
| `material`, `placement`, `kind` | `importance` 1 to 10 | Base by kind (contradiction 6, consistency 5, checklist 5, map 5, pack 5, scope 4, context 3), +3 if material, +1 if page one |
| claims where `claim_type = "health"` | `facts.health_statements` | Shown as stated, with the fixed question and doctor line (E55) |
| pipeline checks | `facts.states_credentials`, `states_basis`, `mentions_medical` | Supplied by the caller; see open items |
| `held_back` | not passed | Held-back questions never reach the homeowner |

## What the homeowner side does with it
`selectReportQuestions` caps by time choice (quick 3, ten 6, take_your_time 10); the rest still appear in the review (RPT-002). `buildLayout` orders top 5, more up to 25 with an "N more" notice, adds the standing questions when the report does not state the answer, and adds health-statement items.

## Open items (need Cory, the field expert, or the engineer)
1. **Tap answers to report tags.** `buildReview` passes no expectations yet. Needs a table from pool tags (for example `tools_used`, `sampling`) to the adapter's topic tags, so what the homeowner expected moves matching gaps up. Source: field expert (input I2). Until then ordering is by importance only.
2. **The "can you share it" line.** `ReviewQuestion.request` is not carried over; the layout has no field for it. Decide whether it belongs under the question.
3. **Deriving the three "stated" flags** from the report (credentials, basis, medical) is a pipeline check that does not exist yet. Today the caller passes them.
4. **`have_record` and `from_image`** change the wording of a question; confirm the adapter should pass the text through unchanged (it does now).
5. **Real reports.** Only synthetic cases have been tried (input I1).
6. **Zero questions.** A clean report yields a review with only standing questions and a thank-you. Cory should see that case.

## Requirements
INTG-001 adapter fails closed on any wording problem and never passes held-back questions.
