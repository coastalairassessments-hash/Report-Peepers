> 2026-12-10: Cory approved all 17 recommended answers ("yes to all"). Edits can come later.
> Built from them: read-back sentences (`data/rules/lou_readback.json`), pool tags (`data/rules/lou_pool_tags.json`), `many_gaps_threshold` 10. Still to do: warm-line event mapping (Q9), a02/m01 with screens (Q12).

# Questions for Cory (built while you were away, 2026-12-10)

Each has my recommended answer. Say "yes to all" or change any. Nothing here blocks the next brick; every choice below is reversible and kept in data or one small function.

## Built since you left (logic only, tested, no screens)
Settings, question pool (121 of 123), time choice and tiers, fixed copy and warm lines, status line, complexity pause, read-back and "What you told me", timers and emails (with a fake clock), questions from the report, review layout, term library checks. Plan: `docs/superpowers/plans/2026-12-09-lou-settings-and-pool.md`; the later bricks followed `docs/spec/build/LOU_BUILD_SPEC.md` sections 3 to 11.

## Questions
1. Status line for the states the spec does not name. I mapped paid = Received; questioning, core_done, review_ready = Reading; left_early and reopened = Waiting on you; delivered, limited_delivered, closed = Ready. Recommend: keep.
2. Late-notice timing. The spec says the new time is sent before the promised time passes, with no lead time. I added a setting, 15 minutes before. Recommend: keep 15 (Johnathan tunes it from real timings).
3. A late timer (for example the server was down) sends only the latest reminder, not all missed ones. Recommend: keep, so nobody gets three emails at once.
4. The day-30 limited review is sent even to a client who unsubscribed from reminders, because it is their review, not a reminder. Recommend: keep.
5. Standing questions (E55) count inside the 25-question cap and come after the report's own questions. The medical question shows only when the report mentions medical information. Recommend: keep; otherwise every review would carry a medical question that does not apply.
6. Emails use placeholders for the fee, closing date and days left, so changing a setting changes the email. Recommend: keep.
7. I drafted the delivery email myself (it was not in the earlier set). Please read it in `data/rules/lou_emails.json`.
8. Read-back wording. The code is ready, but each question needs one plain "You told me ..." sentence per answer. Recommend: I draft them for the 78 tap questions, one area at a time, for your approval.
9. Which tap answers trigger which warm line (for example, which answer means "worried"). Recommend: I propose the mapping from the pool, you approve.
10. "Many gaps" for the complexity pause: the spec gives no number. Recommend: pause when the report has more than twice the top-questions count (10 gaps), as a new setting.
11. Pool tags ("what we learn") are empty, so the anonymous counts cannot count anything yet. Recommend: I draft one tag per question for your approval.
12. a02 (what the inspector promised) and m01 (rooms not looked at) take their choices from the case. Recommend: build them with the conversation screens.
13. Draft answer options for 43 tap questions are in `data/rules/lou_pool_options.json`. Please skim and change any.
14. The health-word check no longer includes "doctor", because question a19 asks about the inspector's own limits. Recommend: keep.
15. Still open from before: help contact address and reply time (recommend a Looky Lou address, reply within 1 business day), refund terms (G05), min group size (L18), second licensed reviewer, sample reports.
16. Stage moves (`packages/domain/src/lou/stages.ts`). I wrote the allowed moves from the case table in the build spec. Two I had to assume: a delivered review can go back to questioning (the client adds answers inside the 30 days, E34), and a reopened case ends at core_done and then goes through review_ready again for the "Part 2" update. Recommend: keep.
17. Review done by me only, not a separate reviewer. The chief software engineer's review should start with `packages/domain/src/lou/` and `data/rules/lou_*.json`.
