# Phase 1 Report — Backup Must Lose Nothing

Branch: `upgrade/trusted-feed` (after Phase 0 commit `05ede3d`) · Legacy files `portableBackup.ts` & `notificationsAndBackup.ts`: **untouched**

## 1. Pre-Phase 1 Metro Check
Restarted Metro with cleared cache (`npx.cmd expo start --dev-client --clear --port 8081`) so the new `metro.config.js` was loaded, then restarted `com.personal.kuon.debug` on `kuon_phone`:
- Metro log: `Android Bundled 15726ms node_modules\expo-router\entry.js (2302 modules)`
- Live screenshot verified (`kuon_metro_ok2.png`, `250,968 bytes`): app rendered cleanly in Midnight Dark with zero errors.

## 2. Proof & Audits Requested by Owner

### A. `atlas_chapters` holds ZERO user edits (proven by codebase search)
Every reference in `src/`:
- `src/db/migrations.ts`: `CREATE TABLE` + index only.
- `src/db/repository.ts`: `SELECT * FROM atlas_chapters` and `syncReferenceCatalogV4` `INSERT OR REPLACE` from `ATLAS_CHAPTERS_V4`.
- `src/stores/useExamStore.ts`: reads seed `ATLAS_CHAPTERS_V4` and indexes for search.
- `src/components/GlobalSearchModal.tsx` & `src/app/(tabs)/subjects.tsx`: read-only display.
- **No `UPDATE`, `DELETE`, or user-facing edit action exists.** Excluded from backup JSON safely.

### B. Complete SQLite Table Classification (21 tables + FTS5)

| Table | Classification | Backup Behavior (v3) |
| :--- | :--- | :--- |
| `schema_migrations` | System | Excluded (managed by `runMigrations`) |
| `workspaces` | User data | Full row incl. v2 cols (`ncc_bonus`, `sectional_locks_json`, `section_weights_json`, `urdu_paper2_enabled`) |
| `canonical_topics` | User data (mixed) | Full row incl. v2–v4 cols (`diagnostic_band`, `subtopics_json`, `subtopics_done_json`, `pyq_frequency_label`, `trap_2026_note`, `course_guidance`, `is_custom`, `is_customized`, `is_high_yield`, `priority_order`) |
| `workspace_topics` | User data (mixed) | Full row |
| `study_blocks` | User data | Full row incl. v4 cols (`class_number`, `is_custom`) |
| `vocab_daily` | User data | Full row |
| `cheat_sheets` | User data | Full row |
| `fsrs_cards` | User data | Full row incl. v3 cols (`canonical_topic_id`, `is_hypercorrection`, `trap_tag`) |
| `mock_attempts` | User data | Full row incl. v3 cols (`shift_difficulty`, `platform_percentile`, `unseen_easy_tail_count`, `ckt_score`) |
| `typing_sessions` | User data | Full row incl. v3 cols (`eval_profile`, `full_mistakes`, `half_mistakes`, `error_pct`, `key_depressions`) |
| `telemetry_sessions` | User data | Full row |
| `subject_configs` | User data (v4) | Full row |
| `course_classes` | User data (v4) | Full row |
| `pyq_packs` | User data (v2) | Full row *(preserved if restoring older v2 backup without PYQ tables)* |
| `pyq_passages` | User data / seed (v3) | Full row *(preserved on older v2 restore)* |
| `pyq_questions` | User data / seed (v2+v3) | Full row incl. v3 cols (`question_format`, `passage_id`, `trap_clue`) *(preserved on older v2 restore)* |
| `pyq_attempt_items` | User data (v2) | Full row *(preserved on older v2 restore)* |
| `blackbook_items` | Seed + user progress (v3) | Progress tuples only: `id, pass_level, reviewed_count, last_reviewed_at` (updated via `UPDATE ... WHERE id = ?`) |
| `app_prefs` | Mixed | **User prefs only** (allowlisted — see §2C) |
| `atlas_chapters` | Rebuildable seed (v3) | Excluded (read-only seed, proven §2A) |
| `search_documents` | Rebuildable index (v3) | Excluded (rebuilt from app vault) |
| `search_index_fts` | Rebuildable FTS5 index (v3) | Excluded (rebuilt from app vault) |

### C. Every `app_prefs` Key in `src/`

| Key | Type | Backed Up? | Reason |
| :--- | :--- | :--- | :--- |
| `theme` | User preference | **Yes** | `LIGHT` / `MIDNIGHT` / `AMOLED` |
| `active_workspace` | User preference | **Yes** | Selected exam workspace |
| `selected_day` | User preference | **Yes** | Active timetable day index |
| `if_then_cue` | User preference | **Yes** | Custom daily reminder text |
| `reduced_motion` | User preference | **Yes** | Motion/VFX accessibility preference |
| `sfx_enabled` | User preference | **Yes** | Offline `.wav` sound toggle |
| `v4_progressive_compiled` | Internal seed/migration flag | **No** | Prevents re-running one-time v4 curriculum compile |
| `v42_maths_hero_seeded` | Internal seed/migration flag | **No** | Prevents overwriting user's Maths tracking mode |
| `v43_clean_block_titles` | Internal seed/migration flag | **No** | Prevents re-running one-time title rewrite |

`filterUserPrefs()` enforces this allowlist on **both export and restore**, so even a hand-edited JSON cannot inject or reset internal migration flags.

