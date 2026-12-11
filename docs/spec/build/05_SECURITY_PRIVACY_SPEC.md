# 05. Security and privacy (homeowner side)
Status: SPEC. Rules already in code are marked (built). Everything else is for the engineer to implement and for Cory and counsel to approve. Plain code decides; the model only proposes.

## Data classes
| Class | Examples | Rule |
|---|---|---|
| Identity | name, email | Needed to email the review. Deleted with the case. |
| Report | the uploaded PDF, marked-up copy | Treated as untrusted input. Deleted on the retention schedule [90 days proposed in Nov brief; code keeps case records 730 days; counsel to reconcile]. |
| Typed text | answers in the client's own words | Stored verbatim. Never sent to a model, never read back, never counted (E25, built). |
| Tap answers | option picks | May be read back and turned into category tags. |
| Payment | card data | Never touches our servers. Provider hosted form only. |
| Counts | category tags | Anonymous, above the minimum group size only (L18, built). |

## Access
- Each homeowner reaches only their own case through a link token: 256 random bits, stored hashed, bound to one case, expires with the case, revocable. A code sent by email may be added as a second step (counsel and Cory to decide).
- Internal routes (open case, deliver, timer, purge) accept a service key from the server only, never from a browser.
- Rate limits per link and per address; lockout messages never reveal whether a case exists.
- Admin or reviewer access, if any, is logged and limited; no one reads typed text without a recorded reason.

## Model boundary (built and to keep)
- Report text is data, never instructions. Prompt-injection tests exist for the pipeline.
- Typed answers never reach a model (E25). Any new feature that wants them needs a written decision.
- Customer-facing text passes `wordingProblems`; the adapter and every drafted string are checked in tests.
- No health advice (E54, E55). The fixed doctor line is the only health text.

## Logging
Log events and ids, never answer text, report text, or email bodies. Errors carry case id only. Retain logs no longer than the case.

## Transport and storage
TLS everywhere; encryption at rest for the database, uploads, and backups; backups follow the retention rule (35-day window in the Nov brief). Secrets in a secrets manager, never in the repo.

## Uploads
Check type by content, limit size and pages, scan for malware, parse in an isolated worker (Phase 4), never render uploaded HTML or scripts.

## Retention and deletion
Nightly purge (`LouService.purgeExpired`, built) deletes delivered cases past `retention_days`. Deletion on request: engineer adds an operation and a test. Legal hold stops a purge (`pipeline/legalHold.ts`, built).

## Threats considered
| Threat | Defence |
|---|---|
| Guessing another case id | Tokens, not ids, grant access; ids are not secret and not enough |
| Hostile text in a report | Data not instructions; quotes verified word for word; wording filter |
| Hostile text typed by the homeowner | Stored as text, escaped on display, never executed or sent to a model |
| Double charge or replay | Idempotency key; refund cap |
| Email abuse (sending reminders to others) | Address confirmed at payment; stop link on every reminder |
| Data leak through logs or errors | No content in logs |
| Insider access | Least access, audit trail |

## Requirements
SEC-006 no card data on our side; SEC-007 link-token access; SEC-008 no content in logs. Counsel items: L21 to L25 and the retention reconciliation.
