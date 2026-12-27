# Kuon — Syllabus Intelligence & Adaptive Learning System Report

## 1. Existing Architecture Preserved
- Kept `canonical_topics` as the parent syllabus point entity across all profiles (Nursing, Tri-Exam Hybrid, Custom Imports).
- Preserved existing `parseSyllabusText`, `parseDocxBlocks`, `pdfReader.ts` (including scanned PDF detection), `intelligentSpreader.ts`, `trustAudit.ts` (`D+1 / D+3 / D+7 / D+14` revision framework), `dailyNotesEngine.ts`, and `partialCompletion.ts`.
- Kept core engines in `src/core/syllabusIntelligence/` pure TypeScript (zero React Native / Expo imports).
- Zero new npm dependencies added; zero mandatory cloud or AI API dependencies.

## 2. Database Changes & Migration Details (SQLite v15 / Backup v7)
Additive, idempotent migration v15 in `src/db/migrations.ts`:
- `learning_subtopics` (linked via `syllabus_point_id = canonical_topics.id`): stores optional subtopics, `difficulty`, `priority`, `est_mins`, `order_index`, `source_type` (`IMPORTED | GENERATED | MANUAL | MODIFIED`), `original_title`, `learning_status` (`NOT_STARTED | LEARNING | NEEDS_PRACTICE | MASTERED`), `completion_pct`, `mastery_pct`, `practice_target`, `last_studied_at`, `notes`.
- `learning_concepts` (linked via `subtopic_id = learning_subtopics.id`): optional nested concepts with `source_type`, `original_title`, `is_done`, `accuracy_pct`, `est_mins`.
- `practice_records`: real attempted/correct/incorrect/time records linked optionally to `syllabus_point_id`, `subtopic_id`, `concept_id`, `source_kind`, `deck_id`.
- Additive nullable columns on `study_blocks`: `subtopic_id`, `concept_id`, `task_type`, `actual_mins`, `is_locked`, `is_manual_edit`.
- Additive nullable columns on `drill_sessions`: `syllabus_point_id`, `subtopic_id`.
- Backup envelope bumped to **v7** (`src/core/backup/sqliteBackup.ts`), maintaining backward-compatible restore for v2–v6 envelopes and adding `USER_PREF_KEYS`: `mastery_thresholds_json`, `locked_study_days_json`, `drill_topic_links_json`.
- Reset & erase parity updated in `src/db/resetQueries.ts` (workspace-scoped reset preserves other workspaces).

## 3. New Files
- `src/core/syllabusIntelligence/types.ts`
- `src/core/syllabusIntelligence/masteryEngine.ts`
- `src/core/syllabusIntelligence/importEnhancer.ts`
- `src/core/syllabusIntelligence/adaptivePlanner.ts`
- `src/core/syllabusIntelligence/revisionAdapter.ts`
- `src/core/syllabusIntelligence/analyticsEngine.ts`
- `src/db/learningRepository.ts`
- `src/stores/useLearningStore.ts`
- `src/components/syllabus/BreakdownSection.tsx`
- `src/components/analytics/MasteryDashboardCard.tsx`
- `src/components/plan/AdaptivePlanSheet.tsx`
- `src/__tests__/learningDbV15.test.ts`
- `src/__tests__/syllabusIntelligence.test.ts`
- `src/__tests__/syllabusIntelligenceIntegration.test.ts`

## 4. Modified Files
- `src/db/migrations.ts`, `src/db/resetQueries.ts`, `src/db/repository.ts`
- `src/core/backup/sqliteBackup.ts`
- `src/core/syllabusImport/parseSyllabus.ts` (bare title-case subject heading before bullet lists)
- `src/stores/useExamStore.ts` (`topicIdBySubjectAndTitle` return from import, `replaceWorkspaceStudyBlocks`, `useLearningStore.hydrate()` on restore/reset/erase)
- `src/app/_layout.tsx`
- `src/components/syllabus/SyllabusImportModal.tsx` (Mode A/B, summary strip, source tags, reorder/move/merge duplicates/restore original wording)
- `src/components/syllabus/UnitReaderModal.tsx` (`BreakdownSection`)
- `src/app/(tabs)/subjects.tsx` (deep search + status filter chips)
- `src/app/(tabs)/plan.tsx` (`MasteryDashboardCard`, `AdaptivePlanSheet`, `LOCKED` day label)
- `src/components/subjects/SubjectEditors.tsx` (`actual_mins`, `is_locked`, `is_manual_edit`, inline practice log)
- `src/app/(tabs)/index.tsx` (idempotent subtopic revision blocks on completion)
- `src/components/engines/MicroDrillsModal.tsx` (optional syllabus topic link & `practice_records` logging)
- `src/__tests__/backupIntegrity.test.ts`, `src/__tests__/fullStudyLoopIntegration.test.ts`

## 5. Features Implemented
- Optional relational learning breakdown (Subtopics + Concepts + Notes + Difficulty + Priority + Duration).
- Source classification (`Imported`, `Suggested`, `Edited`, `Manual`) with original wording restore.
- Import Mode A (`Keep structured`) vs Mode B (`Expand broad` using 100% offline templates) + duplicate & ambiguity detection + merge duplicates + reorder + move subject.
- Strict separation of Completion vs Mastery (`<70%`, `70–84%`, `85–89%`, `>=90%`, configurable in `AdaptivePlanSheet`), including forgetting downgrade when recent accuracy drops.
- Workload-balanced adaptive planner scheduling subtopics separately from practice/revisions while protecting `DONE`, `is_locked`, `is_manual_edit`, `is_custom`, and locked days.
- Performance-aware, deduplicated `D+1 / D+3 / D+7 / D+14` subtopic revision scheduling (`[1,3,5,10]` low acc, `[2,5,10,21]` high acc).
- Optional drill-to-topic linking (never fabricates mappings) saving real `practice_records`.
- Coverage vs Mastery analytics card (`—` when no real data exists).

## 6. Known Limitations / Not Implemented
- Optional cloud AI expansion is intentionally omitted (offline curated templates + manual editor shipped instead; zero mandatory API keys or network calls).
- Live Android emulator verification (`kuon_phone`) is blocked by the host SwiftShader/D3D11 crash (`StateManager11.cpp:1197`).
- Drill deck linking UI currently links at the topic level (subtopic-level picker inside `MicroDrillsModal` can be added in a follow-up if desired).
- Physical-device verification of the release APK (including v14 -> v15 upgrade on existing user data, timer HH:MM:SS width fitting, and all 3 themes) must be completed by the owner.

## 7. Manual Verification Checklist
1. Install release APK over existing app (never clear data first) and verify existing topics, plans, notes, and progress remain intact.
2. Open **Syllabus -> Import**, test **Keep structured** vs **Expand broad** on `Reasoning\n- Inequality\n- Syllogism`, verify `Suggested` tags, reorder/merge/restore, save.
3. Open a topic in **Syllabus**, expand **Learning breakdown**, add subtopics/concepts, tick 100% done with zero practice -> confirm status stays `Learning` (not `Mastered`).
4. Log poor practice (`4/10`) -> confirm `Needs practice` and `Weak subtopics` appears on **Plan -> Coverage vs Mastery**.
5. Lock a task on **Today -> Edit** and lock a day in **Plan -> Adaptive planner**, then run **Rebalance** -> confirm locked task and locked day are untouched.
6. Run a **65m timer** (`01:04:57`) in Fill, Dial, and Focus/Zen modes and verify zero horizontal digit clipping.
7. Run a **Drill** sprint, link to a topic in the completion summary, confirm `practice_records` updates Accuracy on **Plan**.
