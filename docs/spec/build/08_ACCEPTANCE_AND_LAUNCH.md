# 08. Acceptance and launch checklist (homeowner side)
Status: SPEC plus test map. Built means a passing test exists today.

## Test map
| Area | Requirement ids | Test files (packages/domain/test/lou) | State |
|---|---|---|---|
| Settings | SET-001 | settings.test.ts | Built |
| Question pool, follow-ups, tags | TIM-002 | pool.test.ts, tiers.test.ts | Built |
| Time tiers | TIM-001, TIM-003 | tiers.test.ts | Built |
| Warm lines | CNV-001 to CNV-007 | copy.test.ts, warm.test.ts | Built |
| Pause | CNV-008 | complexity.test.ts, engine.test.ts | Built |
| Read-back | RBK-001, RBK-002 | readback.test.ts, readbackText.test.ts | Built |
| Report questions | RPT-001 to RPT-004 | reportQuestions.test.ts, layout.test.ts, fromReview.test.ts | Built (synthetic) |
| Status and stages | STA-001, STA-002 | status.test.ts, stages.test.ts | Built |
| Delivery, reminders, reopen | DLV-001 to DLV-008, FEE-001, FEE-002 | schedule.test.ts, service.test.ts, pricing.test.ts | Built |
| Layout | LAY-001 to LAY-003 | layout.test.ts, scenarios.test.ts | Built |
| API shape | API-001, API-002 | api.test.ts | Built (spec only) |
| Storage schema | OPS-004 | schema.test.ts | Built (not run on a real database) |
| Counts | CNT-001 | counts.test.ts | Built |
| Intake and payment | INT-001 to INT-003, PAY-* | none | Not built |
| Screens | SCR-001 to SCR-004 | none | Not built |
| Security | SEC-006 to SEC-008 | none | Not built |
| Operations | OPS-005 | none | Not built |

## Definition of done for a build step
Types check, the full suite passes, the new behavior has a test that failed first, customer text passes the wording filter, no new customer wording without approval, requirement ids stay stable.

## End-to-end acceptance (all must pass on staging, synthetic data)
1. Quick, ten-minute and take-your-time homeowners each see only their tier.
2. Leaving early sends reminders on days 3, 10 and 25, then a limited review at day 30; each email sent once.
3. Finishing sends the delivery email once; status reads Ready.
4. A health statement in a report shows the fixed question and doctor line; Lou never asks for medical information.
5. A reopen inside 30 days is free; after, $9.
6. No screen, email or review contains a verdict, score, or pass/fail.
7. A homeowner cannot read another case by any route.
8. Retention purge deletes exactly the expired cases.
9. A failed email never marks itself sent.
10. Report with zero questions still produces a sensible review.

## Launch gates (public launch is Cory's call)
Cory: approves drafts (terms, emails, warm lines, 43 option sets), fee and refund terms, help contact, minimum group size.
Counsel: health wording, retention, refund wording, disclosures (docs/legal/04).
Engineer: storage, email, payments in test mode then live, security review, monitoring, restore test.
Field expert: expectation tag table, real sample reports.
