# Kuon Core Redesign — Phase A–E Report (`feat/kuon-core-redesign`)

**Branch:** `feat/kuon-core-redesign` (branched from `upgrade/trusted-feed` at `e27d214`, local only — not pushed)  
**Date:** 2026-12-26  
**Goal:** Simplify Kuon to 5 core daily study instruments with Calm Editorial Minimalism (3 tabs: `Today`, `Syllabus`, `Drills`), wall-clock timer, editable syllabus with offline `.docx`/text import, and 11 procedural "Sharp Start" drills — without deleting any user data.

---

## 1. Files Changed

### Earlier Commits on `feat/kuon-core-redesign`
- **`ffc5b7f` (Phase A — Schema v6, Guarded Sync, Contrast Tokens, Backup v4):** `DESIGN.md`, `AGENTS.md`, `src/theme/tokens.ts` (`onDone`, `onText`, `getContrastRatio`), `src/db/migrations.ts` (additive Migration v6: `workspaces` cols `is_custom`, `is_customized`, `source_filename`, `imported_at`; `drill_sessions` table + `idx_drill_date`), `src/db/repository.ts`, `src/core/backup/sqliteBackup.ts` (v4, backward compatible with v2/v3), `src/stores/useSakugaStore.ts` (`sakuga_enabled` default `false`), `src/components/SakugaOverlay.tsx`, `src/stores/useExamStore.ts`.
- **`e0aa993` (Phase B — Offline Syllabus Importer & Multi-Subject Scheduler):** `package.json` / `package-lock.json` (`fflate@0.8.4` exact), `src/core/syllabusImport/parseSyllabus.ts`, `src/core/syllabusImport/docxReader.ts`, `src/core/syllabusImport/spreadScheduler.ts`, `src/core/native/syllabusFilePicker.ts`, `src/components/syllabus/SyllabusImportModal.tsx`.
- **`129c010` (Phase C — Calm 3-Tab Shell, Wall-Clock Timer, Unified Syllabus):** `src/app/(tabs)/_layout.tsx` (3 tabs; `plan` and `scores` hidden via `href: null`), `src/app/_layout.tsx`, `src/components/SwissSwipeBlock.tsx`, `src/core/timerEngine.ts`, `src/components/engines/FocusEngineModal.tsx`, `src/app/(tabs)/index.tsx`, `src/app/(tabs)/subjects.tsx`, `src/components/GlobalSearchModal.tsx`, `src/components/subjects/ClassMatrixPanel.tsx`, `src/components/engines/TypingLabModal.tsx`.
- **`1043ba5` (Phase D — 11 Dynamic Procedural Drills, Keypad Mode, Drills Tab):** `src/core/drills.ts`, `src/components/engines/MicroDrillsModal.tsx`, `src/app/(tabs)/drills.tsx`.

### Phase E (Final Verification, Fixes & Tests)
- `src/core/syllabusImport/docxReader.ts`: Changed `stripRtf` fonttbl/header group removal replacement from `''` to `' '` so preceding control words (e.g., `\ansi`) never fuse into following text (`\ansiPhysics`).
- `src/app/(tabs)/index.tsx`: Removed invalid `shareBackupJsonFile` import from legacy `notificationsAndBackup.ts`; implemented inline `expo-file-system` + `expo-sharing` backup export with alert fallback.
- `src/app/(tabs)/subjects.tsx`: Fixed `ClassMatrixPanel` props (`config`, `classes`, `subjectTopics`, `onOpenCustomize`).
- `src/stores/useExamStore.ts`: Removed duplicate `getLogicalStudyDate` import; fixed `buildInitialCourseClasses(cfg)` call.
- `src/__tests__/v4Engines.test.ts`: Updated drill catalog assertion from `9` to `11` dynamic Speed/Reas decks and verified `correctAnswer` / `isNumericAnswer`.
- `src/__tests__/backupIntegrity.test.ts`: Extended round-trip test to schema v6 (`drill_sessions`, 4 new `workspaces` cols, `sakuga_enabled` pref).
- `src/__tests__/syllabusImport.test.ts`: Fixed RTF fixture syntax (`\\par Optics\\par`) and asserted both `Physics` and `Optics`.
- Added test suites: `src/__tests__/dynamicDrills.test.ts`, `src/__tests__/timerAndSync.test.ts`, `src/__tests__/wcagContrast.test.ts`.
- Added report: `docs/reports/core-redesign.md`.

---

## 2. Commands Run + Real Output

