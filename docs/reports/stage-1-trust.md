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
| Polish | *(this commit)* | Remove obsolete `START_FLIGHT` fire behind opening Timer modal; restrict global `SakugaOverlay.tsx` strictly to full-screen `DAY_CLEARED` and `MOCK_SUBMIT` chops | `src/app/(tabs)/index.tsx`, `src/components/SakugaOverlay.tsx`, `docs/reports/stage-1-trust.md` |

## 2. Automated Verification (Real Output)
- `npx.cmd tsc --noEmit` → exit `0` (**0 errors**)
- `npm.cmd test` → exit `0` — **Test Files 18 passed (18), Tests 104 passed (104)** in `540ms` *(+12 new granular tests over 92 baseline)*
- `npm.cmd run verify:hygiene` → exit `0` — `Hygiene guard passed (0 violations, safe-name fixtures clean).`

## 3. Not Verified (Explicit Disclosure)
- **Live emulator screenshot pass:** `kuon_phone` (`task-2953`) shut down gracefully during the final polish commit (`adb devices` currently lists no attached device), so live Stage-1 UI screenshots were **not** captured in this session:
  - Today `TODAY` jump button when browsing ahead
  - Running Timer Bar above tabs + locked presets mid-session + Reset undo bar
  - Settings `RESTORE FROM FILE` picker & Preview/Confirm panel
  - `/subject/[name]` route + Android hardware Back (`keyevent 4`) returning to `Syllabus`
  - `MicroDrillsModal` `2×2` `✓`/`×` tile stamps & `LocalInkSlash` mid-animation frames
- **Physical phone & OS integrations:** Android Doze background delivery for `expo-notifications` timer alerts, real Android document picker URIs on scoped storage, and native cold-start splash XML (`styles.xml` / `values-v31/styles.xml`) require a fresh Gradle APK build and on-device check.
- **No `git push`** and **no APK rebuild** were performed in this session.

## 4. Risks & Notes
- `tick_undo_snapshots_json` is intentionally kept out of `USER_PREF_KEYS` so the backup JSON schema stays unchanged; snapshots persist across app restarts locally but do not travel inside exported backups.
- `active_timer_notif_id` and `last_safety_backup_uri` are also local-only `app_prefs` keys.
- In `FocusEngineModal.tsx`, `expo-notifications` calls fail silently inside try/catch if notification permission is denied so the timer never crashes.
- `vitest.config.ts` emits a harmless Vite CJS/ESM future-loader warning.
- Untracked `.vscode/` remains excluded from git commits.

## 5. GATE 1 Questions for Owner
1. Would you like me to relaunch `kuon_phone` and capture the live Stage-1 screenshots (including the Android Back check on `/subject/[name]`) before you merge?
2. Ready to approve merging `fix/stage-1-trust` (or pushing it for audit) and starting **Stage 2: Feel & P1/P2 Polish**?
