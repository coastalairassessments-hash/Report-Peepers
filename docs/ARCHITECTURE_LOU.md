# Looky Lou, homeowner side: architecture map

Pure logic, no screens, no real email, no real payments. Everything below is in `packages/domain/src/lou/`.

```
 Homeowner (web)          Your API layer (to build)                 Ports (plug real things in)
 ───────────────          ─────────────────────────                 ───────────────────────────
 taps / typed answer ──▶  LouService  ──────────────▶ CaseStore     MemoryStore now, Postgres next
 time choice              (service.ts)               EmailPort      FakeEmail now, provider next
 read-back confirm/fix        │                      PaymentPort    FakePayments now, Stripe next
 leave early / resume         ▼
                          engine.ts  (pure functions: LouCase in, LouCase out)
                              │
        ┌──────────┬──────────┼───────────┬───────────┬──────────┐
     tiers.ts   readback   complexity   schedule    layout    pricing
     pool.ts    readbackText  (pause)   emailRender reportQuestions
```

Data (edit these, not code): `data/rules/lou_settings.json`, `lou_pool.json`, `lou_pool_links.json`, `lou_pool_tags.json`, `lou_pool_options.json`, `lou_readback.json`, `lou_emails.json`, `lou_warm_lines.json`.

Fixed rules (do not change without a written decision, see docs/spec/DECISIONS.md)
- No verdicts, scores, or pass/fail (C01, C02). Lou never contacts the inspector (E44).
- Lou does not address health; the fixed doctor line is used (E54, E55).
- Typed client text is stored verbatim and never read back or sent to a model (E25).
- AI proposes, plain code decides. Every loader fails closed on bad data.
- Customer wording passes `wordingProblems` (src/integrity.ts).

Stage flow: paid, questioning, left_early, core_done, review_ready, delivered. Side paths: limited_delivered, reopened, closed. Status line has four values: Received, Reading, Waiting on you, Ready.

Specs: docs/spec/build/ (02 to 08, plus lou_api.openapi.json). The report pipeline joins through `fromReview.ts`.

Try it: `npm run demo:lou` (synthetic data, sends nothing).
Verify everything: `npm run setup:typst` once, then `npm run check`.
