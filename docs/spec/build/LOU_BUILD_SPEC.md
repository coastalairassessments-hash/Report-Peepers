# Looky Lou build spec (homeowner side)

Status key: BUILT = in the repo and tested. SPEC = written here, not built. OPEN = needs Cory or the attorney first.

## 0. The shape of one case (after payment) , MOVES BUILT (src/lou/stages.ts)

States for the client conversation and delivery (adds to the existing case state machine; never replaces it):

| State | Meaning | Moves on when |
|---|---|---|
| paid | Payment verified, email confirmed | Lou greeting shown |
| questioning | Lou is asking | client finishes core questions, or leaves |
| left_early | Client left with core questions unanswered | client returns, or day 30 |
| core_done | Client finished the core (Always and Quick, plus the follow-ups their answers opened) | review is ready |
| review_ready | Analysis passed the automatic gates (ADR-006) | delivery email sent |
| delivered | Review emailed | link closes 30 days after delivery |
| limited_delivered | Day 30 reached with core unanswered; limited review sent | client reopens (fee) or retention ends |
| reopened | Client paid the reopen fee; another 30 days | client finishes, then updated review |
| closed | Link closed; review stays on file for retention | retention purge |

Clock anchors as recorded: the 30-day wait (E38) and the reminder days 3, 10, 25 (E40) count from the day the client leaves with core questions unanswered. The 30-day "add more answers" window (E34) counts from delivery. Johnathan: store both dates on the case; confirm with Cory if any test case is unclear.

## 1. Settings (SET-001) , BUILT (src/lou/settings.ts, data/rules/lou_settings.json)
One file `data/rules/lou_settings.json`, validated at load (fail closed, whole numbers, like `pipeline.json`):

| Key | Value | Decision |
|---|---|---|
| delivery_estimate_hours | 2 (Johnathan sets from timings) | E28-7, E38 |
| wait_window_days | 30 | E38 |
| link_window_days | 30 | E34 |
| reminder_days | [3, 10, 25] | E40 |
| reopen_fee_cents | 900 | E41 |
| reopen_window_days | 30 | E41 |
| top_questions_count | 5 | E42 |
| review_questions_max | 25 | E42 |
| report_question_caps | {quick: 3, ten: 6, take_your_time: 10} | E33 |
| complexity_follow_up_threshold | 8 (proposed start, tune from timings) | E39 |
| extra_page_threshold / extra_page_cents | 150 / 26 | E06 |
| retention_days | 730 | E18 |
| checkin_days_after_delivery | 7 | E28-11 |

Done when: a test loads the file, rejects each bad value, and a second test proves no number above is hard-coded elsewhere (search the source for each literal).

## 2. The question pool as data (TIM-002) , BUILT for 121 of 123 questions (src/lou/pool.ts, data/rules/lou_pool.json); answer options are drafts awaiting Cory; a02 and m01 take choices from the case
Source: the reviewed pool (132 items, all marked Keep), now in the review page and `docs/lou_questions/`. Export once to `data/rules/lou_pool.json`, one record per question:

```json
{ "id": "w05", "area": "conditions", "order": 5, "tier": 1,
  "kind": "tap", "text": "...", "options": ["..."],
  "opens": ["w05a"], "learns": ["people_want:clear_explanation"],
  "why_group": "conditions", "source": "ask" }
```
- `tier`: 0 Always, 1 Quick (about 5 minutes), 2 10-minute, 3 Take your time. A client sees questions at or below their tier.
- `kind`: `tap` or `typed`. Typed answers are stored word for word, never read by a model (CNV-007).
- `learns`: category tags only (CNT-001).
- Done when: a validator rejects duplicate ids, unknown areas, a follow-up that points nowhere, a tap question with no options, and any tier outside 0 to 3. The existing conversation walker (`interview/conversation.ts`) reads this file.

## 3. Brick A: time choice and tiers (TIM-001 to TIM-003) , LOGIC BUILT (packages/domain/src/lou/tiers.ts); screens not built
Decision: E32, E30. Rules: after the greeting and the how-are-you check-in, show three buttons: Quick (about 5 minutes), 10-minute, Take your time, each with a one-line explanation. Save the tier on the case. The walker only offers questions at or below the tier. The client can raise or lower it at any point; nothing already answered is lost.
Done when: a Quick client never sees a tier 2 or 3 question; changing to Take your time adds the missing questions without repeating answered ones; the choice is on the case record.

## 4. Brick B: the friendly rules (CNV-001 to CNV-007) , LOGIC BUILT (copy.ts, data/rules/lou_warm_lines.json); screens not built
- Greeting text is fixed: "Hi, I'm Lou, a computer program that reads your report. Thanks for letting me help you with this. I'd like to hear your side too. Skip anything you'd rather not answer." (E28-1)
- One why-I-ask line per group, from `lou_conversation.json` (E28-2).
- Skip, back and change, finish later, progress on every screen; answer saved on tap (E28-3). BUILT in the engine; the screens must use it.
- Term help: tap a term, show approved library text only (E28-5, E36, section 10).
- Warm lines: plain code picks from the approved set by tap answers (E28-6). OPEN: the set is not drafted.
- No fear words or upsells: the existing wording filter runs on every customer sentence (E28-12). Done when the filter test covers the greeting, why-lines, warm lines and emails.

