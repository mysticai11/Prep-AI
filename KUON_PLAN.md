# Kuon upgrade plan (for the Antigravity agent)

Goal: fresh current affairs for exam prep that a student can trust, without losing data or offline use.
Follow .agents/rules/kuon-trust.md. Do phases in order. One commit per step, on branch `upgrade/trusted-feed`.
Starter code is in `_upgrade_kit/`. It is a draft, only tested against a fake feed and fake model, and the app files were never compiled. Review it; do not trust it.

## Phase 0: Baseline (no app code changes)
1. Exclude `_upgrade_kit/` and `kuon-feed/` from the app's tsconfig, vitest and Metro (this config edit is allowed).
2. Run `npx vitest run`, `npm run verify:hygiene`, `npx tsc --noEmit`.
3. Read migrations.ts, the backup/restore code, schedule.ts, curriculumCompiler.ts, DESIGN.md.
4. Write docs/BASELINE.md: results, where each later change goes, and anything that differs from this plan. The spec says 60/60 tests and 0 violations.
GATE 0.

## Phase 1: Backup must lose nothing
1. List every table and mark it: user data, or rebuildable. 
2. Back up and restore all user data, including pyq_packs, pyq_passages, pyq_questions, pyq_attempt_items and blackbook_items progress.
3. Validate the whole file before writing. Restore in one transaction; a bad file changes nothing.
4. Old backup files must still restore.
Accept when tests prove: export -> wipe -> restore gives identical rows; old-format fixture restores; corrupt file leaves data untouched. Use Node's built-in node:sqlite for tests if needed.
GATE 1.

## Phase 2: Content honesty audit (change no content yet)
1. Audit notes, vocab, past questions, trap_2026_note, pyq_frequency_label, high-yield and marks weights, cutoffs and exam banners.
2. Write docs/CONTENT_AUDIT.csv: id, type, claim, source_url, supporting_line, status (verified / unsourced / wrong). Work in batches of 30.
3. A question is a "Past Q" only with exam, year and paper source. Otherwise propose the label "Practice".
4. Propose hiding or an "Unverified" label for unsourced numbers and predictions.
GATE 2: owner decides. Then apply only what was approved.

## Phase 3: Exam facts and a long plan
Needs OWNER STEP A first.
1. Use only the facts the owner confirmed. `_upgrade_kit/kuon-feed/exams.json` is from secondary sources. Do not set a question count or duration that is not in the notification.
2. Add an "Until exam date" pace. Planning date is editable; suggest 2027-11-01, the start of the tentative window.
3. Stages: foundation (to May), practice (Jun-Aug), mocks and revision (Sep to exam), short typing practice daily.
4. Keep DONE and custom blocks. Report how the current typing formula compares with the confirmed rule; do not change scoring without approval.
Accept when tests cover: 2026-12-25 to 2027-11-01 is 311 days apart; existing 6 wk to 4 mo plans are unchanged; the 04:00 rollover still holds.
GATE 3.

## Phase 4: Make the feed trustworthy (folder `kuon-feed/`, copied from the kit)
Fix these, each with a `node:test` test against a local mock that fails first:
1. state.json records processed URLs, including ones that gave no questions, only after a successful model reply.
2. Allowlist of official hosts (start: pib.gov.in, dipr.jk.gov.in, jkssb.nic.in, rbi.org.in), applied to feeds, inbox and redirects.
3. Keep `evidence` (max 300 chars; reject longer) and the source title in each item.
4. Second, independent model call gets the article and question with NO answer key. Publish only if it picks the same answer and reports it unambiguous and supported.
5. Shuffle options and update answerIndex.
6. Every number or year in the correct option must appear in the article.
7. Reject "all/none of the above", "today", "recently", "the article", "the passage".
8. Reject near-duplicates of the last 90 days.
9. Write rejections with reasons to rejected.json (never published).
10. Current code takes only 12 articles a day and PIB publishes far more. Run 3 times a day, rate-limited, oldest unprocessed first.
11. Workflow runs the tests before publishing. Retracted ids disappear from the app and its review cards.
Check the current model ids and limits in Google's docs; keep model names in variables.
GATE 4. Then OWNER STEP B.
GATE 4b (real data): give the owner 30 published questions with evidence and links. Required: 0 wrong answer keys, 0 unsupported facts. If it fails, tighten rules and repeat. Do not start Phase 5 before this passes.

## Phase 5: App integration
1. Move the kit's feed.ts and feedSync.ts into src/; add migration v5; add evidence fields to the schema and upsert (also update source_url).
2. Sync on launch and foreground, at most every 6 hours, never blocking the UI.
3. Subjects > Progress > "Current Affairs": Today, Week, Mistakes. Each question shows "AI-made, auto-checked", the source line, the source link and a Hide button. Wrong answers go to Review Mistakes.
4. If no new content for 3 days: one quiet line with the last date.
5. Exam facts from the manifest are shown with checkedOn; never change settings without a tap to confirm.
6. Add feed data to backup. Update any text claiming the app never uses the network: it now downloads, and uploads nothing.
Accept when: airplane mode works with saved items; a malformed manifest changes nothing; retraction works; tests, hygiene and tsc pass; screenshots in all 3 themes.
GATE 5.

## Phase 6: Release
On the emulator only: install the previous release APK, create data, install the new one OVER it with the same signing key, and prove the data survived. If installing over fails, stop; never uninstall to get past it.
Deliver: APK, CHANGELOG, final report, rollback steps.
GATE 6.

## Owner steps (the agent cannot do these)
- A: Read the official notification on jkssb.nic.in and confirm: dates, marks, negative marking, typing rule.
- B: Create the public repo `kuon-feed`, upload the folder, add the GEMINI_API_KEY secret, run the workflow, share the log.
- Weekly: check 10 new questions; put bad ids in retracted.json.
