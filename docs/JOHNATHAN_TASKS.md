# Johnathan: what is built, what is yours

Start: `npm ci`, `npm run setup:typst`, `npm run check` (expect green), `npm run demo:lou` (two-minute tour).
Read: docs/ARCHITECTURE_LOU.md, docs/spec/build/LOU_BUILD_SPEC.md, docs/spec/DECISIONS.md, docs/QUESTIONS_FOR_CORY.md.

## Already built and tested (homeowner side)
Settings, question pool (121 questions, follow-ups, tags), time tiers, read-back sentences, complexity pause, stage moves, status line, email schedule and rendering, review layout, report-question selection, feedback notes, anonymous counts, fee quote, retention purge, a case engine, a service with ports, in-memory store, fake email, fake payments, SQL schema draft (`db/migrations/001_lou_cases.sql`).

## Yours, in order
1. Storage: implement `CaseStore` on Postgres using the migration. Contract test: run the same tests as `MemoryStore`. Set `delete_after` on delivery; add the nightly purge job (`LouService.purgeExpired`).
2. API: thin routes over `LouService` (open, chooseTime, answer, replyToPause, confirm, fix, leaveEarly, resume, finish, markDelivered, status). Add auth by emailed link.
3. Email: implement `EmailPort` with a provider; run `LouService.runTimer` every few minutes. Add unsubscribe handling (`unsubscribed` field).
4. Screens: conversation, read-back, review page, status line. Copy comes from the data files. Keep the four status values.
5. Report side: join the gap engine so `ReportInput` (gaps, report facts) comes from a real report. Map tap answers to report tags (`buildReview` has an empty expectations list on purpose).
6. Payments: implement `PaymentPort` in Stripe test mode. Needs Cory's written go-ahead. Use `quoteFee`.
7. Hardening: encryption at rest, access control, logging without answer text, backups, rate limits.
8. Deploy: staging first. Needs Cory's written go-ahead.

## Not yours to decide (Cory or attorney)
Terms 2 to 7, email and warm-line wording, the 43 answer-option sets, refund terms (G05), retention period, minimum group size for anonymous counts (L18), late-notice new-time rule, Pro items (E46 to E52, E56).

## Rules from CLAUDE.md
No contact with inspectors, no publishing findings, no deploys or payments without approval, no protected standards, no training on customer documents. Synthetic data only.


## Local prototype (added 2026-12-11)
`npm run demo:server --workspace packages/domain` (or `cd packages/domain && npm run demo:server`) serves http://localhost:8787: a mobile-width page that walks one synthetic case through time choice, questions, read-back and review, on fakes only (no email, payment, or database). Files: `packages/domain/demo/server.ts`, `demo/public/index.html`. Checked by a headless-browser walkthrough; no automated test yet.
