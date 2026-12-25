# Kuon Phase 0 Baseline (`upgrade/trusted-feed`)

Recorded: **2026-12-25** (IST) · Base commit on `main`: `29df9de` · Branch: `upgrade/trusted-feed` · Node `v22.16.0` · npm `10.9.2`

No app code (`src/`) was modified in Phase 0. Only tool-exclusion configs (`tsconfig.json`, `vitest.config.ts`, `metro.config.js`), this baseline doc, and `docs/reports/phase-0.md` were added/updated.

---

## 1. Baseline Verification Results (Exact Output)

| Command | Exit | Result |
| :--- | :--- | :--- |
| `npx.cmd vitest run` | `0` | **10 passed (10), 60 passed (60)** in `678ms` |
| `npm.cmd run verify:hygiene` | `0` | **0 violations**, safe-name fixtures clean |
| `npx.cmd tsc --noEmit` | `0` | **0 errors** |
| `node -e "const c = require('./metro.config.js'); console.log('METRO_BLOCKLIST_LEN=' + c.resolver.blockList.length);"` | `0` | `METRO_BLOCKLIST_LEN=4` (2 Expo defaults + `_upgrade_kit` + `kuon-feed`) |

Raw `vitest` output:
```text
(!) Your Vite config uses features that are unsupported by `configLoader: 'native'`, which is planned to become the default in a future major version of Vite:
  - ESM syntax in a file loaded as CommonJS (vitest.config.ts:1:1). Use a `.mjs` extension or set `"type": "module"` in the closest package.json
Set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` to suppress this warning.

 RUN  v5.1.2 C:/Users/singh/exam

 ✓ src/__tests__/v4ClassMode.test.ts (10 tests) 23ms
 ✓ src/__tests__/studyDate.test.ts (4 tests) 9ms
 ✓ src/__tests__/scoring.test.ts (5 tests) 8ms
 ✓ src/__tests__/rescheduler.test.ts (4 tests) 28ms
 ✓ src/__tests__/v4Engines.test.ts (7 tests) 18ms
 ✓ src/__tests__/v4RebrandAndBackup.test.ts (2 tests) 13ms
 ✓ src/__tests__/v3Diagnostic.test.ts (5 tests) 8ms
 ✓ src/__tests__/v2Engines.test.ts (9 tests) 12ms
 ✓ src/__tests__/engines.test.ts (8 tests) 24ms
 ✓ src/__tests__/v4CurriculumAndGraph.test.ts (6 tests) 16ms

 Test Files  10 passed (10)
      Tests  60 passed (60)
   Start at  20:41:00
   Duration  678ms (transform 67%, import 24%, tests 6%, worker 3%)
```

Raw `verify:hygiene` output:
```text
> kuon@1.0.0 verify:hygiene
> node scripts/verify-hygiene.mjs

