# Lou settings file and question pool Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build build-order bricks 1 and 2: the Lou settings file with a fail-closed validator, and the question pool file with its validator, so every later brick reads numbers and questions from data, not code.

**Architecture:** Two small modules in `packages/domain/src/lou/`, each a loader that reads a JSON file in `data/rules/`, validates strictly, and throws on any bad value (same pattern as `pro/plan.ts` and `pipeline/config.ts`). No state, no network, synthetic data only.

**Tech Stack:** TypeScript, vitest, `npm run typecheck`, `npx vitest run --root packages/domain`.

**Spec:** `docs/spec/build/LOU_BUILD_SPEC.md` sections 1 (settings, SET-001) and 2 (question pool, TIM-002); decisions E27 to E45.

## Global Constraints

- Settings values exactly as in spec section 1: delivery_estimate_hours 2; wait_window_days 30; link_window_days 30; reminder_days [3, 10, 25]; reopen_fee_cents 900; reopen_window_days 30; top_questions_count 5; review_questions_max 25; report_question_caps {quick 3, ten 6, take_your_time 10}; complexity_follow_up_threshold 8; extra_page_threshold 150; extra_page_cents 26; retention_days 730; checkin_days_after_delivery 7.
- Whole numbers only; fail closed (throw on any bad value).
- Pool: tier 0 to 3 only; `kind` is `tap` or `typed`; `learns` holds category tags only, never names or typed text (CNT-001); typed answers are never read by a model (CNV-007).
- No health questions in the pool (E54); question r17 stays cut.
- Synthetic data only; no deployment, payments, or contact with inspectors (CLAUDE.md).
- One task per commit; typecheck and the whole suite green before the next task.

## Review Focus

- Settings file missing a key: loader throws, naming the key.
- Settings value of the wrong type (string "30", 30.5, negative): throws.
- reminder_days not strictly increasing or longer than wait_window_days: throws.
- Pool id duplicated or follow-up pointing at a missing id: throws.
- Pool tap question with an empty options list, or `learns` tag containing a space-separated name-like free text: throws.
- A hard-coded copy of a settings number elsewhere in source: caught by the literal-scan test.

---

### Task 1: Settings file and validator (SET-001)

**Files:**
- Create: `data/rules/lou_settings.json`, `packages/domain/src/lou/settings.ts`
- Test: `packages/domain/test/lou/settings.test.ts`

**Interfaces:**
- Produces: `interface LouSettings` (the 14 keys above, `reminder_days: number[]`, `report_question_caps: { quick: number; ten: number; take_your_time: number }`) and `loadLouSettings(path?: string): LouSettings`, which throws `Error("lou_settings.json: <message>")`.

- [ ] **Step 1: Write the failing tests** in `settings.test.ts`: `loads the shipped file with the spec values` (assert each value in Global Constraints); `rejects a missing key` and `rejects a non-integer, string or negative value` (write a temp file per case, assert the thrown message names the key); `rejects reminder_days that are not increasing or exceed wait_window_days`; `no settings number is hard-coded elsewhere` (scan `packages/domain/src` excluding `lou/settings.ts` and tests for each distinct literal 900, 150, 730 as standalone numbers inside `src/lou/`; scope the scan to `src/lou/` only so older code is untouched).
- [ ] **Step 2: Run** `npx vitest run --root packages/domain test/lou/settings.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Create `data/rules/lou_settings.json`** with the Global Constraints values, and implement `loadLouSettings` in `src/lou/settings.ts` following `pro/plan.ts` (whole-number helper, one `bad()` per key).
- [ ] **Step 4: Run** the same command plus `npm run typecheck`. Expected: PASS, no type errors.
- [ ] **Step 5: Commit** `feat: Lou settings file and validator (SET-001)`.

### Task 2: Question pool validator (TIM-002)

**Files:**
- Create: `packages/domain/src/lou/pool.ts`, `packages/domain/test/lou/fixtures/pool_small.json`
- Test: `packages/domain/test/lou/pool.test.ts`

**Interfaces:**
- Produces: `interface PoolQuestion { id: string; area: string; order: number; tier: 0|1|2|3; kind: "tap"|"typed"; text: string; options?: string[]; opens?: string[]; learns: string[]; why_group: string; source: string }`, `loadLouPool(path: string): PoolQuestion[]` (throws `Error("lou_pool.json: <message>")`), and `questionsForTier(pool: PoolQuestion[], tier: 0|1|2|3): PoolQuestion[]` (all questions at or below the tier, sorted by `area` then `order`).

- [ ] **Step 1: Write the failing tests** in `pool.test.ts` using temp files built from `pool_small.json` (six valid questions across tiers 0 to 3): `loads a valid pool`; `rejects duplicate ids`; `rejects an unknown area` (areas: the seven in `docs/lou_questions/`: start, agreed, why, who, done, building, since); `rejects an opens id that does not exist`; `rejects a tap question with no options`; `rejects a tier outside 0 to 3`; `rejects a kind other than tap or typed`; `rejects a learns tag with spaces or uppercase` (tags look like `people_want:clear_explanation`); `rejects a health question` (any text matching /health|sick|ill|unwell/i, E54); `questionsForTier(pool, 1) excludes tier 2 and 3 and keeps order`.
- [ ] **Step 2: Run** `npx vitest run --root packages/domain test/lou/pool.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `loadLouPool` and `questionsForTier` in `src/lou/pool.ts`; build `pool_small.json` by hand with synthetic wording.
- [ ] **Step 4: Run** the tests, the whole suite and `npm run typecheck`. Expected: all green.
- [ ] **Step 5: Commit** `feat: Lou question pool validator (TIM-002)`.

### Task 3: Export the reviewed pool to `data/rules/lou_pool.json`

**Files:**
- Create: `scripts/export-lou-pool.mjs`, `data/rules/lou_pool.json`
- Modify: `packages/domain/test/lou/pool.test.ts` (add one test)

**Interfaces:**
- Consumes: `loadLouPool` from Task 2; the seven files in `docs/lou_questions/` (each question has an id in parentheses, Type, "Helps us learn", "Asked in", Source and "Your call").
- Produces: `data/rules/lou_pool.json` with every item marked Keep (132), r17 excluded.

- [ ] **Step 1: Write the failing test** `the shipped pool loads, has no duplicate ids, and contains no r17` (loads `data/rules/lou_pool.json`).
- [ ] **Step 2: Run** it. Expected: FAIL (file missing).
- [ ] **Step 3: Write the export script** that parses the seven markdown files into pool records (tier from "Asked in": Always 0, Quick 1, 10-minute 2, Take your time 3; kind from Type; `learns` as category tags derived by a small fixed mapping in the script, anything unmapped reported and left empty for Cory's review), skipping items marked Cut. Run it once; commit the output.
- [ ] **Step 4: Run** the test, the whole suite and typecheck. Expected: green. Any unmapped `learns` tags are listed in the script output and in `docs/CORY_TODO.md` as one line.
- [ ] **Step 5: Commit** `feat: export the reviewed question pool as data`.
