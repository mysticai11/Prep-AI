# Universal Multi-Step Onboarding, Syllabus Intelligence & Multi-Track Spreader — Report

**Branch:** `feat/universal-onboarding` (local only, NOT pushed to `origin/main` yet)
**Base:** `origin/main` at `0885371`
**Status:** Phases A–C complete, `tsc` + `vitest` (23/23, 132/132) + `verify:hygiene` green. Stopped at **GATE** before pushing or rebuilding APK.

---

## 1. Files changed & commits

| Commit | Summary |
| :--- | :--- |
| `07063b6` | `docs(rules): add zero-native-dialog and universal exam-agnostic guardrails to AGENTS.md` — applied the approved `/learn` update. |
| `7464c3a` | `feat(onboarding-a): upgraded syllabus parser, duration recommender, 3-phase spreader, and 3-category templates` — upgraded `src/core/syllabusImport/parseSyllabus.ts` (decimal outlines `1.1`/`1.1.1`, `Module`/`Chapter`/`Week`/`Track` headings, inline `(hrs)`/`(marks)` hints, dense comma-packed paragraph splitting, duplicate merging, `SAMPLE_SYLLABUS_TEXTS`); added pure `src/core/onboarding/durationRecommender.ts`, `src/core/onboarding/intelligentSpreader.ts`, `src/core/onboarding/onboardingGuard.ts`, `src/seeds/universalTemplates.ts` (`Competitive`, `College & Academic`, `Skills & Tech`), `src/__tests__/onboardingPlanner.test.ts` (10/10), and expanded `src/__tests__/syllabusImport.test.ts` (8/8). |
| `c95848d` | `feat(onboarding-b): additive MIGRATION_V8, backup v8 compat, and store wizard actions` — idempotent `MIGRATION_V8` (`workspaces.profile_json`, `study_blocks.track_kind`), `src/db/repository.ts`, `src/core/backup/sqliteBackup.ts` (`onboarding_completed` in `USER_PREF_KEYS` + backward-compatible Zod defaults), and `src/stores/useExamStore.ts` (`openSetupWizard`, `dismissSetupWizard`, `updateWorkspaceProfile`, `completeOnboardingWizard`, `respreadRemainingPlan`). |
| Phase C | `feat(onboarding-c): 5-step SetupWizardModal, adaptive Drills, Side Track rows, and Plan re-spread` — created `src/components/onboarding/SetupWizardModal.tsx` (flat Swiss-editorial v6 UI, zero shadows/gradients/emoji, zero `Alert.alert`), wired `src/app/_layout.tsx`, `src/components/SwissSwipeBlock.tsx` (`SIDE · <SUBJECT>` eyebrow), `src/app/(tabs)/index.tsx` (`+ NEW STUDY PLAN (WIZARD)` in Switcher + `Run Setup Wizard` in Settings), `src/app/(tabs)/plan.tsx` (`Re-spread remaining` in Audit sheet), and `src/app/(tabs)/drills.tsx` (adaptive `PRACTICE` view when Speed Drills disabled, Typing Log gated by `enableTyping`). |

**Schema / Backup impact:** Strictly additive `MIGRATION_V8` (`profile_json` DEFAULT `'{}'`, `track_kind` DEFAULT `'PRIMARY'`). Existing user logs and older v2–v7 JSON backups continue restoring cleanly (verified by `src/__tests__/backupIntegrity.test.ts` 7/7). Zero new npm dependencies.

---

## 2. Commands run + real output

- `npx.cmd tsc --noEmit` → exit `0` (`TSC_EXIT=0`, 0 errors)
- `npm.cmd test` → exit `0` (`TEST_EXIT=0`):
  - **Test Files:** `23 passed (23)`
  - **Tests:** `132 passed (132)` in `1.52s`
  - Includes `onboardingPlanner.test.ts` (10/10), `syllabusImport.test.ts` (8/8), and real SQLite `backupIntegrity.test.ts` (7/7)
- `npm.cmd run verify:hygiene` → exit `0` (`HYGIENE_EXIT=0`):
  - `Hygiene guard passed (0 violations, safe-name fixtures clean).`

---

## 3. Not verified

- **Live visual walkthrough on `kuon_phone` emulator** (emulator daemon closed cleanly on server restart before Phase C; not yet rebooted for screenshot capture).
- **Physical Android device testing** of:
  - Fresh install launching Step 1 automatically
  - Uploading a real `.docx` file via `DocumentPicker` from Step 2
  - Pasting a real university/exam PDF syllabus into Step 2
  - Combined `Semester + DSA Side Track` plan rendered on `Today`, `Plan`, and adaptive `Drills`
- **Fresh Gradle release APK** containing `feat/universal-onboarding`.
- `SyllabusImportModal.tsx` legacy token modernization was left untouched in this pass to keep the diff focused on the new `SetupWizardModal` and avoid risking existing secondary import flows.

---

## 4. Risks

- **Keyboard overlap on small Android screens in Steps 2 & 3:** `SetupWizardModal` wraps content in `KeyboardAvoidingView behavior="height"` and `ScrollView keyboardShouldPersistTaps="handled"`. Verify scrolling behavior once on the physical phone APK.
- **Very tight manual horizons (e.g., 80 topics in 7 days):** The zero-drop spreader intentionally keeps all 80 topics inside Phase 1 (expanding daily slots cleanly) while Step 4 displays a Rose `OVERLOADED` warning with the exact required hours/day so users aren't surprised.

---

## 5. Questions for the owner (GATE)

1. Approve merging `feat/universal-onboarding` into `main` and pushing to `origin/main`?
2. Would you like me to:
   - **Boot `kuon_phone` and capture live screenshots** of Steps 1–5 + the generated `Semester + DSA` workspace first, **or**
   - **Build the fresh release APK** right away so you can test the entire new onboarding directly on your phone?
