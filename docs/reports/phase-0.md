# Phase 0 Report — Baseline

Branch: `upgrade/trusted-feed` (branched from `main` at `29df9de`) · App code (`src/`): **unchanged**

## 1. Files changed
- Extracted from user-provided `kuon-antigravity-pack.zip` (untracked): `KUON_PLAN.md`, `.agents/rules/kuon-trust.md`, `_upgrade_kit/**`.
- Modified config: `tsconfig.json` (added `exclude` for `node_modules`, `_upgrade_kit`, `kuon-feed`).
- Added config: `vitest.config.ts`, `metro.config.js` (excluding `_upgrade_kit` and `kuon-feed`).
- Added docs: `docs/BASELINE.md`, `docs/reports/phase-0.md`.

## 2. Commands run + output
- `npx.cmd vitest run` → exit `0`: **10 passed (10), 60 passed (60)** in `678ms` (with harmless Vite CJS/ESM future-loader warning for `vitest.config.ts`).
- `npm.cmd run verify:hygiene` → exit `0`: `Hygiene guard passed (0 violations, safe-name fixtures clean).`
- `npx.cmd tsc --noEmit` → exit `0` (0 errors).
- `node -e "const c = require('./metro.config.js'); console.log('METRO_BLOCKLIST_LEN=' + c.resolver.blockList.length);"` → exit `0`: `METRO_BLOCKLIST_LEN=4`.

## 3. Screenshots
None (no UI changed in Phase 0).

## 4. Not verified
- Did **not** run a Metro bundle start or Android Gradle build in Phase 0 (only verified `metro.config.js` loads cleanly via Node).
- Did **not** verify any exam rule, cutoff, notification date, PYQ source URL, or Gemini model ID (deferred to Phase 2, Owner Step A, and Phase 4).
- Did **not** run `_upgrade_kit/kuon-feed/scripts/build-pack.mjs` (draft kit only).
- Did **not** inspect the contents of `src/core/engine/*` legacy files other than `src/core/engine/scoring.ts`.
- Did **not** commit or push any files yet (awaiting Gate 0 confirmation on whether to commit the extracted `KUON_PLAN.md` / `.agents/rules/kuon-trust.md` / `_upgrade_kit/` files along with Phase 0 configs and docs).

## 5. Risks
- **Active backup restore is non-atomic and incomplete** (see `docs/BASELINE.md` §5.3) — must be fixed in Phase 1 before any risky schema changes.
- **Typing accuracy rule conflicts internally** (`95%` in `src/core/engine/scoring.ts` vs `90%` in `src/core/typing.ts` and draft `exams.json`). Do not change scoring until Owner Step A confirms.
- **Day-horizon caps** (`120` in `curriculumCompiler.ts`, `62` in `diagnosticEngine.ts`) will block Phase 3's 311-day plan until lifted.
- **Draft `_upgrade_kit/` uses unverified model ID `'gemini-3.8-flash'`** and lacks safety checks listed in Phase 4.
- **Legacy `src/core/backup/portableBackup.ts` and `src/core/native/notificationsAndBackup.ts`** reference inactive `useCoreStore` / `useLogsStore` stores; must decide whether to leave alone, migrate, or retire during Phase 1.

## 6. Questions for the owner (GATE 0)
1. Should we commit `KUON_PLAN.md`, `.agents/rules/kuon-trust.md`, and `_upgrade_kit/` into git on `upgrade/trusted-feed` alongside Phase 0's config & `docs/` files (excluding `.vscode/`)?
2. For Phase 1 (`Backup must lose nothing`), should **rebuildable** seed tables (`atlas_chapters`, `search_documents`, `search_index_fts`) be excluded from backup JSON, while backing up **all** user data plus `pyq_packs`, `pyq_passages`, `pyq_questions`, `pyq_attempt_items`, `blackbook_items` progress, and `app_prefs`?
3. When Phase 1 updates backup, should we leave the unused legacy `portableBackup.ts` / `notificationsAndBackup.ts` untouched (per "no extra refactors"), or ask before deleting them later?
4. Do you approve **Phase 0 / GATE 0** so we can start Phase 1?