## 5. Brick C: complexity pause (CNV-008) , LOGIC BUILT (complexity.ts)
When follow-ups opened by the client's answers exceed `complexity_follow_up_threshold`, or the report has many gaps, show: "Can you give me a few more minutes, or would you rather finish later by link?" Yes continues. Later: state left_early and the clock starts.
Done when: a scripted client who opens many follow-ups sees the pause once, not repeatedly; choosing later sets left_early and sends the link.

## 6. Brick D: questions from the report (RPT-001 to RPT-003) , LOGIC BUILT (reportQuestions.ts); not yet joined to the gap engine
Inputs: the analysis gap list (existing `inspection/gapQuestions`) and the client's tap answers on expectations (E45). Rules: gaps touching what the client expected go first; many gaps go on one tap screen "Which of these matter most to you?"; the number asked is capped by tier (3, 6, 10); every gap not asked still appears in the review (RPT-002); no sentence calls the report good or bad.
Done when: ordering test (expected-first), cap test per tier, "not asked still in review" test, and a hostile-text test proving typed text never reaches matching.
Note: the pool needs tap options for the expectations that matter most (E45). OPEN: Claude to check coverage.

## 7. Brick E: read-back and "What you told me" (RBK-001, RBK-002) , LOGIC BUILT (readback.ts); point wording still to draft
- Before the close screen: about six points from confirmed tap answers, each worded plainly with "That's right" and "Fix this" (optional step).
- "Fix this" re-asks that question; the point stays out until confirmed.
- The review's "What you told me" lists only confirmed points, worded as theirs, labeled "your recollection", never copying typed text (E35).
Done when: an unconfirmed point never reaches the review; typed text never appears in it; the label is present.

## 8. Brick F: close screen and status line (STA-001, STA-002) , LOGIC BUILT (status.ts, copy.ts)
- Close screen text is fixed: "I'm still looking it over. Thank you, and I'll send it over when I'm finished." Same for every client; no progress bar (E31).
- Status line values: Received, Reading, Waiting on you, Ready. Mapped from case state: paid and analysis = Reading; left_early = Waiting on you; delivered = Ready. Never shows more detail.
Done when: every state maps to exactly one value; no case shows an empty status.

## 9. Brick G: delivery, reminders, limited review, reopen (DLV-001 to DLV-008, FEE-001, FEE-002) , LOGIC BUILT (schedule.ts, data/rules/lou_emails.json); no email sending, no payments
Timers run once a day (like `purgeExpired`). All emails carry a link, never the questions; replies are not read; the client's email is confirmed before payment.

| Email | Sent when | Notes |
|---|---|---|
| Delivery | review_ready | Link to review and to reopen questions; says the closing date (30 days after delivery); states the $9 reopen terms |
| Late notice | estimate will be missed | New time given before the promised time passes (DLV-003) |
| Reminder day 3, 10, 25 | left_early and core still unanswered | One-tap unsubscribe; stops on finish; day 25 says 5 days left; wording OPEN |
| Limited review | day 30, core unanswered | Full review plus plain limited notice; reopen offer |
| Updated review | client finishes after a limited review | "Part 2"; the reopen fee applies only after day 30 (E41) |
| Check-in | 7 days after delivery, only if ticked | Three tap links; nothing sent after (E28-11) |
| Failure and refund | unreadable file or our failure | Free retry; refund if it still fails; terms OPEN (G05) |

Rules: content problems never hold a review; missing client answers can, up to 30 days (E30 addendum, E38). The delivery estimate shown before payment reads: "Your review is emailed within about 2 hours after you finish Lou's questions." (DLV-001). Fees are for the same service, no upsells (FEE-002).
Done when (tests with a fake clock): day 3, 10 and 25 reminders each send once and stop after finish or unsubscribe; day 30 sends the limited review exactly once; a client who finishes on day 29 is delivered normally; the reopen fee gates only post-day-30 reopening; a replayed timer never sends a duplicate email.
Payments: not in the first slice. Entitlement stays a yes or no fact (ADR-001); the reopen fee is the same credit mechanism with a settings value.

## 10. Brick H: review layout (LAY-001 to LAY-003) , LOGIC BUILT (layout.ts, feedback.ts)
Order: Your top questions to ask your inspector (5) / More questions you may want to ask (to 25 total, ordered by importance, with "N more" notice if more exist) / marked-up report / What you told me / ready-to-send note for the inspector / thank-you / full detail. "Did I get something wrong?" on every finding saves a note with the case and a thank-you; it changes nothing automatically; no one replies to each one.
The ready-to-send note is friendly and non-accusatory; the client sends it; we never contact inspectors (E44-1).
Standing questions (RPT-004, E55): three questions about the inspector's license and training, how they reached their conclusion, and any medical information relied on appear in the note and the "More questions" list when the report does not already state the answer. Lou never asks the homeowner for medical information. If the report itself makes a health statement, Lou shows it as stated and adds the question "What is this health statement based on, and are you qualified to make it?" with the fixed doctor line; no verdict.
Done when: layout order test; cap and notice test (26 gaps shows 25 plus "1 more"); the button saves a note without altering the review.

