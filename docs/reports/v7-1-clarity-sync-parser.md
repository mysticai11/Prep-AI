# Kuon v7.1 Report — Direct Unit Scheduling, Subtopic-Exact Sync, Airy Readers & Safe PDF/Word Parser

## 1. Files Changed
### Schema, Repository, Backup & Core Engines (Pure TS)
- `src/db/migrations.ts` — Additive idempotent `MIGRATION_V10` (`study_blocks.target_subtopics_json TEXT`).
- `src/db/repository.ts` — Added `target_subtopics_json` to `DbStudyBlockRow`, `upsertStudyBlocksForWorkspace`, `updateStudyBlockRow`, `insertStudyBlockRow`, and `loadFullBackupData`.
- `src/core/backup/sqliteBackup.ts` — Added `target_subtopics_json` schema field and atomic restore column.
- `src/core/syllabusSearchTarget.ts` — Added `splitListIntoDays`, `applyScopedSubtopicsCompletion`, and subtopic-splitting `buildMicroTargetBlocks` (`targetSubtopics` per block; `includeRevision` defaults to `groups.size > 1` so 1-unit N-day splits stay clean).
- `src/core/syllabusImport/pdfReader.ts` — New pure-TS offline PDF text extractor & readability gate (8 MB cap, 240 stream cap, `/Encrypt` rejection, `fflate` `unzlibSync`/`inflateSync`, `Tj`/`TJ` extraction, `isBinaryOrGarbledText`).
- `src/core/native/syllabusFilePicker.ts` — Pre-read 8 MB check, `yieldToUi()`, `application/pdf`, `%PDF-` magic detection, binary/garbled guard, friendly errors.
- `src/stores/useExamStore.ts` — Added `scheduleUnitMicroPlan`, persisted `target_subtopics_json`, and updated `toggleBlockDone` to check off only scoped subtopics (`OKAY` while partial, `SOLID` + revision blocks when 100% done; lossless untick snapshot restore).

### UI Screens & Modals
- `src/components/syllabus/UnitReaderModal.tsx` — New full-screen airy Unit Reader with subtopic checkboxes, inline `Schedule Unit / Subtopics` (`Remaining` vs `Pick specific`, `Today/2d/3d/5d/7d`, `30/45/60/90m`, Day-by-Day preview, `Open Today`/`Open Plan`).
- `src/app/subject/[name].tsx` — Scannable unit rows (rail + title + progress + chevron) opening `UnitReaderModal`; edit/reorder/add-to-day only in `Edit` mode.
- `src/app/(tabs)/subjects.tsx` — Single `SEARCH & PLAN UNITS` button (removed duplicate header Search icon).
- `src/components/syllabus/MicroTargetSearchModal.tsx` — Passes `remainingSubtopics` on whole-unit selections.
- `src/components/syllabus/SyllabusImportModal.tsx` — Migrated to flagship `useTokens()`, added `ActivityIndicator`, inline Rose error banner with paste-focus link, `.pdf` support, and 12-topic preview cap per subject.
- `src/components/nursing/Sem3PyqVaultView.tsx` — Clean scannable PYQ list + dedicated full-screen Airy PYQ Reader modal.
- `src/app/(tabs)/index.tsx` — Ultra-clean 3-zone `Today` (removed horizon bar, consolidated overdue / urgent `<= 3d` test into at most 1 strip, scoped `getSubtopicProps` to `target_subtopics_json`).
- `src/app/(tabs)/plan.tsx` — Added `TOMORROW | THIS WEEK` horizon strip.
- `src/components/engines/DrainingClockStage.tsx` — Removed colliding `VernierRuler` & top-right badge; widened clock plate padding with single `%` readout inside caption.
- `src/components/engines/ChronoDialStage.tsx` — Adjusted dial radius & padding.
- `src/components/engines/FocusEngineModal.tsx` — Scoped checklist to `target_subtopics_json` when present.

### Tests Added
- `src/__tests__/targetSubtopicsSync.test.ts` (5 tests)
- `src/__tests__/pdfReader.test.ts` (5 tests)

## 2. Commands Run + Output
- `npx.cmd tsc --noEmit` → `TSC_EXIT=0` (`0` errors)
- `npm.cmd test` → `TEST_EXIT=0` (**29/29 test files, 162/162 tests passed** in `4.49s`)
- `npm.cmd run verify:hygiene` → `HYGIENE_EXIT=0` (`0 violations, safe-name fixtures clean`)
- `cd android; .\gradlew.bat assembleRelease` → `BUILD SUCCESSFUL in 3m 45s` (`GRADLE_EXIT=0`)
- `npm.cmd run verify:hygiene -- --apk android/app/build/outputs/apk/release/app-release.apk` → `APK_HYGIENE_EXIT=0` (`60.16 MB`)

## 3. Screenshots
- Not captured (see Not Verified below).

## 4. Not Verified
- **Live `kuon_phone` emulator visual audit:** `emulator-5554` (`kuon_phone`, API 36) stayed `offline` for ~6 minutes during cold boot (`-no-snapshot-save -gpu auto`) alongside Gradle, so `adb install` and screencaps were skipped after cancelling the hung emulator process.
- On-device testing of real scanned/encrypted/complex university PDFs and `.docx` files via Android DocumentPicker.

## 5. Risks
- Pure-TS PDF extraction supports standard uncompressed and `FlateDecode` `Tj`/`TJ` text streams offline; PDFs with CID/Identity-H custom ToUnicode CMaps or scanned images will intentionally trigger the friendly fallback error asking the user to paste text or convert to `.docx`/`.txt`.
- Because `kuon_phone` did not boot in this session, visual spacing/contrast on the new `UnitReaderModal`, `Sem3PyqVaultView` reader, `SyllabusImportModal`, and decluttered `DrainingClockStage` should be checked on your phone with the new APK.

## 6. Next / Questions for Owner
- Install `android/app/build/outputs/apk/release/app-release.apk` (`60.16 MB`) and test: (a) opening a Subject → Unit → `Schedule Unit / Subtopics` for 3 days → ticking Day 1 on `Today` and confirming only Day 1's subtopics are checked in the main syllabus; (b) opening a PYQ in the full-screen reader; (c) importing a `.pdf` / `.docx`.
- Let me know if you want these v7.1 changes committed & pushed to GitHub.
