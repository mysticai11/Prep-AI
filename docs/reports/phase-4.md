# Phase 4 Report — Polish Pass & Hardened `kuon-feed/` Pipeline

Branch: `upgrade/trusted-feed` (local commits, not pushed).

## 1. Files changed

### A. App Polish Pass (contrast, persistence, search refresh, honest copy)
- [sfxAndPdf.ts](file:///c:/Users/singh/exam/src/core/native/sfxAndPdf.ts): added `pickAndPersistMistakePhoto()` copying picked images to `${documentDirectory}mistake-photos/`.
- [FocusEngineModal.tsx](file:///c:/Users/singh/exam/src/components/engines/FocusEngineModal.tsx): wired `pickAndPersistMistakePhoto()`, fixed `t.onInk`/`t.onRose` on active pills (`2Q warm-up`, `Eye rest`, error buckets).
- [CbtPyqMockModal.tsx](file:///c:/Users/singh/exam/src/components/engines/CbtPyqMockModal.tsx), [OmrEngineModal.tsx](file:///c:/Users/singh/exam/src/components/engines/OmrEngineModal.tsx), [ClassMatrixPanel.tsx](file:///c:/Users/singh/exam/src/components/subjects/ClassMatrixPanel.tsx), [SubjectEditors.tsx](file:///c:/Users/singh/exam/src/components/subjects/SubjectEditors.tsx), [PlanSubjectSheet.tsx](file:///c:/Users/singh/exam/src/components/subjects/PlanSubjectSheet.tsx), [FsrsRecallModal.tsx](file:///c:/Users/singh/exam/src/components/engines/FsrsRecallModal.tsx): replaced `#FFFFFF` on dynamic `t.ink`/`t.rose` fills with `t.onInk`/`t.onRose`.
- [GlobalSearchModal.tsx](file:///c:/Users/singh/exam/src/components/GlobalSearchModal.tsx): applied `t.onInk` on active filter pill and updated stale copy (`27 Reference Atlas chapters` / `200+ post-2024 PYQs` → `30 study note chapters, 320 vocab items, and 267 practice questions saved offline`).
- [useExamStore.ts](file:///c:/Users/singh/exam/src/stores/useExamStore.ts): `importBackupJson()` now calls `get().rebuildSearchIndex()` immediately after restoring.

### B. Phase 4 — Hardened `kuon-feed/` (zero npm dependencies, Node 22+)
- Added [config.json](file:///c:/Users/singh/exam/kuon-feed/config.json): official allowlist (`pib.gov.in`, `dipr.jk.gov.in`, `jkssb.nic.in`, `rbi.org.in`), `maxArticlesPerRun: 6`, `secondsBetweenCalls: 13`, `maxRedirects: 5`, `dedupeWindowDays: 90`, `duplicateJaccardThreshold: 0.72`.
- Added [exams.json](file:///c:/Users/singh/exam/kuon-feed/exams.json): unverified placeholder values (`null`) pending Owner Step A (`jkssb.nic.in`).
- Added [state.json](file:///c:/Users/singh/exam/kuon-feed/state.json), [retracted.json](file:///c:/Users/singh/exam/kuon-feed/retracted.json), [README.md](file:///c:/Users/singh/exam/kuon-feed/README.md), [inbox/README.txt](file:///c:/Users/singh/exam/kuon-feed/inbox/README.txt), `packs/.gitkeep`.
- Added [lib.mjs](file:///c:/Users/singh/exam/kuon-feed/scripts/lib.mjs) & [build-pack.mjs](file:///c:/Users/singh/exam/kuon-feed/scripts/build-pack.mjs): implements all 11 checklist items from `KUON_PLAN.md`:
  1. `state.json` records processed URLs (including `[]`) only after a successful model reply.
  2. Exact dot-bounded host allowlist on feeds, inbox, and every redirect hop (`redirect: 'manual'`).
  3. Keeps `evidence` (`25..300` chars verbatim substring; rejects longer) and `sourceTitle`.
  4. Independent 2nd verifier model call (`VERIFIER_MODEL`) receives article + question + shuffled options with NO answer key, NO explanation, NO evidence label; publishes only when `supported === true`, `unambiguous === true`, and `answerIndex` matches.
  5. Fisher-Yates option shuffle updating `answerIndex`.
  6. Correct-option number/year grounding check against article text.
  7. Banned-phrase rejection (`all of the above`, `none of the above`, `both a and b`, `today`, `recently`, `the article`, `the passage`).
  8. 90-day near-duplicate rejection (exact normalized + Jaccard ≥ `0.72`).
  9. Rejections logged with reason to `rejected.json` (never published).
  10. `3×/day` schedule (`07:00`, `13:00`, `19:00 IST`), rate-limited, oldest unprocessed RSS entries first.
  11. Workflow runs `node --test test/pipeline.test.mjs` BEFORE building/publishing; `retracted.json` exposed in `manifest.json`.
- Added [daily.yml](file:///c:/Users/singh/exam/kuon-feed/.github/workflows/daily.yml) & [monthly.yml](file:///c:/Users/singh/exam/kuon-feed/.github/workflows/monthly.yml).
- Added [pipeline.test.mjs](file:///c:/Users/singh/exam/kuon-feed/test/pipeline.test.mjs): 11 `node:test` tests against local `node:http` mock servers.

## 2. Commands run + real output
- `node --test kuon-feed/test/pipeline.test.mjs` → exit 0: **11 passed (11), 0 failed** in `254ms` *(initial run caught test 8 matching `"answerIndex": 0-3` inside prompt instructions; tightened regex assertion to `/"answerIndex"\s*:\s*\d\s*[,}]/` + checked `explanation`/`EVIDENCE:` absence → 11/11 passed)*.
- `npx.cmd vitest run` → exit 0: **12 passed (12), 72 passed (72)** in `648ms`.
- `npm.cmd run verify:hygiene` → exit 0: `Hygiene guard passed (0 violations, safe-name fixtures clean).`
- `npx.cmd tsc --noEmit` → exit 0 (0 errors).

## 3. Screenshots verified (`kuon_phone`, `com.personal.kuon.debug`)
- **Light theme** (Phase 3): `Today`, `Plan`, `Subjects`, `Scores`.
- **Midnight Dark:** `Today` (`SAT 2` dark-on-periwinkle), `Plan` (`112-Day Plan`, `3 mos`, `+ 1 Week`, `Save` all crisp `#0B0F2A` on `#B6C7FF`).
- **AMOLED Black:** `KUON SEARCH` (`All` crisp `#000000` on `#8FA8FF`), `Plan` (`112-Day Plan`, `#000000` canvas, crisp buttons), `Subjects` (`Progress` `#000000` on `#8FA8FF`, `Topics` `#000000` on `#FF78A8`, `All Subjects` `#000000` on `#FFFFFF`, `J&K Culture, Folk Dances, Key GI Tags & Tourism`).

## 4. Not verified / model docs note
- **Gemini model ID & quota:** `search_web` on `ai.google.dev` returned a summary naming `gemini-3.8-flash` (5 RPM, 250k TPM, 20 RPD free tier) — summary only, primary page not opened directly. Both `GEMINI_MODEL` and `VERIFIER_MODEL` are kept in env vars (`daily.yml`) so they can be changed without editing code. Note that at 20 RPD on free tier, 3×/day runs × 6 articles could hit RPD if every article yields 2 Qs; check your live AI Studio quota during Owner Step B and tune `maxArticlesPerRun` / `GEMINI_MODEL` accordingly.
- **No live PIB / Gemini API call** was executed (no `GEMINI_API_KEY` locally; mock HTTP servers used in tests).
- **Interactive gallery picker** for `Typing Score Log` and `FocusEngineModal` mistake photos was not exercised end-to-end on device.
- **Phase 5 (`src/` feed integration)** and **Phase 6 (`com.personal.kuon` release upgrade test)** are **NOT started** because `KUON_PLAN.md` requires **Owner Step B** + **Gate 4b** (30 real published Qs, 0 wrong keys, 0 unsupported facts) before Phase 5.
- One stale already-compiled row in `study_blocks` on the emulator Day 2 still read `"25 GI Tags"` (`canonical_topics.title` is already updated; re-running `Auto-plan` replaces pending block titles).
- One button label inside `Settings` still reads `"Import PYQ Pack"` (minor future copy tweak).

## 5. Risks
- Free-tier Gemini RPD (reported ~20 RPD for `gemini-3.8-flash`) may throttle 3×/day runs; `state.json` safely retries failed articles on the next run instead of dropping them.
- `CbtPyqMockModal`, `OmrEngineModal`, `ClassMatrixPanel`, `SubjectEditors`, `PlanSubjectSheet`, and `FsrsRecallModal` were verified by TypeScript/tests rather than opening every individual modal screenshot in all 3 themes.

## 6. Owner Steps Required Next (Cannot be done by the agent)
1. **Owner Step A:** Check official `jkssb.nic.in` notification PDF for exact dates, marks, negative marking, and `95%` vs `90%` typing accuracy rule.
2. **Owner Step B (for Gate 4b → Phase 5):** Create the public GitHub repo `kuon-feed`, copy `c:\Users\singh\exam\kuon-feed\` into it, add the `GEMINI_API_KEY` secret (plus optional `GEMINI_MODEL` / `VERIFIER_MODEL` vars), run the `daily-feed` workflow, and share 30 published questions + workflow log for **Gate 4b**.
3. **Once Gate 4b passes:** I will start **Phase 5** (migration **v6**, `feed.ts` + `feedSync.ts`, `Subjects > Progress > Current Affairs`, backup inclusion, 3-theme screenshots) and then **Phase 6** (upgrade-over-previous-APK release test on emulator, `CHANGELOG`, rollback steps).