## 11. Term library (TRM-001) , BUILT (terms.ts checks every drafted term); approvals pending
File `docs/lou_terms.md` holds the drafts. Approved: moisture reading, types of water. Awaiting approval: spore count. Not drafted: scope of work, air sample, thermal camera, visible growth, remediation. Format per term: what it is / where it fits and what to expect / one question to ask / one line linking neighbors. Moisture is taught as water vapor, absorbed moisture, bulk water, with a dry reference. No published standard is named. Done when: a test fails any term lacking one of the three parts, and the wording filter passes all of them.

## 12. Support and safety (SUP-001 to SUP-004) , COPY BUILT (support.ts: health line, five privacy lines); help contact and refund terms open
- Failure path: kind message, free retry, automatic refund if it still fails (terms OPEN).
- Health: Lou does not ask about or respond to health (E54). The question r17 is cut from the pool. No detection and no safe-line reply are built. APPROVED (E54): one fixed line in the limits statement already shown at the start (E28-1): "Lou can't speak to health. For health questions, please talk to your doctor." The reason-for-inspection option "A concern about health or comfort" (`data/rules/lou_conversation.json`) is a plain reason choice; KEPT by Cory 2026-12-09; Lou does not respond to it.
- One help contact with a stated reply time for service problems (not report questions). OPEN: address and reply time.
- Privacy note: five plain lines on the payment screen and in the greeting (kept two years then deleted; only the client and our software see it; never sold; no AI reads typed text; answers counted without names). Attorney approves final wording.

## 13. Anonymous counts (CNT-001) , LOGIC BUILT (counts.ts); counting refuses to run until the minimum group size is set (L18)
After a case closes, write one row of category tags only: `{area, question_id_tag, answer_tag, gap_tag}` with no case id, no dates finer than the month, no text. Reports show industry-wide totals only and hide groups below the minimum size (L18, OPEN number). Never used to train a model.
Done when: a test scans the row type for any free-text field and fails if one exists; a test proves small groups are hidden.

## 14. Spanish (E44) , PARKED until beta readiness
Fixed Lou text and questions translated once by Cory's translator; quotes stay English beside a short Spanish explanation from approved library text; only English reports analyzed. Nothing to build now except keeping every customer-facing string in data files so it can be translated.

## 14b. The rest of the spec set (added 2026-12-11)
Case engine and service with ports: BUILT (`engine.ts`, `service.ts`; see docs/ARCHITECTURE_LOU.md).
- `02_INTAKE_AND_PAYMENT_SPEC.md`: upload, quote, pay, open case, failures and refunds.
- `03_SCREENS_SPEC.md`: twelve screens, rules, known gaps.
- `lou_api.openapi.json`: the API, tested against the service (`api.test.ts`).
- `05_SECURITY_PRIVACY_SPEC.md`: data classes, access, logging, threats.
- `06_REPORT_INTEGRATION_SPEC.md`: adapter BUILT (`fromReview.ts`), open items.
- `07_OPERATIONS_SPEC.md`: jobs, failure modes, monitoring, releases.
- `08_ACCEPTANCE_AND_LAUNCH.md`: test map, end-to-end acceptance, launch gates.

## 15. Build order for Johnathan
(Items 1 to 8 are done as logic. The next stages, in order: storage on Postgres, API routes, email adapter and timer job, screens, report-side join, payments in test mode, hardening, staging. See docs/JOHNATHAN_TASKS.md.)
1. Settings file and validator (SET-001).
2. Question pool file and validator (section 2).
3. Time choice and tiers (Brick A).
4. Friendly rules and screens (Brick B) with the existing engine.
5. Complexity pause, report questions, read-back (Bricks C, D, E).
6. Close screen and status (Brick F).
7. Timers and emails behind an email port, with a fake clock (Brick G).
8. Review layout (Brick H), then support, then counts.
Each brick: write the tests first, keep typecheck and the whole suite green, one brick per commit.

## 16. Still needs Cory or the attorney before the matching brick
- Email wording: DRAFTED in `docs/lou_emails.md` (Cory to approve, then attorney). Failure and refund terms still open (G05).
- Remaining terms: DRAFTED in `docs/lou_terms.md` (Cory to approve). The safe line is gone (E54). Warm-line set: DRAFTED in `docs/lou_warm_lines.md` (Cory to approve).
- Complexity threshold: proposed starting value 8 opened follow-ups, a setting not code; tune from the first timed runs. Minimum group size (L18) stays with the attorney.
- Refund terms (G05); deletion on request; the customer notice for a legal hold (L34).
- Help contact and reply time.
- Attorney: L21 to L23, L31 to L37, fee wording, counts wording.