### D. Photo & PDF File Paths — What Is Lost on Reinstall & Proposed Fix (NOT built yet)
- **PDFs (`canonical_topics.pdf_uri`, `course_classes.pdf_uri`):** `pickAndPersistPdf()` copies PDFs into `${FileSystem.documentDirectory}pdfs/<timestamp>_<name>`. This survives reboots and SAF permission expiry, **but** Android deletes `documentDirectory` on uninstall/reinstall or app-data clear. Restoring a JSON backup on a fresh install keeps the URI string, **not the PDF bytes** — the path becomes broken/missing.
- **Mistake Photos (`fsrs_cards.photo_uri`):** `FocusEngineModal.tsx:208` stores the raw `ImagePicker.launchImageLibraryAsync()` URI directly — **it is not copied to `documentDirectory`**. Photos can break on cache cleanup and are definitely lost on reinstall or transfer to another phone.
- **Proposed Fix (future phase, awaiting approval):**
  1. Copy picked mistake photos into `${FileSystem.documentDirectory}photos/` (resized WebP via already-installed `expo-image-manipulator`).
  2. Keep **Light JSON** export (fast, small, shows warning count of unbundled local PDFs/photos) and add an optional **Full Backup Bundle** (zip/folder with `backup.json` + `photos/` + optional `pdfs/`, rewriting URIs to relative keys and remapping into `documentDirectory` on restore).
  3. On restore, detect missing local URIs and show `"File missing on this device — tap to re-attach"` instead of silent broken links.

## 3. Files changed
- Added [sqliteBackup.ts](file:///c:/Users/singh/exam/src/core/backup/sqliteBackup.ts): pure TypeScript Zod schema (`version: 3` + backward compat for `version: 2` / unversioned), `USER_PREF_KEYS` allowlist, `buildSqliteBackupJson`, `parseSqliteBackupJson`, `executeAtomicRestore` (single `withTransactionSync` across all user tables & v1–v4 columns).
- Modified [repository.ts](file:///c:/Users/singh/exam/src/db/repository.ts): added `loadBlackbookProgress`, `loadUserPrefs`, `loadFullBackupData` (normalizing optional v2–v4 columns), updated `restoreFullSnapshot` to delegate to `executeAtomicRestore` in a single transaction.
- Modified [useExamStore.ts](file:///c:/Users/singh/exam/src/stores/useExamStore.ts): `exportBackupJson` outputs v3; `importBackupJson` validates full JSON before touching SQLite, catches/reports rollback cleanly, and reloads restored user prefs (`theme`, `activeWorkspaceId`, `selectedDayIndex`, `ifThenCue`, plus `useSakugaStore.getState().hydratePrefs()`).
- Added [backupIntegrity.test.ts](file:///c:/Users/singh/exam/src/__tests__/backupIntegrity.test.ts): 5 real `node:sqlite` tests executing the actual `runMigrations` v1–v4 schema.
- Added `docs/reports/phase-1.md`.
- Left untouched: `src/core/backup/portableBackup.ts`, `src/core/native/notificationsAndBackup.ts`, typing/scoring rules (`95%` vs `90%`).

## 4. Commands run + real output
- `npx.cmd vitest run` → exit `0` — **11 passed (11), 65 passed (65)** in `523ms` (includes 5 new `node:sqlite` tests: full export→wipe→restore round-trip, old v2 fixture compat, corrupt/invalid rejection, internal flag stripping, and real mid-transaction UNIQUE constraint rollback proof).
- `npm.cmd run verify:hygiene` → exit `0` — `Hygiene guard passed (0 violations, safe-name fixtures clean).`
- `npx.cmd tsc --noEmit` → exit `0` (0 errors).

## 5. Screenshots
Live Metro verification screenshot checked (`kuon_metro_ok2.png`, `250,968 bytes`, Midnight Dark, zero errors). No UI screens changed in Phase 1.

## 6. Not verified
- Did **not** run a physical-device or emulator UI tap test of `Export JSON` → `Restore JSON` in `Settings` (only automated `node:sqlite` proof + live Metro startup).
- Did **not** rebuild the Android release APK in Phase 1.
- Note: `node:sqlite` logs `ExperimentalWarning: SQLite is an experimental feature` on Node `v22.16.0`; harmless in tests.
- Restoring a v3 backup into a **brand-new empty DB before `syncReferenceCatalogV4` runs** leaves `blackbook_items` rows untouched until seeded (progress `UPDATE` only matches existing IDs — safe on normal initialized apps because `hydrate()` always seeds `blackbook_items` first).
- After a restore, `search_documents` / `search_index_fts` are not automatically rebuilt unless the user taps `Rebuild Search Index` or restarts the app (next Phase 5/polish item if desired).

## 7. Risks
- Large custom PYQ banks + full `blackbookProgress` tuples increase JSON backup size modestly (~15–100 KB typical).
- Photo & PDF bytes are still external to JSON backups (documented in §2D; awaiting owner approval on proposed fix).
- Restoring a v2 backup with `canonicalTopics` missing `subtopics_json` resets those columns to `'[]'` until next catalog sync (`is_customized = 0`, so `syncReferenceCatalogV4` repopulates them on next restart).

## 8. Questions for the owner (GATE 1)
1. Approve committing Phase 1 locally on `upgrade/trusted-feed`? (Will commit only Phase 1 files, excluding `.vscode/`, no push.)
2. For the **Photo & PDF reinstall loss** proposal (§2D), do you want to schedule that fix later (e.g., Phase 5/6) or keep Light JSON only for now?
3. Do you want to approve **GATE 1** and proceed to **Phase 2: Content honesty audit** (`docs/CONTENT_AUDIT.csv`, read-only audit in batches of 30 — zero content changes)?
