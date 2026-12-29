import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
  buildSqliteBackupJson,
  executeAtomicRestore,
  parseSqliteBackupJson,
  USER_PREF_KEYS,
} from '../core/backup/sqliteBackup';
import {
  deleteLearningConcept,
  deleteLearningSubtopic,
  insertPracticeRecord,
  linkDrillRecordToSyllabus,
  loadLearningConcepts,
  loadLearningSubtopics,
  loadPracticeRecords,
  updateBlockLearningMetadata,
  upsertLearningConcept,
  upsertLearningSubtopic,
} from '../db/learningRepository';
import { runMigrations } from '../db/migrations';
import {
  runEraseAllUserDataQueries,
  runResetWorkspaceProgressQueries,
} from '../db/resetQueries';

function createMemoryAdapter() {
  const raw = new DatabaseSync(':memory:');
  return {
    raw,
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
      } catch (err) {
        raw.exec('ROLLBACK;');
        throw err;
      }
    },
  };
}

describe('SQLite v15 learning breakdown, backup v7, and reset parity', () => {
  it('migrates cleanly to v15 and is idempotent on re-run', () => {
    const db = createMemoryAdapter();
    runMigrations(db as unknown as Parameters<typeof runMigrations>[0]);
    const vFirst = db.getFirstSync<{ version: number }>(
      'SELECT MAX(version) as version FROM schema_migrations;',
    );
    expect(vFirst?.version).toBeGreaterThanOrEqual(15);

    runMigrations(db as unknown as Parameters<typeof runMigrations>[0]);
    const vSecond = db.getFirstSync<{ version: number }>(
      'SELECT MAX(version) as version FROM schema_migrations;',
    );
    expect(vSecond?.version).toBe(vFirst?.version);
  });

  it('persists learning subtopics, concepts, practice records, and block metadata', () => {
    const db = createMemoryAdapter();
    runMigrations(db as unknown as Parameters<typeof runMigrations>[0]);

    db.runSync(
      `INSERT INTO study_blocks (id, workspace_id, day_index, topic_id, title, subject, mins, status)
       VALUES ('b1', 'ws_1', 1, 't_ineq', 'Inequality', 'Reasoning', 45, 'PENDING');`,
    );
    db.runSync(
      `INSERT INTO drill_sessions (id, date_iso, deck_id, taken_at, correct_count, total_count, elapsed_sec, avg_sec, input_mode)
       VALUES ('dr1', '2026-12-27', 'SYLLOGISM', 1000, 8, 10, 50, 5.0, 'MCQ');`,
    );

    upsertLearningSubtopic(db, {
      id: 'sub_1',
      workspace_id: 'ws_1',
      syllabus_point_id: 't_ineq',
      title: 'Coded Inequalities',
      description: 'Symbol substitution cases',
      difficulty: 'HARD',
      priority: 'HIGH',
      est_mins: 45,
      order_index: 0,
      source_type: 'GENERATED',
      original_title: 'Inequality',
      learning_status: 'LEARNING',
      completion_pct: 50,
      mastery_pct: 60,
      practice_target: 20,
      last_studied_at: 1234,
      notes: 'Watch either-or trap',
      created_at: 1000,
      updated_at: 1234,
    });
    upsertLearningConcept(db, {
      id: 'con_1',
      workspace_id: 'ws_1',
      subtopic_id: 'sub_1',
      title: 'Symbol replacement table',
      description: '',
      est_mins: 15,
      order_index: 0,
      source_type: 'MANUAL',
      original_title: null,
      is_done: 1,
      practice_target: 10,
      accuracy_pct: 80,
      notes: '',
      created_at: 1000,
      updated_at: 1234,
    });
    insertPracticeRecord(db, {
      id: 'pr_1',
      workspace_id: 'ws_1',
      syllabus_point_id: 't_ineq',
      subtopic_id: 'sub_1',
      concept_id: 'con_1',
      source_kind: 'MANUAL',
      deck_id: null,
      questions_attempted: 10,
      correct_answers: 6,
      incorrect_answers: 4,
      time_spent_sec: 420,
      attempted_at: 2000,
    });
    linkDrillRecordToSyllabus(db, 'dr1', 't_ineq', 'sub_1');
    updateBlockLearningMetadata(db, 'b1', {
      actualMins: 52,
      isLocked: 1,
      isManualEdit: 1,
      taskType: 'QUESTION_PRACTICE',
      subtopicId: 'sub_1',
      conceptId: 'con_1',
    });

    expect(loadLearningSubtopics(db, 'ws_1')).toHaveLength(1);
    expect(loadLearningConcepts(db, 'ws_1')).toHaveLength(1);
    expect(loadPracticeRecords(db, 'ws_1')).toHaveLength(1);

    const block = db.getFirstSync<{
      actual_mins: number;
      is_locked: number;
      is_manual_edit: number;
      task_type: string;
      subtopic_id: string;
      concept_id: string;
    }>('SELECT actual_mins, is_locked, is_manual_edit, task_type, subtopic_id, concept_id FROM study_blocks WHERE id = ?;', ['b1']);
    expect(block).toEqual({
      actual_mins: 52,
      is_locked: 1,
      is_manual_edit: 1,
      task_type: 'QUESTION_PRACTICE',
      subtopic_id: 'sub_1',
      concept_id: 'con_1',
    });

    const drill = db.getFirstSync<{ syllabus_point_id: string; subtopic_id: string }>(
      'SELECT syllabus_point_id, subtopic_id FROM drill_sessions WHERE id = ?;',
      ['dr1'],
    );
    expect(drill).toEqual({ syllabus_point_id: 't_ineq', subtopic_id: 'sub_1' });

    deleteLearningConcept(db, 'con_1');
    expect(loadLearningConcepts(db, 'ws_1')).toHaveLength(0);
    deleteLearningSubtopic(db, 'sub_1');
    expect(loadLearningSubtopics(db, 'ws_1')).toHaveLength(0);
  });

  it('round-trips v7 backup with v15 tables, new columns, and mastery prefs', () => {
    expect(USER_PREF_KEYS).toContain('mastery_thresholds_json');
    expect(USER_PREF_KEYS).toContain('locked_study_days_json');
    expect(USER_PREF_KEYS).toContain('drill_topic_links_json');

    const json = buildSqliteBackupJson({
      workspaces: [
        {
          id: 'ws_1',
          name: 'Exam',
          is_dated: 1,
          start_date: '2026-12-27',
          exam_date: '2027-02-27',
          pace_weeks: 8,
          emergency_mode: 0,
          taper_days: 7,
          total_questions: 80,
          max_marks: 80,
          pos_mark: 1,
          neg_mark: 0.25,
          target_cutoff: 60,
          typing_benchmark_wpm: 35,
          subjects_json: '["Reasoning"]',
          ncc_bonus: 0,
          sectional_locks_json: null,
          section_weights_json: null,
          urdu_paper2_enabled: 0,
          is_custom: 0,
          is_customized: 0,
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
          id: 'b1',
          workspace_id: 'ws_1',
          day_index: 1,
          topic_id: 't1',
          title: 'Inequality',
          subject: 'Reasoning',
          mins: 45,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
          class_number: null,
          is_custom: 0,
          block_kind: 'STUDY',
          revision_step: null,
          track_kind: 'PRIMARY',
          target_subtopics_json: null,
          points_json: null,
          plan_id: null,
          sort_order: 0,
          subtopic_id: 'sub_1',
          concept_id: 'con_1',
          task_type: 'CONCEPT_LEARNING',
          actual_mins: 40,
          is_locked: 1,
          is_manual_edit: 1,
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
      drillSessions: [
        {
          id: 'dr1',
          date_iso: '2026-12-27',
          deck_id: 'SYLLOGISM',
          taken_at: 1000,
          correct_count: 8,
          total_count: 10,
          elapsed_sec: 55,
          avg_sec: 5.5,
          input_mode: 'MCQ',
          syllabus_point_id: 't1',
          subtopic_id: 'sub_1',
        },
      ],
      learningSubtopics: [
        {
          id: 'sub_1',
          workspace_id: 'ws_1',
          syllabus_point_id: 't1',
          title: 'Either-Or Cases',
          description: '',
          difficulty: 'HARD',
          priority: 'HIGH',
          est_mins: 40,
          order_index: 0,
          source_type: 'IMPORTED',
          original_title: 'Either-Or Cases',
          learning_status: 'NEEDS_PRACTICE',
          completion_pct: 100,
          mastery_pct: 65,
          practice_target: 20,
          last_studied_at: 1000,
          notes: '',
          created_at: 1000,
          updated_at: 1000,
        },
      ],
      learningConcepts: [
        {
          id: 'con_1',
          workspace_id: 'ws_1',
          subtopic_id: 'sub_1',
          title: 'Complementary pairs',
          description: '',
          est_mins: 15,
          order_index: 0,
          source_type: 'MANUAL',
          original_title: null,
          is_done: 1,
          practice_target: 5,
          accuracy_pct: 65,
          notes: '',
          created_at: 1000,
          updated_at: 1000,
        },
      ],
      practiceRecords: [
        {
          id: 'pr_1',
          workspace_id: 'ws_1',
          syllabus_point_id: 't1',
          subtopic_id: 'sub_1',
          concept_id: 'con_1',
          source_kind: 'DRILL',
          deck_id: 'SYLLOGISM',
          questions_attempted: 10,
          correct_answers: 6,
          incorrect_answers: 4,
          time_spent_sec: 55,
          attempted_at: 1000,
        },
      ],
      pyqPacks: [],
      pyqPassages: [],
      pyqQuestions: [],
      pyqAttemptItems: [],
      blackbookProgress: [],
      userPrefs: {
        mastery_thresholds_json: '{"needsPracticeMax":70}',
        locked_study_days_json: '{"ws_1":[2,4]}',
        drill_topic_links_json: '{"SYLLOGISM":{"topicId":"t1"}}',
      },
    });

    const parsed = parseSqliteBackupJson(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.sourceVersion).toBe(7);

    const db = createMemoryAdapter();
    runMigrations(db as unknown as Parameters<typeof runMigrations>[0]);
    executeAtomicRestore(db, parsed.data);

    expect(loadLearningSubtopics(db, 'ws_1')[0]?.title).toBe('Either-Or Cases');
    expect(loadLearningConcepts(db, 'ws_1')[0]?.title).toBe('Complementary pairs');
    expect(loadPracticeRecords(db, 'ws_1')[0]?.correct_answers).toBe(6);
    const restoredPref = db.getFirstSync<{ value: string }>(
      'SELECT value FROM app_prefs WHERE key = ?;',
      ['locked_study_days_json'],
    );
    expect(restoredPref?.value).toBe('{"ws_1":[2,4]}');
  });

  it('scopes reset to active workspace and keeps other workspace breakdowns intact', () => {
    const db = createMemoryAdapter();
    runMigrations(db as unknown as Parameters<typeof runMigrations>[0]);

    for (const ws of ['ws_1', 'ws_2']) {
      upsertLearningSubtopic(db, {
        id: `sub_${ws}`,
        workspace_id: ws,
        syllabus_point_id: `t_${ws}`,
        title: `Sub ${ws}`,
        description: '',
        difficulty: 'MEDIUM',
        priority: 'MEDIUM',
        est_mins: 30,
        order_index: 0,
        source_type: 'MANUAL',
        original_title: null,
        learning_status: 'LEARNING',
        completion_pct: 40,
        mastery_pct: null,
        practice_target: 0,
        last_studied_at: null,
        notes: '',
        created_at: 1,
        updated_at: 1,
      });
      insertPracticeRecord(db, {
        id: `pr_${ws}`,
        workspace_id: ws,
        syllabus_point_id: `t_${ws}`,
        subtopic_id: `sub_${ws}`,
        concept_id: null,
        source_kind: 'MANUAL',
        deck_id: null,
        questions_attempted: 5,
        correct_answers: 4,
        incorrect_answers: 1,
        time_spent_sec: 100,
        attempted_at: 1,
      });
    }

    runResetWorkspaceProgressQueries(db, 'ws_1', ['t_ws_1']);
    expect(loadLearningSubtopics(db, 'ws_1')).toHaveLength(0);
    expect(loadPracticeRecords(db, 'ws_1')).toHaveLength(0);
    expect(loadLearningSubtopics(db, 'ws_2')).toHaveLength(1);
    expect(loadPracticeRecords(db, 'ws_2')).toHaveLength(1);

    runEraseAllUserDataQueries(db, '{}');
    expect(loadLearningSubtopics(db)).toHaveLength(0);
    expect(loadPracticeRecords(db)).toHaveLength(0);
  });

  it('restores legacy v6 backup cleanly with empty v15 tables', () => {
    const legacyV6 = JSON.stringify({
      version: 6,
      appName: 'Kuon',
      exportedAt: 1000,
      snapshot: {
        workspaces: [
          {
            id: 'ws_legacy',
            name: 'Legacy',
            is_dated: 0,
            start_date: null,
            exam_date: null,
            pace_weeks: 4,
            subjects_json: '["General"]',
          },
        ],
        canonicalTopics: [],
        workspaceTopics: [],
        studyBlocks: [],
      },
    });
    const parsed = parseSqliteBackupJson(legacyV6);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.sourceVersion).toBe(6);
    expect(parsed.data.learningSubtopics).toEqual([]);
    expect(parsed.data.learningConcepts).toEqual([]);
    expect(parsed.data.practiceRecords).toEqual([]);
  });
});