Hygiene guard passed (0 violations, safe-name fixtures clean).
```

Spec match: **60/60 tests and 0 hygiene violations** confirmed.

---

## 2. Config Exclusions Applied

- **`tsconfig.json`**: added `"exclude": ["node_modules", "_upgrade_kit", "kuon-feed"]`.
- **`vitest.config.ts`** *(new — none existed previously)*: extends `configDefaults.exclude` with `'_upgrade_kit/**'` and `'kuon-feed/**'`.
- **`metro.config.js`** *(new — none existed previously)*: extends `expo/metro-config` `getDefaultConfig(__dirname)` `resolver.blockList` with escaped absolute-path regexes for `_upgrade_kit` and `kuon-feed`.

---

## 3. SQLite Schema Inventory (Schema v4, `src/db/migrations.ts`)

21 regular tables + 1 capability-checked FTS5 virtual table (`search_index_fts`):

| Table | Added | Preliminary Class (finalized in Phase 1) |
| :--- | :--- | :--- |
| `schema_migrations` | v1 | System / schema version |
| `workspaces` | v1 | User data (settings, dates, pace, NCC, Urdu toggle) |
| `canonical_topics` | v1 (+v2, v3, v4 cols) | Mixed: user mastery, skipped, PDF links, `subtopics_done_json`, `diagnostic_band`, custom/customized topics |
| `workspace_topics` | v1 | Mixed: user links & `is_delta` flags for custom/edited topics |
| `study_blocks` | v1 (+v4 cols) | User data (`DONE`, `is_custom`, `class_number`, `pushed_from_day`) |
| `vocab_daily` | v1 | User data |
| `cheat_sheets` | v1 | User data |
| `fsrs_cards` | v1 (+v3 cols) | User data |
| `mock_attempts` | v1 (+v3 cols) | User data |
| `typing_sessions` | v1 (+v3 cols) | User data |
| `telemetry_sessions` | v1 | User data |
| `app_prefs` | v1 | User data (`theme`, `active_workspace`, `selected_day`, `if_then_cue`, migration/seed flags, SFX/motion) |
| `pyq_packs` | v2 | User data (can contain custom imported packs) |
| `pyq_passages` | v3 | Mixed / seedable + custom imported |
| `pyq_questions` | v2 (+v3 cols) | Mixed / seedable + custom imported |
| `pyq_attempt_items` | v2 | User data |
| `atlas_chapters` | v3 | Rebuildable seed (currently read-only seeded) |
| `blackbook_items` | v3 | Mixed: seed content + **user progress** (`pass_level`, `reviewed_count`, `last_reviewed_at`) |
| `search_documents` | v3 | Rebuildable index |
| `search_index_fts` *(FTS5)* | v3 | Rebuildable virtual index |
| `subject_configs` | v4 | User data (`tracking_mode`, `course_name`, `total_classes`, `classes_per_day`) |
| `course_classes` | v4 | User data (`title`, `notes`, `status`, `revised`, `linked_topic_ids_json`, PDF links) |

---

## 4. Where Each Later Phase Goes

| Phase | Target Files |
| :--- | :--- |
| **Phase 1 (Backup)** | `src/db/repository.ts` (`loadFullSnapshot`, `restoreFullSnapshot`, `seedInitialDatabase`), `src/stores/useExamStore.ts` (`exportBackupJson`, `importBackupJson`), new pure validator/schema module under `src/core/backup/`, new `node:sqlite` + Vitest tests in `src/__tests__/`. Audit/deprecate or align legacy `src/core/backup/portableBackup.ts` & `src/core/native/notificationsAndBackup.ts` (see Discrepancy #2). |
| **Phase 2 (Content Audit)** | Read-only audit across `src/seeds/v2AcademicSeeds.ts`, `src/seeds/v4/*`, `src/seeds/pyqPacks/*`, `src/app/(tabs)/scores.tsx`, `src/app/(tabs)/subjects.tsx`, `src/components/subjects/FullSyllabusLedger.tsx`. Output: `docs/CONTENT_AUDIT.csv`. |
| **Phase 3 (Exam Facts & Long Plan)** | `src/seeds/v2AcademicSeeds.ts`, `src/seeds/v4/curriculumCompiler.ts` (remove 120-day cap), `src/core/schedule.ts` (add `"Until exam date"` pace + stages), `src/core/diagnosticEngine.ts` (remove hardcoded `62` cap in `buildAutoRebalanceBlocks`), `src/app/(tabs)/plan.tsx`, `src/stores/useExamStore.ts`, Vitest tests. |
| **Phase 4 (Feed Repo)** | Copy `_upgrade_kit/kuon-feed/` → `kuon-feed/` (separate public repo later in Owner Step B), harden `scripts/build-pack.mjs`, `config.json`, `.github/workflows/daily.yml`, add `node:test` tests, `state.json`, `rejected.json`. |
| **Phase 5 (App Integration)** | Move hardened `feed.ts` → `src/core/feed.ts`, `feedSync.ts` → `src/db/feedSync.ts`, add `MIGRATION_V5` in `src/db/migrations.ts`, wire sync into `src/app/_layout.tsx` / store, add `Current Affairs` inside `src/app/(tabs)/subjects.tsx` (honoring `DESIGN.md`), update backup + offline wording. |
| **Phase 6 (Release)** | Emulator upgrade test (`com.personal.kuon` previous release APK → new APK with same signing key), `CHANGELOG.md`, final report, rollback notes. |

---

## 5. Discrepancies Found vs. Plan & Draft Kit

1. **Typing Accuracy Rule Mismatch Inside Current Codebase (Owner Step A Needed):**
   - `src/core/engine/scoring.ts:105` defaults `minQualifyingAccuracyPct = 95` (used by `src/app/(tabs)/scores.tsx`).
   - `src/core/typing.ts:52` disqualifies below `90%` (used by `src/components/engines/TypingLabModal.tsx`).
   - `_upgrade_kit/kuon-feed/exams.json:13` says `"35 wpm, 90% accuracy"` (explicitly marked secondary sources).
   - **Action:** Do not touch scoring until Owner Step A confirms the official notification rule.
2. **Two Separate Backup Implementations Exist:**
   - **Active SQLite backup:** `useExamStore.ts` (`exportBackupJson` / `importBackupJson`) → `repository.ts` (`loadFullSnapshot` / `restoreFullSnapshot`).
   - **Legacy v1 store backup:** `src/core/backup/portableBackup.ts` and `src/core/native/notificationsAndBackup.ts` (imports non-active `useCoreStore` / `useLogsStore`!). `portableBackup.ts` has a Zod schema for v1, while the active SQLite restore only checks `parsed?.snapshot?.workspaces && Array.isArray(parsed.snapshot.studyBlocks)`.
3. **Critical Active Restore Data-Loss & Missing-Field Bugs (Phase 1 Scope):**
   - `restoreFullSnapshot()` commits `DELETE FROM ...` in **one transaction**, then calls `seedInitialDatabase()` and a **separate** transaction — a crash or error mid-restore leaves the DB wiped.
   - `seedInitialDatabase()` omits v2/v3/v4 columns on `canonical_topics` (`diagnostic_band`, `subtopics_json`, `subtopics_done_json`, `pyq_frequency_label`, `trap_2026_note`, `course_guidance`, `is_custom`, `is_customized`, `is_high_yield`, `priority_order`), `study_blocks` (`class_number`, `is_custom`), and `pyq_questions` (`question_format`, `passage_id`, `trap_clue`).
   - `restoreFullSnapshot()` does **not** restore `pyq_packs`, `pyq_passages`, `pyq_questions`, `pyq_attempt_items`, `blackbook_items` progress, or `app_prefs`.
4. **Hardcoded Day Ceilings Will Break Long Plans (Phase 3 Scope):**
   - `src/seeds/v4/curriculumCompiler.ts:39` clamps `totalDays` to `Math.min(120, ...)` — would truncate `2026-12-25 → 2027-11-01` (**311 days**) down to 120 days!
   - `src/core/diagnosticEngine.ts:326` clamps `buildAutoRebalanceBlocks` to `Math.min(62, ...)`.
5. **Draft Kit Gaps Confirmed in `_upgrade_kit/` (Phase 4 & 5 Scope):**
   - `build-pack.mjs`: no `state.json`, no host allowlist / redirect validation, strips `evidence` before writing pack, no 2nd independent verifier call, no option shuffling, no article number check, no banned-phrase check, no 90-day near-duplicate check, no `rejected.json`, caps at `12` articles once/day, uses unverified draft model ID `'gemini-3.8-flash'`.
   - `daily.yml`: runs once daily (`30 1 * * *`) and runs no tests before publishing.
   - `feedSync.ts`: placeholder URL `YOUR_GITHUB_USERNAME`, `ON CONFLICT(id) DO UPDATE` omits `source_url` (and `evidence` / `source_title` do not exist yet), no 6h throttle, uses SQLite UTC `date('now','-7 day')` instead of IST `04:00 AM` `StudyDate`.
6. **Hardcoded Exam Numbers in App UI (Phase 2 Audit Scope):**
   - `src/app/(tabs)/scores.tsx` shows JKSSB 2026 DV floors (`OM 53.35 · RBA 50.93 · EWS 47.17 · SC 46.25`), SSC CKT qualifying floors (`18/60`, `24–27/60`), and `target_cutoff = 68` without inline official source URLs; `subjects.tsx` shows `trap_2026_note` and `pyq_frequency_label`. All must be audited in Phase 2 (`docs/CONTENT_AUDIT.csv`).
7. **Unverified Draft Files Note:**
   - `KUON_PLAN.md`, `.agents/rules/kuon-trust.md`, and `_upgrade_kit/` were extracted from the owner-provided `kuon-antigravity-pack.zip` (they were not in the repo beforehand). They are currently untracked on branch `upgrade/trusted-feed`.
   - Note: `AGENTS.md` still says offline-only wording; update network-disclosure copy only in Phase 5.
8. **Minor Tooling Note:**
   - `vitest.config.ts` triggers a harmless Vite future-loader warning (`ESM syntax in a file loaded as CommonJS`). Switching to `.mts` can be done later if desired.
   - `src/app/(tabs)/scores.tsx` (`Latest mock | Wired typing WPM`) and `plan.tsx` header were polished earlier on `main` (`29df9de`).

---

## 6. `DESIGN.md` Check

Read [DESIGN.md](file:///c:/Users/singh/exam/DESIGN.md) (`version: 2.0`):
- Flat Swiss-Editorial Timetable, `1.5dp` structural rules, `Anek Latin` typography, 3 themes (`Light` `#FFFFFF`, `Midnight Dark` `#0B0F2A`, `AMOLED Black` `#000000`), Cobalt `#2B3FCB` done fill, Rose `#B4265A` next active block, zero gradients/shadows/glow, zero title truncation.
- Note: `.agents/rules/kuon-trust.md` adds: *"Plain labels. No emoji, hype, motivational filler or fake numbers. AI-made content is always labelled and always shows its source."* Any new Phase 5 UI must follow both.
