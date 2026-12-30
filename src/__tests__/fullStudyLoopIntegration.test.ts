import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { computeWeeklyTruthReview } from '../core/analytics/weeklyReview';
import {
  buildSqliteBackupJson,
  executeAtomicRestore,
  parseSqliteBackupJson,
} from '../core/backup/sqliteBackup';
import { parseDailyNoteIntoProposals } from '../core/dailyNotesEngine';
import { compileHybridTriExamPlan } from '../core/onboarding/intelligentSpreader';
import { buildPartialBlockSplit } from '../core/partialCompletion';
import { runMigrations } from '../db/migrations';
import { TRI_EXAM_TOPICS } from '../seeds/triExam/triExamSeed';

describe('End-to-end pure core + SQLite v14 study loop', () => {
  it('plans hybrid syllabus -> splits partial topic -> parses messy note -> computes weekly truth -> round-trips backup', () => {
    // 1. Plan hybrid syllabus over 90 days
    const plan = compileHybridTriExamPlan({
      workspaceId: 'tri_exam_hybrid',
      lockedExamIds: ['jkbank_ba', 'jkssb_ja'],
      examDates: { jkbank_ba: '2027-02-15', jkssb_ja: '2027-04-01' },
      todayIso: '2026-12-27',
      topics: TRI_EXAM_TOPICS,
      totalDays: 180,
      dailyMinutes: 420,
      mathsHeroEnabled: true,
    });
    expect(plan.trustReport.isZeroDrop).toBe(true);

    // 2. Partial split on a multi-subtopic block
    const syllBlock = plan.blocks.find((b) => b.topic_id && b.block_kind === 'STUDY');
    expect(syllBlock).toBeDefined();
    if (!syllBlock) return;
    const pts = syllBlock.points_json ? (JSON.parse(syllBlock.points_json) as string[]) : [];
    const split = buildPartialBlockSplit({
      block: syllBlock,
      blockPoints: pts,
      finishedPoints: pts.slice(0, 1),
      targetDayIndex: syllBlock.day_index + 1,
      nowStamp: 5000,
    });
    expect(split.doneBlock.status).toBe('DONE');

    // 3. Parse a typo-heavy note on the same day
    const noteText = 'did 1h sylogism watched mh14 1h read banking act 2026 20m';
    const noteAnalysis = parseDailyNoteIntoProposals({
      text: noteText,
      topics: TRI_EXAM_TOPICS.map((tp) => ({
        id: tp.id,
        title: tp.title,
        subject: tp.subject,
        subtopics_json: JSON.stringify(tp.subtopics),
      })),
      todayBlocks: [split.doneBlock],
      subjects: ['Quant & Maths', 'Reasoning', 'Computers', 'English', 'GA & J&K UT'],
      dayIndex: syllBlock.day_index,
    });
    expect(noteAnalysis.proposals.length).toBeGreaterThanOrEqual(2);

    // 4. Weekly truth review uses real completed block + saved note
    const noteRow = {
      id: 'note_tri_d1',
      workspace_id: 'tri_exam_hybrid',
      day_index: syllBlock.day_index,
      date_iso: '2026-12-27',
      body: noteText,
      applied_summary: '2 logged',
      updated_at: 5001,
    };
    const rev = computeWeeklyTruthReview({
      workspaceId: 'tri_exam_hybrid',
      weekNumber: Math.max(1, Math.ceil(syllBlock.day_index / 7)),
      todayDayIndex: syllBlock.day_index,
      blocks: [split.doneBlock, ...(split.continuationBlock ? [split.continuationBlock] : [])],
      dailyNotes: [noteRow],
      topics: [],
    });
    expect(rev.doneBlocks).toBe(1);
    expect(rev.notesLoggedCount).toBe(1);
    expect(rev.completedMins).toBe(split.doneBlock.mins);

    // 5. Real SQLite v14 export -> fresh DB restore parity
    const json = buildSqliteBackupJson({
      workspaces: [
        {
          id: 'tri_exam_hybrid',
          name: 'BA + JA Hybrid',
          is_dated: 1,
          start_date: '2026-12-27',
          exam_date: '2027-02-15',
          pace_weeks: 13,
          emergency_mode: 0,
          taper_days: 9,
          total_questions: 100,
          max_marks: 100,
          pos_mark: 1,
          neg_mark: 0.25,
          target_cutoff: 70,
          typing_benchmark_wpm: 35,
          subjects_json: '["Maths Hero","Reasoning"]',
          ncc_bonus: 0,
          sectional_locks_json: null,
          section_weights_json: null,
          urdu_paper2_enabled: 0,
          is_custom: 1,
          is_customized: 1,
          source_filename: null,
          imported_at: null,
          verified_at: null,
          verified_source: null,
          revision_days_json: '[1,3,7,14]',
          profile_json: '{}',
        },
      ],
      canonicalTopics: [],
      workspaceTopics: [],
      studyBlocks: [
        {
          ...split.doneBlock,
          class_number: split.doneBlock.class_number ?? null,
          is_custom: split.doneBlock.is_custom ?? 0,
          block_kind: split.doneBlock.block_kind ?? 'STUDY',
          revision_step: split.doneBlock.revision_step ?? null,
          track_kind: split.doneBlock.track_kind ?? 'PRIMARY',
          target_subtopics_json: split.doneBlock.target_subtopics_json ?? null,
          points_json: split.doneBlock.points_json ?? null,
          plan_id: split.doneBlock.plan_id ?? null,
          sort_order: split.doneBlock.sort_order ?? null,
          subtopic_id: split.doneBlock.subtopic_id ?? null,
          concept_id: split.doneBlock.concept_id ?? null,
          task_type: split.doneBlock.task_type ?? null,
          actual_mins: split.doneBlock.actual_mins ?? null,
          is_locked: split.doneBlock.is_locked ?? 0,
          is_manual_edit: split.doneBlock.is_manual_edit ?? 0,
        },
      ],
      vocabDaily: [],
      cheatSheets: [],
      fsrsCards: [],
      mockAttempts: [],
      typingSessions: [],
      telemetrySessions: [],
      subjectConfigs: [],
      courseClasses: [],
      dailyNotes: [noteRow],
      pyqPacks: [],
      pyqPassages: [],
      pyqQuestions: [],
      pyqAttemptItems: [],
      blackbookProgress: [],
      userPrefs: { theme: 'MIDNIGHT', study_reminders_enabled: '1' },
    });

    const parsed = parseSqliteBackupJson(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const raw = new DatabaseSync(':memory:');
    const driver = {
      execSync: (sql: string) => raw.exec(sql),
      runSync: (sql: string, params: Array<string | number | null> = []) =>
        raw.prepare(sql).run(...params),
      getAllSync: <T>(sql: string, params: Array<string | number | null> = []): T[] =>
        raw.prepare(sql).all(...params) as T[],
      getFirstSync: <T>(sql: string, params: Array<string | number | null> = []): T | null =>
        (raw.prepare(sql).get(...params) as T | undefined) ?? null,
      withTransactionSync: (fn: () => void) => {
        raw.exec('BEGIN IMMEDIATE;');
        try {
          fn();
          raw.exec('COMMIT;');
        } catch (e) {
          raw.exec('ROLLBACK;');
          throw e;
        }
      },
    };
    runMigrations(driver as unknown as Parameters<typeof runMigrations>[0]);
    executeAtomicRestore(driver, parsed.data);

    const restoredNote = raw
      .prepare('SELECT body FROM daily_notes WHERE id = ?;')
      .get('note_tri_d1') as { body: string } | undefined;
    expect(restoredNote?.body).toBe(noteText);
    raw.close();
  });
});
