import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { runMigrations } from '../db/migrations';
import {
  runEraseAllUserDataQueries,
  runResetWorkspaceProgressQueries,
} from '../db/resetQueries';

function createMigratedMemoryDb() {
  const raw = new DatabaseSync(':memory:');
  const adapter = {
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
  runMigrations(adapter as unknown as Parameters<typeof runMigrations>[0]);
  return adapter;
}

describe('resetQueries against real migrated SQLite schema (v13)', () => {
  it('resets active workspace progress without crashing on schema columns and preserves other workspaces', () => {
    const db = createMigratedMemoryDb();
    db.runSync(
      `INSERT INTO canonical_topics (id, title, subject, yield_marks, est_hours, mastery_status, skipped, subtopics_json, subtopics_done_json, diagnostic_band)
       VALUES ('t1', 'Syllogism', 'Reasoning', 5, 2, 'SOLID', 0, '["A","B"]', '["A","B"]', 'WEAK');`,
    );
    db.runSync(
      `INSERT INTO study_blocks (id, workspace_id, day_index, topic_id, title, subject, mins, status)
       VALUES ('b_ws1', 'ws_1', 1, 't1', 'Syllogism', 'Reasoning', 45, 'DONE'),
              ('b_ws2', 'ws_2', 1, 't2', 'Other Task', 'English', 30, 'DONE');`,
    );
    db.runSync(
      `INSERT INTO study_plans (id, workspace_id, name, start_date, target_date, study_weekdays, created_at)
       VALUES ('p1', 'ws_1', 'Plan 1', '2026-12-27', '2027-01-10', '[1,2,3,4,5]', 100);`,
    );
    db.runSync(
      `INSERT INTO course_classes (id, workspace_id, subject_id, class_number, status, revised, completed_at)
       VALUES ('c1', 'ws_1', 'Maths Hero', 1, 'DONE', 1, 999);`,
    );
    db.runSync(
      `INSERT INTO nursing_clinical_logs (id, workspace_id, semester, procedure_id, category, title, skill_lab_done, clinical_done, status, notes, updated_at)
       VALUES ('n1', 'ws_1', 3, 'proc_1', 'Core', 'IV Line', 1, 1, 'INDEPENDENT', 'Done in ward', 999);`,
    );

    db.runSync(
      `INSERT INTO drill_sessions (id, date_iso, deck_id, taken_at, correct_count, total_count, elapsed_sec, avg_sec, input_mode)
       VALUES ('d1', '2026-12-27', 'MENTAL_MATHS', 100, 9, 10, 25, 2.5, 'MCQ');`,
    );

    runResetWorkspaceProgressQueries(db, 'ws_1', ['t1']);
    expect(db.getAllSync(`SELECT id FROM drill_sessions;`)).toHaveLength(1);

    const topic = db.getFirstSync<{ mastery_status: string; subtopics_done_json: string; diagnostic_band: string | null }>(
      `SELECT mastery_status, subtopics_done_json, diagnostic_band FROM canonical_topics WHERE id = 't1';`,
    );
    expect(topic).toEqual({
      mastery_status: 'TODO',
      subtopics_done_json: '[]',
      diagnostic_band: null,
    });
    expect(db.getAllSync(`SELECT id FROM study_blocks WHERE workspace_id = 'ws_1';`)).toHaveLength(0);
    expect(db.getAllSync(`SELECT id FROM study_blocks WHERE workspace_id = 'ws_2';`)).toHaveLength(1);
    expect(db.getAllSync(`SELECT id FROM study_plans WHERE workspace_id = 'ws_1';`)).toHaveLength(0);

    const cls = db.getFirstSync<{ status: string; revised: number; completed_at: number | null }>(
      `SELECT status, revised, completed_at FROM course_classes WHERE id = 'c1';`,
    );
    expect(cls).toEqual({ status: 'PENDING', revised: 0, completed_at: null });

    const clin = db.getFirstSync<{ skill_lab_done: number; clinical_done: number; status: string; notes: string }>(
      `SELECT skill_lab_done, clinical_done, status, notes FROM nursing_clinical_logs WHERE id = 'n1';`,
    );
    expect(clin).toEqual({ skill_lab_done: 0, clinical_done: 0, status: 'PENDING', notes: '' });
  });

  it('erases all user data and keeps safety backup + resets onboarding_completed', () => {
    const db = createMigratedMemoryDb();
    db.runSync(
      `INSERT INTO study_blocks (id, workspace_id, day_index, topic_id, title, subject, mins, status)
       VALUES ('b1', 'ws_1', 1, 't1', 'Task', 'Quant', 45, 'DONE');`,
    );
    db.runSync(`INSERT INTO app_prefs (key, value) VALUES ('onboarding_completed', '1');`);

    runEraseAllUserDataQueries(db, '{"backup":true}');

    expect(db.getAllSync('SELECT id FROM study_blocks;')).toHaveLength(0);
    expect(
      db.getFirstSync<{ value: string }>(
        `SELECT value FROM app_prefs WHERE key = 'p3_pre_erase_backup_json';`,
      )?.value,
    ).toBe('{"backup":true}');
    expect(
      db.getFirstSync<{ value: string }>(
        `SELECT value FROM app_prefs WHERE key = 'onboarding_completed';`,
      )?.value,
    ).toBe('0');
  });
});
