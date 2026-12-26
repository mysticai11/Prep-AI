# Stage 3 Report — Signature Moments (GATE 3)

**Branch:** `feat/stage-3-signature` (local only, NOT pushed to `origin/main` yet)
**Base:** `origin/main` at `028b076` (Stage 2)
**Status:** Code complete, automated checks green, live screenshots verified on `kuon_phone` (Android 16 emulator). Stopped at **GATE 3**.

---

## 1. Files changed & commits

| Commit | Summary |
| :--- | :--- |
| `9d08c6f` | `feat(stage3-1): proportional day-to-scale block heights and live running ink fill` — added pure `src/core/dayScale.ts`, failing-first `src/__tests__/dayScale.test.ts` (3/3), `drainingClockEnabled` / `drainingClockEdge` / `dayToScaleEnabled` prefs in `src/stores/useSakugaStore.ts`, wired `scaleHeight` & `liveFillProgress` into `src/components/SwissSwipeBlock.tsx`, `src/app/(tabs)/index.tsx`, and Settings toggles. |
| `21c18c5` | `feat(stage3-2): Draining Clock with dual-clipped split-color 112sp digits and 83ms hand-cut cel edge` — added `src/components/engines/DrainingClockStage.tsx` and integrated it into `src/components/engines/FocusEngineModal.tsx` with `initialTargetSecRef` overtime tracking and `HAND-CUT | STRAIGHT` toggle. |
| `86c2c81` | `fix(stage3): UI-thread Skia cel-ink edge, reduced-motion sync, and default notification sound` — upgraded `DrainingClockStage.tsx` to 100% UI-thread Reanimated (`withRepeat` + 3 pre-built Skia `<Path>` nodes with `useDerivedValue` opacities, zero per-frame React re-renders), synced in-app `reducedMotion` pref, hid horizon edge at `0%` / `100%`, centered caption with `paddingHorizontal: 16`, and fixed `expo-notifications` custom sound `'default'` error in `src/core/native/timerNotifications.ts` (removed `sound: 'default'` from channel config and set `content.sound: true`). |

**Schema / Backup impact:** Zero SQLite schema changes, zero backup JSON format changes, zero new npm dependencies. Stage 3 toggles live locally in `app_prefs` outside `USER_PREF_KEYS`.

---

## 2. Commands run + real output (at `86c2c81`)

- `npx.cmd tsc --noEmit` → exit `0` (`TSC_EXIT=0`, 0 errors)
- `npm.cmd test` → exit `0` (`TEST_EXIT=0`):
  - **Test Files:** `20 passed (20)`
  - **Tests:** `110 passed (110)`
  - **Duration:** `728ms` (includes `src/__tests__/dayScale.test.ts` 3/3)
- `npm.cmd run verify:hygiene` → exit `0` (`HYGIENE_EXIT=0`):
  - `Hygiene guard passed (0 violations, safe-name fixtures clean).`

---

## 3. Live screenshots verified on `kuon_phone` (Android 16 emulator, `1280x2856`)

All captured from the live debug dev client (`com.personal.kuon.debug`) connected to Metro `localhost:8081`:

