# Kuon Stage 1 — Trust & Local Ink Report (GATE 1)

**Branch:** `fix/stage-1-trust` (branched from `main` at `ec591ec`)  
**Remote:** Local commits only (**NO `git push`**).  
**Constraints honoured:** Zero SQLite schema changes, zero backup JSON format changes, zero new npm dependencies (`expo-notifications`, `expo-document-picker`, and `expo-file-system` were already installed). `src/core/` remains pure TypeScript.

## 1. Commits & Files Changed (Failing Test First TDD)
| Item | Commit | Summary | Files Changed |
| :--- | :--- | :--- | :--- |
| P0 #1 | `1f465bf` | Separate `todayDay` (`start_date` + `04:00` study date) from `viewedDay`; anchor overdue & recovery to `todayDay`; add `TODAY` jump button & `AppState` rollover listener | `src/core/trustAudit.ts`, `src/stores/useExamStore.ts`, `src/app/(tabs)/index.tsx`, `src/app/(tabs)/plan.tsx`, `src/__tests__/trustAudit.test.ts` (3 failing tests written first → passed) |
| P0 #2 | `7759e87` | Lock `15M–60M` presets once elapsed > 0; Reset confirmation (≥ 60s) + 6s inline Undo; explicit mode-switch pause notice; overwrite guard alert; local notification at zero; persistent `RunningTimerBar` above tab bar | `src/core/timerEngine.ts`, `src/core/native/timerNotifications.ts`, `src/stores/useExamStore.ts`, `src/components/engines/FocusEngineModal.tsx`, `src/app/(tabs)/_layout.tsx`, `src/__tests__/timerAndSync.test.ts` (2 failing tests written first → passed) |
| P0 #3 | `243af6c` | Lossless untick snapshots (cap 20, stored in `app_prefs` outside `USER_PREF_KEYS`); exact subtopic/mastery restore & selective `PENDING` revision cleanup; `6000ms` Undo toast clearing stale actions; per-`blockId` `pendingCutTimersRef` `Map` | `src/core/tickUndo.ts`, `src/stores/useExamStore.ts`, `src/app/_layout.tsx`, `src/app/(tabs)/index.tsx`, `src/__tests__/tickUndo.test.ts` (failing suite written first → 4/4 passed) |
| P0 #4 | `1596519` | Read-only backup preview (`previewBackupPayload`); Settings `RESTORE FROM FILE` (`expo-document-picker`) + collapsible `PASTE JSON` fallback; Preview & Confirm card saving `kuon-pre-restore-safety-<ts>.json` before atomic restore | `src/core/backup/sqliteBackup.ts`, `src/app/(tabs)/index.tsx`, `src/__tests__/backupIntegrity.test.ts` (2 failing tests written first → passed) |
| P0 #5 | `df5da66` | Extract Level 2 Subject Detail into dedicated Expo Router route `src/app/subject/[name].tsx` so Android hardware Back & predictive back natively return to `Syllabus` | `src/app/subject/[name].tsx`, `src/app/(tabs)/subjects.tsx`, `src/app/_layout.tsx` |
| Audit #6 | `415207e` | Pure surface-aware ink resolver (`resolveCutInkColors`), row-owned `LocalInkSlash` (`3 × 83ms = 249ms`), `MOTION.cutReorderDelayMs = 260`, local class-cell flash, persistent `2×2` `✓`/`×` sprint tile stamps | `src/core/inkContrast.ts`, `src/components/LocalInkSlash.tsx`, `src/theme/tokens.ts`, `src/components/SwissSwipeBlock.tsx`, `src/app/(tabs)/index.tsx`, `src/components/subjects/ClassMatrixPanel.tsx`, `src/components/engines/MicroDrillsModal.tsx`, `src/__tests__/wcagContrast.test.ts` (failing suite written first → 4/4 passed) |
| Polish | `931dba0` | Remove obsolete `START_FLIGHT` fire behind opening Timer modal; restrict global `SakugaOverlay.tsx` strictly to full-screen `DAY_CLEARED` and `MOCK_SUBMIT` chops | `src/app/(tabs)/index.tsx`, `src/components/SakugaOverlay.tsx`, `docs/reports/stage-1-trust.md` |
| Fix | *(this commit)* | Replace `SafeAreaView` with explicit `useSafeAreaInsets()` padding in `src/app/subject/[name].tsx` after live screenshot caught header/status-bar overlap; put `STARTS IN XD` on its own clean line in `Today` | `src/app/subject/[name].tsx`, `src/app/(tabs)/index.tsx`, `docs/reports/stage-1-trust.md` |

## 2. Automated Verification (Real Output)
- `npx.cmd tsc --noEmit` → exit `0` (**0 errors**)
- `npm.cmd test` → exit `0` — **Test Files 18 passed (18), Tests 104 passed (104)** in `666ms` *(+12 new granular tests over 92 baseline)*
- `npm.cmd run verify:hygiene` → exit `0` — `Hygiene guard passed (0 violations, safe-name fixtures clean).`

## 3. Live Emulator Verification (`kuon_phone`, 1280×2856)
- **P0 #1 (`s1_today2.png`, `s1_today_browsed.png`) — Verified:** Launched on `DAY 1 · FRI, JAN 1 · 3/3 · 140M · STARTS IN 6D` (`start_date = 2027-01-01` vs `2026-12-26`) with **0 fake overdue items**. Browsing ahead to Day 2 displayed the outlined Rose **`TODAY`** jump button with **0 fake overdue items**. Fixed orphan `6D` line wrap onto its own label line.
- **P0 #4 (`s1_verify_settings.png`) — Verified:** Flat `0dp`-radius `SETTINGS` sheet displays `EXPORT` + **`RESTORE FROM FILE`** cleanly under `OFFLINE BACKUP (JSON V5)`.
- **P0 #5 (`s1_back_real.png`) — Bug caught & fixed:** `/subject/Maths` rendered cleanly with the **90-cell `Maths Hero` `Tally` (`4 OF 90`, Cobalt done, Rose `Next: C03`)**, and caught a status-bar top-inset collision (`← MATHS` overlapping `1:04`). Fixed with explicit `useSafeAreaInsets()` top/bottom padding.

## 4. Not Verified (Explicit Disclosure)
- **Re-capture after safe-area & `STARTS IN XD` fix:** Not re-captured on `kuon_phone` due to Fast Refresh/adb restart timing when navigating from `Syllabus` → `Maths`.
- **Single Android Back press inside `/subject/Maths`:** Automated `adb` tap timing hit `Today` before confirming the pop directly on `/subject/Maths`. Please verify hardware Back once on-device after merging or on the next build.
- **Not visually captured on-device:** `Timer` modal (locked presets mid-session + Reset undo + `RunningTimerBar`), `MicroDrillsModal` `2×2` `✓`/`×` tile stamps, and `LocalInkSlash` mid-animation frames.
- **Physical phone & OS integrations:** Android Doze background delivery for `expo-notifications` timer alerts, real Android document picker URIs on scoped storage, and native cold-start splash XML (`styles.xml` / `values-v31/styles.xml`) require a fresh Gradle APK build and on-device check.
- **No `git push`** and **no APK rebuild** were performed in this session.

## 5. GATE 1 Questions for Owner
1. Ready to approve merging `fix/stage-1-trust` into `main` (and pushing if you want an updated audit commit on GitHub)?
2. Ready to proceed to **Stage 2: Feel & P1/P2 Polish** (press states everywhere, push `NEXT` to tomorrow, toasts above sheets, honest `Plan`/`Drills` headers, sprint clock pause, `<48dp` target audit, System theme, and hand-drawn Cut)?
