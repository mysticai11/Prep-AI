# Stage 4 Report — Branded In-App Dialogs & Offline Exam Sheet (GATE 4)

**Branch:** `feat/stage-4-exam-sheet` (local only, NOT pushed to `origin/main` yet)
**Base:** `origin/main` at `fd39277` (Stage 3 merged & pushed)
**Status:** Code complete, automated checks green, `ExamSheetModal` + offline PNG export verified live on `kuon_phone`. Stopped at **GATE 4**.

---

## 1. Files changed & commits

| Commit | Summary |
| :--- | :--- |
| `20b61ed` | `feat(ui): replace all 30 native Alert.alert dialogs with KuonDialogHost and hygiene guard` — created pure `src/stores/useDialogStore.ts` (`inferDialogTone`, `showKuonAlert`, `dismissKuonAlert`), unit tests `src/__tests__/dialogStore.test.ts` (6/6), themed flat modal host `src/components/KuonDialogHost.tsx` mounted in `src/app/_layout.tsx` (`RootShell`), replaced all **30** native `Alert.alert` calls across 12 files (`index.tsx`, `plan.tsx`, `subjects.tsx`, `subject/[name].tsx`, `FocusEngineModal.tsx`, `MicroDrillsModal.tsx`, `CbtPyqMockModal.tsx`, `OmrEngineModal.tsx`, `TypingLabModal.tsx`, `SubjectEditors.tsx`, `SyllabusImportModal.tsx`, `sfxAndPdf.ts`), and added a permanent anti-`Alert.alert` check to `scripts/verify-hygiene.mjs`. |
| `c07d170` | `feat(stage4): offline Exam Sheet poster engine, preview modal, and PNG export` — created failing-first `src/__tests__/examSheet.test.ts` (5/5), pure `src/core/examSheet.ts` (`TIMED` solid vs `TICKED` outlined vs `MISSED` blank, strict zero double-counting, zero fake defaults), `src/components/engines/ExamSheetModal.tsx` (`LIGHT | MID | OLED` paper finish selector, pure RN `View` poster geometry, offline PNG export via Skia `makeImageFromView` + `FileSystem.File.write` + `Sharing.shareAsync`), wired into `src/app/(tabs)/plan.tsx` (`SHEET` button) and `src/app/(tabs)/index.tsx` Settings (`EXAM SHEET POSTER` button). |

**Schema / Backup impact:** Zero SQLite schema changes, zero backup JSON format changes, zero new npm dependencies.

---

## 2. Commands run + real output

### Anti-native-alert hygiene guard proof (fail-closed)
Temporarily injected `Alert.alert('guard-test');` into `src/_tmp_alert_guard_test.ts`:
- `npm.cmd run verify:hygiene` → exit `1` (`GUARD_INJECTED_EXIT=1`):
  ```
  HYGIENE GUARD FAILED:
    - Native Alert.alert forbidden in src\_tmp_alert_guard_test.ts — use showKuonAlert from src/stores/useDialogStore.ts
  ```
Removed `src/_tmp_alert_guard_test.ts`:
- `npm.cmd run verify:hygiene` → exit `0` (`GUARD_CLEAN_EXIT=0`):
  ```
  Hygiene guard passed (0 violations, safe-name fixtures clean).
  ```

### Typecheck, Tests & Hygiene (at `c07d170`)
- `npx.cmd tsc --noEmit` → exit `0` (`TSC_EXIT=0`, 0 errors)
- `npm.cmd test` → exit `0` (`TEST_EXIT=0`):
  - **Test Files:** `22 passed (22)`
  - **Tests:** `121 passed (121)` (includes `dialogStore.test.ts` 6/6 and `examSheet.test.ts` 5/5)
  - **Duration:** `1.67s`
- `npm.cmd run verify:hygiene` → exit `0` (`HYGIENE_EXIT=0`)

---

## 3. Live screenshots verified on `kuon_phone` (`com.personal.kuon.debug`)

- **Plan & Midnight Settings entry points** (`s4_plan_p2.png`): `PLAN` shows `SHEET` + `SET DATE`; Midnight `SETTINGS` shows `EXAM SHEET POSTER` directly below `TYPING SCORE LOG`.
- **Exam Sheet — Midnight paper finish** (`s4_sheet_open.png`): `KUON` wordmark, `EXAM SHEET`, `JKSSB Junior Assistant` (`2027-01-01 → 2027-01-30`), 3-column ledger (`TIMED: 16h` · `TICKED: 8h 15m` · `INKED: 8/30`), legend (`TIMED` solid / `TICKED` outlined / `MISSED` blank / `CLEARED`), and live `D01`–`D18` rows (including the `13m` timed stroke on `D10` from our earlier Draining Clock run).
- **Exam Sheet — Light paper finish** (`s4_sheet_export.png`): Crisp white editorial paper with Cobalt solid/outlined strokes and high-contrast typography.
- **Exam Sheet — OLED paper finish** (`s4_back_plan.png`): Pure `#000000` canvas with sharp hairline rows and Cobalt strokes.
- **Offline PNG Export verified end-to-end** (`s4_after_export.png`):
  - `makeImageFromView` wrote a real **`137 KB`** PNG to app cache: `cache/kuon-exam-sheet-jkssb-2026-12-26.png`.
  - Android native `Sharing image` preview displayed the full-height `D01`–`D30` poster including `SYLLABUS 10/63` and `KUON · 2026-12-26` colophon with zero truncation or blank holes.

---

## 4. Not verified

- **Live `KuonDialogHost` screenshot on top of an open `<Sheet>`/`<Modal>` on `kuon_phone`:** Android emulator exited to the launcher during scripted navigation before triggering `Rebuild` inside the `AUDIT` sheet. Verify once on the physical device APK that `KuonDialogHost` floats cleanly on top of open sheets/modals (especially `FocusEngineModal` and `AUDIT`).
- **Manually clicking all 30 individual `showKuonAlert` triggers.**
- **Airplane-mode export test on a physical Android phone** (verified on emulator with offline Skia + local cache write).
- **Fresh Gradle release APK** after Stages 3 & 4 changes.
- **Note on remaining OS chrome:** Native Android share sheet (`Sharing.shareAsync`), file picker (`expo-document-picker`), and OS notification permission prompt remain system-owned UI by Android design. Every in-app alert, warning, error, confirmation, and toast is now 100% Kuon-themed.

---

## 5. Risks

- **Modal z-order on Android:** `KuonDialogHost` uses a root `<Modal>` mounted inside `RootShell`. On most Android builds a later-shown `<Modal>` renders above earlier ones, but if an alert fired from inside an already-open `<Modal>` ever renders behind it on a specific OEM skin, we should add a modal-scoped portal fallback.

---

## 6. Questions for the owner (GATE 4)

1. Approve merging `feat/stage-4-exam-sheet` into `main` and pushing to `origin/main`?
2. Should I build the **updated release APK** right now so you can test **Stages 1–4 + Kuon-branded dialogs + Offline Exam Sheet** directly on your phone?
