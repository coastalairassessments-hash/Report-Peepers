# Cory's list (as of 2026-12-09)

Only things that need your hand, judgment or license. Everything else is built.

## Added 2026-12-09 (branch pro-inspector-companion-proposal)
18. Read the homeowner build specs (`docs/spec/build/`) and the click-through design; merge the branch to main when happy.
19. Approve or edit proposed decisions E46 to E52 and E56 (Pro). Recommend E50 and E51 first.
20. Move the repo and vault from this working space to the ArcSys GitHub account (your sign-in needed). Separation steps in E53.
21. Attorney: add Pro items, health wording (E54, E55), fee and refund wording (G05), retention terms.
22. Approve or edit the drafts: terms 2 to 7 (`docs/lou_terms.md`), emails (`docs/lou_emails.md`), warm lines (`docs/lou_warm_lines.md`). Confirm the complexity threshold start value of 8. Give the help contact address (a Looky Lou address, not another business) and pick the reply time (I recommend within 1 business day).

## Vault (private repo: report-peepers-vault)
1. Rights decisions: fill the last column of `records/RIGHTS_WORKLIST.csv` (cleared / cite_only / do_not_use). Start with the 13 likely-protected sources at the top.
2. Name a second licensed reviewer (add to `data/knowledge/reviewers.json`). Until then nothing can be approved.
3. Professional review of the 158 claims and 111 checks (all drafts). Review the 146 claims that avoid protected publishers first.
4. Say whether the 185-row and 253-row Building Enclosure lists stay as two lists or become one main list.

## Report Peepers decisions
5. (done 2026-11-07) Inspector-answers mode parked; IEP-K-001 T2 fixed; IEP-K-030 settled; answers shown beside questions.
8. Only registered reviewers' decisions count: confirm (built that way).
9. Edit and approve the draft notes in `data/rules/interview_outcomes.json`.
10. Tune the draft patterns in `data/rules/cross_checks.json` and the question wording in `gap_wording.json`.
11. Customer wording "common practice": no customer text uses it today. Decide only if you want it added anywhere.

12a. Approve or edit the five first-look messages in `data/rules/first_look_messages.json` and tune `data/rules/document_kind.json`.
12c. Approve or edit the outline wording in `data/rules/outline.json`; ask your attorney about E03 (half-price outline) before launch.
12b. Audit items 2 to 7 in `docs/ENGINEER_DEFAULTS_AUDIT.md` (one at a time with Claude).

## Needs you or a third party
12. A scanned (image-only) sample report, for testing image reading.
13. Attorney questions (L1 to L30), terms, fee, insurance.
14. Diner-couple band decision; regenerate banner background text.
15. Library entries K-034, K-037, K-045, K-055 and parked K-046..K-053.
16. 104 checklist items and lexicons; `data/rules/scope_effects.json` correction; minimum group size (L18); terms line on anonymous stats.

## Johnathan
17. Hosting and email decision records; security review.
18. Cut the reading process off from the network; build step for `workerMain.ts`.
19. Real database, file and email adapters; client screens and email intake (use `customerViewOf` and `interviewResult`).
20. Plug in a second image reader; 35-day backups.

Then: your final finishing pass, and share with Johnathan.
- As real reports arrive, check the six cross-check questions (data/rules/cross_checks.json) for wrong or odd questions (E12).
- Attorney: trademark and domain search for "Looky Lou" (E14); ask about the banner subtitle words "Independent" and "Review" (C01).
- Designer: clean up garbled sample text in the banner; decide whether the picture's X and check marks stay (E14).
- Decide who can place a legal hold on a case and what the customer is told (E17); review the legal drafts in 5 Legal before they go to the attorney.

- Decide whether Lou's conversation answers should show anywhere in the review or PDF (today they do not). (E25)
- Attorney: E26 anonymous counts wording, checkbox or not, and industry-wide-only reporting.
23. Approve or edit the draft answer options for 43 tap questions (`data/rules/lou_pool_options.json`). The other two (a02 promises, m01 skipped rooms) take their choices from the case. The "what we learn" tags are still empty and need filling before counts work.
24. Answer the 15 questions in `docs/QUESTIONS_FOR_CORY.md` (each has my recommended answer; "yes to all" works).