### Automated Checks (all exit 0)
- **`npx.cmd vitest run`** → `VITEST_EXIT=0`
  - `Test Files  16 passed (16)`
  - `Tests  86 passed (86)`
  - `Duration  1.51s`
- **`npm.cmd run verify:hygiene`** → `HYGIENE_EXIT=0`
  - `Hygiene guard passed (0 violations, safe-name fixtures clean).`
- **`npx.cmd tsc --noEmit`** → `TSC_EXIT=0` (0 errors)

### Metro Bundle (`kuon_phone` Dev Client)
- `npx.cmd expo start --dev-client --clear --port 8081`
- `Android Bundled 23651ms node_modules\expo-router\entry.js (2421 modules)` (`fflate@0.8.4` bundled cleanly with zero errors).

### Release APK Build (`arm64-v8a`)
- `Set-Location c:\Users\singh\exam\android; .\gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a --no-daemon`
- `> Task :app:createBundleReleaseJsAndAssets` (succeeded)
- `BUILD SUCCESSFUL in 3m 44s`
- `616 actionable tasks: 35 executed, 581 up-to-date`
- **APK Path:** `C:\Users\singh\exam\android\app\build\outputs\apk\release\app-release.apk`
- **Size:** `61287173` bytes (`58.45 MB`)
- **Timestamp:** `2026-12-26 00:44:04 +05:30`
- **SHA-256:** `7620FCDEE9C3497F4557CF51607E6EC954170D4391E2F3834ADAD823E6B9F61F`

---

## 3. Screenshots Verified (Live on `kuon_phone`, `com.personal.kuon.debug`)

All captured and visually inspected via `read_file` in **AMOLED Black** theme:
- **`emu_today_1.png` (`Today`):** Existing user data survived migration v6 (`Day 4 · Mon, Jan 4`, `2/4 done · 205m planned`, `Maths Hero — Class 04`). Clean masthead, `4dp` left accent rails, zero title truncation, high-contrast `t.onRose` on `Start Timer`, 3 bottom tabs (`Today`, `Syllabus`, `Drills`).
- **`emu_keypad.png` (`Today` expanded subtopics):** Inline checkable subtopics (`Hide topics ▲`, 5 crisp rows with square checkboxes, zero clipping/truncation).
- **`emu_syllabus.png` (`Syllabus`):** `Maths Hero` Class Matrix (`01–04` Cobalt Done, `05` Rose Next, `06–90` Upcoming), `Import File`, `Spread Days`, `+ Subject`, `Class Mode`, `Notes`, `Rename`, `Remove`.
- **`emu_drills_2.png` (`Free Study Timer`):** `24:55` tabular countdown, `Timer | Stopwatch` segmented control, `15m / 25m / 45m / 60m / +5m`, `Reset / Resume`, `Finish & Save Session`, `Zen` pill, `Close`.
- **`emu_drills_tab.png` (`Drills`):** Strict zero-fake-defaults (`—` Today, `—` Best s/Q, `—` Accuracy), `Start 2-Min Sharp Start`, `4-Option Tap | Number Keypad`, `SPEED MATHS (6)` grid.
- **`emu_drills.png` (`SakugaOverlay`):** Caught live `DAY 4 CLEARED` impact frame (verified in source that `sakuga_enabled` defaults to `'0'` / `false`).

---

## 4. Not Verified

- **Light**, **Midnight Dark**, and **Zen Dim** live emulator screenshots were not captured (stopped sending synthetic taps after active interaction appeared on the mirrored emulator).
- **Import File Preview** (`.docx` picker/preview flow), **Number Keypad** inside `MicroDrillsModal`, and **Typing Score Log** modal were not visually captured live on the emulator.
- Physical Android phone installation/smoke test of the newly built `app-release.apk` (`58.45 MB`).
- `git push` was not run (local-only per instruction).

---

## 5. Risks

- **17 untouched legacy files** remain in the repository from before the core redesign (left untouched on disk for zero-risk cleanup later).
- **`kuon-feed` integration** remains paused by owner (`upgrade/trusted-feed` / `mysticai11/kuon-feed`).
- **Sakuga toggle on emulator debug DB:** `useSakugaStore.ts` defaults `sakuga_enabled` to `'0'`, so the live `DAY 4 CLEARED` overlay on `com.personal.kuon.debug` indicates `sakuga_enabled` was previously turned on in that debug DB's `app_prefs`.

---

## 6. Questions for the Owner

1. After testing the new APK (`app-release.apk`) on your phone, would you like to merge `feat/kuon-core-redesign` into `main` and push to GitHub?
2. Should we delete the 17 unused legacy UI/engine files in a dedicated cleanup commit later, or keep them on disk?