- **Draining Clock — `80%` Cobalt + `HAND-CUT` cel-ink edge** (`s3_overtime_final.png`): Jagged Cobalt `#2B3FCB` 2D cel-ink brush horizon animating on the UI thread via Skia + Reanimated, `47:58` white digits, Swiss left ruler ticks, `ELAPSED 12:02`, `15M–60M` visibly dimmed/locked while elapsed > 0, zero red notification error banner.
- **Draining Clock — `81%` Rose `#B4265A` Overtime (`+5M`)** (`s3_zen_final.png`): Instant flip from Cobalt to Rose `#B4265A` on `+5M` with `HAND-CUT` brush horizon, `OVERTIME · 81%`, `ADDED +5 MINUTES.` notice bar, `OVERTIME · ELAPSED 12:04`, `52:56` white digits.
- **Draining Clock — Pure `#000000` AMOLED Zen Mode** (`s3_post_close.png`): Pure black canvas, light status bar icons, task title, single descending `3dp` Rose `#B4265A` horizon line above `52:56` white digits.
- **Draining Clock — `100%` Full State** (`s3_dc_zen.png`): Flush top rule with horizon edge hidden at `100%`, crisp `01:00:00` white digits, zero red notification error banner.
- **Day Drawn to Scale — Light Theme (Day 10)** (`s3_final_overtime.png`): Single solid Cobalt `NEXT` (`60 MIN`), queued blocks stepped proportionally (`65 MIN` > `45 MIN` > `35 MIN`), exact `64dp` vertical numeral column alignment, zero title truncation.
- **Day Drawn to Scale — Midnight Theme (Day 10)** (`s3_mid_final.png`): Midnight `#0B0F2A` canvas, `65 MIN` Cobalt `NEXT`, `45 MIN` > `35 MIN` proportional rows, `railAccent` `#6F87FB` accents on `0/5`, `DONE 1`, and progress segment.
- **Settings Sheet** (`s3_settings_open.png`): `THEME` (`AUTO | LIGHT | MID | OLED`), `Cel-ink VFX (Sakuga)`, `Draining clock`, `Day drawn to scale`, `Sound effects`, `Start date`, `TYPING SCORE LOG`, and `OFFLINE BACKUP (JSON V5)` (`EXPORT` / `RESTORE FROM FILE`).
- **Today `CLEARED` & `STARTS IN 6D`** (`s3_day5_scale.png`): Day 3 `CLEARED` chop badge and `STARTS IN 6D` cleanly on its own Rose line.
- **App Drawer Icon** (`s3_after_zen.png`): Kuon Concept A icon rendered cleanly on Pixel launcher.

---

## 4. Not verified

- **50% mid-digit split-color crossing** visually captured at exactly `50%` (code uses dual clipped layers anchored `bottom: 0` with identical `112sp` pinned widths; verified at `80%`, `81%`, and `100%` on emulator, not captured mid-digit at `~50%`).
- **`STRAIGHT` `2dp` edge variant** screenshot (toggle exists and logic branches cleanly, not separately screenshotted below `100%`).
- **Physical-phone 60fps / dropped-frame profiling** (only verified on `kuon_phone` Android 16 emulator).
- **Android OS 200% font-scaling setting** toggled live during Stage 3 verification.
- **In-app Reduced Motion 1-minute step quantization** toggled live on emulator (covered by unit test in `src/__tests__/dayScale.test.ts` and shared `reduced` flag in `DrainingClockStage.tsx`).
- **Fresh Gradle release APK** build after Stage 3 changes.
- **Yellow `__DEV__` LogBox warning toast** ("Open debugger to view warnings") appears in dev client only; not inspected in debugger during this pass (release APKs never show LogBox).

---

## 5. Risks

- **Mid-digit split pixel alignment on unusual screen densities / font scales:** `PinnedDigits` uses fixed `52dp` digit / `26dp` colon slots with `allowFontScaling={false}` so upper/lower clipped layers stay aligned. Verify once on the owner's physical phone after APK install.
- **Emulator vs. physical GPU perf for Skia `<Canvas>`:** Keeping 3 pre-built static `<Path>` nodes and animating only scalar `opacity` on the UI thread minimizes GPU overhead, but confirm zero jank on a real Android phone.

---

## 6. Questions for the owner (GATE 3)

1. Approve merging `feat/stage-3-signature` into `main` and pushing to `origin/main`?
2. Which do you want next?
   - **Stage 4:** Offline **Exam Sheet** poster export (built from your real session history, solid timed strokes / outlined ticked-only strokes / blank missed days, works in airplane mode).
   - **Build the updated release APK** right now so you can test Stages 1–3 on your phone before Stage 4.
