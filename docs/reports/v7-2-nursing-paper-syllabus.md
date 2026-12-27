# Kuon v7.2 Report — B.Sc. Nursing Full Paper Syllabus, Verbatim INC Gazette Extraction & Zero-Truncation Polish

## 1. Root Causes Fixed
1. **Nursing Syllabus Truncation Bug:** The horizontal `SEM I–VIII` `<ScrollView horizontal>` in `src/app/(tabs)/subjects.tsx` lacked `style={{ flexGrow: 0, flexShrink: 0 }}`, causing React Native flexbox to steal ~50% of the screen height. The same fix (`flexGrow: 0, flexShrink: 0`) was applied to every horizontal `ScrollView` across the app:
   - `src/app/(tabs)/subjects.tsx`
   - `src/components/nursing/FullPaperSyllabusView.tsx`
   - `src/components/nursing/Sem3PyqVaultView.tsx` (both Subject & Format filter rows)
   - `src/components/syllabus/MicroTargetSearchModal.tsx`
   - `src/app/(tabs)/plan.tsx`
   - `src/components/engines/MicroDrillsModal.tsx`
   - `src/components/onboarding/SetupWizardModal.tsx`
2. **Sparse B.Sc. Nursing Curriculum:** Replaced compressed 2–4 line summaries with **verbatim official INC Gazette topics** extracted from the official 451-page Gazette PDF (`F.No. 11-1/2019-INC`, July 5, 2021, English pp. 291–325):
   - **Semester III (`37` official units, `>= 280` granular topics):**
     - `MICR 201`: **15 official units** (Section A Applied Microbiology I–IV + Section B Infection Control & Safety I–XI including Patient Safety Indicators, 7 IPSG Goals, 5S/Fire/HAZMAT/Radiation Protocols, and Employee Safety/NSI/PEP).
     - `PHAR (I) 205`: **8 official units** (full drug classes, ADME/Pharmacodynamics, Schedule drugs, antimicrobials).
     - `PATH (I) 210`: **3 official units** (General Pathology, 6 Special Pathology systems, Hematological/Coagulation/Blood Bank).
     - `N-AHN (I) 215`: **11 official units** (Intro, Intraoperative, Fluid/Shock/Pain, Respiratory, GI, Cardiovascular + BCLS, Blood, Endocrine, Integumentary, Musculoskeletal, Communicable Diseases).
   - **Semester IV:** Expanded `PHAR (II) 205` (8 units + Prescribing), `PATH (II) 210 & Genetics` (7 units), `N-AHN (II) 225` (12 units).
3. **Zero-Loss Existing-Install Upgrade Sync:** Added idempotent `syncNursingSemesterToDb()` in `src/stores/useExamStore.ts` (invoked once in `hydrate()`, and inside `activateNursingWorkspace()` / `switchNursingSemester()`). Refreshes non-customized official INC units to the full verbatim topics and adds new units (`MICR 201` Units 13–15) while preserving every user-ticked subtopic and mastery status.
4. **Continuous "Full Paper Syllabus" View + Direct Unit `Schedule`:**
   - Created `src/components/nursing/FullPaperSyllabusView.tsx` — single continuous scrollable paper syllabus with fixed-height Subject Jump Bar (`done/total` counters), course headers (code, credits, hours, exam blueprint, progress bar), unit headers with inline **`SCHEDULE`** button, and full checkable official topics expanded by default.
   - Added `initialPlanMode?: boolean` to `src/components/syllabus/UnitReaderModal.tsx` so tapping **`SCHEDULE`** on any Unit header opens straight into `Remaining vs Pick specific → Today/2d/3d/5d/7d → Live Day-by-Day Preview`.
   - Set `FullPaperSyllabusView` as the default `Syllabus` screen for B.Sc. Nursing workspaces and cleared stacked header banners so ~85% of the screen is clean, readable syllabus.

## 2. Files Changed
- `src/seeds/nursing/incBscNursingCurriculum.ts`
- `src/stores/useExamStore.ts`
- `src/components/nursing/FullPaperSyllabusView.tsx` (new)
- `src/components/syllabus/UnitReaderModal.tsx`
- `src/app/(tabs)/subjects.tsx`
- `src/components/nursing/Sem3PyqVaultView.tsx`
- `src/components/syllabus/MicroTargetSearchModal.tsx`
- `src/app/(tabs)/plan.tsx`
- `src/components/engines/MicroDrillsModal.tsx`
- `src/components/onboarding/SetupWizardModal.tsx`
- `src/__tests__/incCurriculumIntegrity.test.ts`

## 3. Commands Run + Real Output
- `npx.cmd tsc --noEmit` → `TSC_EXIT=0` (`0` errors)
- `npm.cmd test` → `TEST_EXIT=0` (**29/29 test files, 163/163 tests passed** in `3.49s`)
- `npm.cmd run verify:hygiene` → `HYGIENE_EXIT=0` (`0 violations, safe-name fixtures clean`)
- `cd android; .\gradlew.bat assembleRelease` → `BUILD SUCCESSFUL in 2m 56s` (`GRADLE_EXIT=0`)
- `npm.cmd run verify:hygiene -- --apk android/app/build/outputs/apk/release/app-release.apk` → `APK_HYGIENE_EXIT=0` (`60.19 MB`)

## 4. Not Verified
- **Live `kuon_phone` emulator screenshots:** Even when booted alone with zero Gradle load, `emulator-5554` (`kuon_phone`, API 36) crashed under `-gpu swiftshader_indirect` with `FATAL: StateManager11.cpp:1197 (syncState): ! Assert failed in syncState` (Windows ANGLE/D3D11 assert). Previous `-gpu auto` boot also hung `offline`. Therefore live rendered screenshots were **not** captured in this session.
- **Physical device check:** Recommend installing `android/app/build/outputs/apk/release/app-release.apk` (`60.19 MB`) directly on your phone (or her phone) to visually confirm `FullPaperSyllabusView`, `Schedule`, `PYQ Reader`, `Today`, and `Focus Timer`.

## 5. Risks & Notes
- Existing user data is untouched; `syncNursingSemesterToDb` only refreshes `is_customized !== 1` INC unit metadata/topic lists and strictly preserves `subtopics_done_json`, `mastery_status`, `pdf_uri`, `pdf_page`, `skipped`, and all study blocks/logs.
- Git changes from v7.1 + v7.2 are **not yet committed or pushed** — ready when you confirm after testing the APK.
