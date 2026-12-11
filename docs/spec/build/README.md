# Build specs for Looky Lou (homeowner side)

Written 2026-11-27 from confirmed decisions E25 to E45. Owner: Cory. Engineer: Johnathan, after IIQ alpha.
Rules of the road (CLAUDE.md): plan first, test first, typecheck and tests green before each next step, synthetic data only, no payments, no contacting inspectors, no training on customer documents.

Files
- `LOU_BUILD_SPEC.md`: what to build, brick by brick, with rules, settings, states, emails and acceptance tests.
- `docs/spec/requirements.csv`: stable IDs. New rows this session: TIM, CNV, RPT, RBK, STA, DLV, FEE, LAY, TRM, SUP, CNT, SET (38 rows). Never renumber.
- `docs/spec/DECISIONS.md`: the why. Every spec item cites its decision.

How to read an item: Decision (why) / Rules (what) / Data (where the numbers or text live) / Done when (tests) / Status (built or not) / Owner.
