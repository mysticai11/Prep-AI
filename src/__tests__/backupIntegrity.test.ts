import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
  buildSqliteBackupJson,
  executeAtomicRestore,
  filterUserPrefs,
  parseSqliteBackupJson,
  previewBackupPayload,
  type BlackbookProgressRow,
  type SqliteRestoreDriver,
} from '../core/backup/sqliteBackup';
import { runMigrations } from '../db/migrations';

interface AdapterDb extends SqliteRestoreDriver {
  getAllSync: <T>(sql: string, params?: Array<string | number | null>) => T[];
  getFirstSync: <T>(sql: string, params?: Array<string | number | null>) => T | null;
  raw: DatabaseSync;
}

function createMemoryKuonDb(): AdapterDb {
  const raw = new DatabaseSync(':memory:');
  const adapter: AdapterDb = {
    raw,
    execSync: (sql: string) => {
      raw.exec(sql);
    },
    runSync: (sql: string, params: Array<string | number | null> = []) => {
      return raw.prepare(sql).run(...params);
    },
    getAllSync: <T>(sql: string, params: Array<string | number | null> = []) => {
      return raw.prepare(sql).all(...params) as T[];
    },
    getFirstSync: <T>(sql: string, params: Array<string | number | null> = []) => {
      const row = raw.prepare(sql).get(...params) as T | undefined;
      return row ?? null;
    },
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

function seedRichUserDb(db: AdapterDb) {
  // Rebuildable atlas chapter + internal migration flags + user prefs
  db.runSync(
    `INSERT INTO atlas_chapters (id, workspace_ids_json, subject, canonical_topic_id, title, tag_label, markdown_body, high_yield_rank)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
    ['atlas_1', '["jkssb"]', 'Computers', 't_excel', 'Excel Guide', 'CORE', '# Formulas', 1],
  );
  db.runSync(
    `INSERT INTO blackbook_items (id, category, term, meaning, synonyms_antonyms, exam_example, repeat_tier, pass_level, reviewed_count, last_reviewed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    ['bb_1', 'SYN_ANT', 'cogent', 'clear and convincing', 'persuasive', 'A cogent argument.', 'EDITORIAL_2026', 3, 4, 1798000001000],
  );
  db.runSync(
    `INSERT INTO blackbook_items (id, category, term, meaning, synonyms_antonyms, exam_example, repeat_tier, pass_level, reviewed_count, last_reviewed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    ['bb_2', 'IDIOM', 'bite the bullet', 'face difficulty', null, 'He bit the bullet.', 'TOP_200', 1, 0, null],
  );

  // Internal flags (must NOT be overwritten by restore)
  db.runSync('INSERT INTO app_prefs (key, value) VALUES (?, ?);', ['v4_progressive_compiled', '1']);
  db.runSync('INSERT INTO app_prefs (key, value) VALUES (?, ?);', ['v42_maths_hero_seeded', '1']);
  db.runSync('INSERT INTO app_prefs (key, value) VALUES (?, ?);', ['v43_clean_block_titles', '1']);

  // User prefs (MUST be backed up & restored)
  db.runSync('INSERT INTO app_prefs (key, value) VALUES (?, ?);', ['theme', 'MIDNIGHT']);
  db.runSync('INSERT INTO app_prefs (key, value) VALUES (?, ?);', ['active_workspace', 'jkssb']);
  db.runSync('INSERT INTO app_prefs (key, value) VALUES (?, ?);', ['selected_day', '14']);
  db.runSync('INSERT INTO app_prefs (key, value) VALUES (?, ?);', ['if_then_cue', 'Tea then Maths']);
  db.runSync('INSERT INTO app_prefs (key, value) VALUES (?, ?);', ['reduced_motion', '1']);
  db.runSync('INSERT INTO app_prefs (key, value) VALUES (?, ?);', ['sfx_enabled', '1']);
  db.runSync('INSERT INTO app_prefs (key, value) VALUES (?, ?);', ['sakuga_enabled', '0']);

  // All 17 user tables populated with v2-v7 columns
  db.runSync(
    `INSERT INTO workspaces
     (id, name, is_dated, start_date, exam_date, pace_weeks, emergency_mode, taper_days,
      total_questions, max_marks, pos_mark, neg_mark, target_cutoff, typing_benchmark_wpm, subjects_json,
      ncc_bonus, sectional_locks_json, section_weights_json, urdu_paper2_enabled,
      is_custom, is_customized, source_filename, imported_at, verified_at, verified_source, revision_days_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    ['jkssb', 'JKSSB Junior Assistant', 1, '2027-01-01', '2027-11-01', 9, 0, 10, 80, 80, 1, 0.25, 68, 35, '["Computers","Maths"]', 6, '{"Computers":900}', '{"Computers":{"maxMarks":20}}', 1, 0, 1, 'syllabus.docx', 1798000008000, 1798000010000, 'Official PDF', '[3,7]'],
  );
  db.runSync(
    `INSERT INTO canonical_topics
     (id, title, subject, yield_marks, est_hours, mastery_status, skipped, pdf_uri, pdf_page,
      diagnostic_band, subtopics_json, subtopics_done_json, pyq_frequency_label, trap_2026_note,
      course_guidance, is_custom, is_customized, is_high_yield, priority_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    ['t_excel', 'MS Excel', 'Computers', 6, 3, 'SOLID', 0, 'file:///docs/excel.pdf', 42, 'SPEED_GAP', '["IF","COUNTIF"]', '["IF"]', '19 Qs', 'Watch #VALUE!', 'Keep ch 4', 1, 1, 1, 20],
  );
  db.runSync(
    'INSERT INTO workspace_topics (workspace_id, topic_id, is_delta, exam_weight) VALUES (?, ?, ?, ?);',
    ['jkssb', 't_excel', 1, 1.5],
  );
  db.runSync(
    `INSERT INTO study_blocks
     (id, workspace_id, day_index, topic_id, title, subject, mins, status, completed_at, pushed_from_day, class_number, is_custom, block_kind, revision_step)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    ['blk_1', 'jkssb', 14, null, 'Maths Hero — Class 14', 'Maths', 60, 'DONE', 1798000002000, 13, 14, 1, 'STUDY', null],
  );
  db.runSync('INSERT INTO vocab_daily (date_iso, words_count, idioms_count) VALUES (?, ?, ?);', ['2026-12-25', 12, 4]);
  db.runSync('INSERT INTO cheat_sheets (subject_id, markdown_content, updated_at) VALUES (?, ?, ?);', ['Computers', 'Ctrl+S saves', 1798000003000]);
  db.runSync(
    `INSERT INTO fsrs_cards
     (id, subject, bucket, prompt, answer, photo_uri, stability, difficulty, due_at, reps, lapses, state, canonical_topic_id, is_hypercorrection, trap_tag)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    ['fsrs_1', 'Computers', 'CONCEPT', 'What does COUNTIF do?', 'Counts matching cells', 'file:///tmp/photo.jpg', 3.4, 5.2, 1798100000000, 2, 1, 2, 't_excel', 1, 'Keyword swap'],
  );
  db.runSync(
    `INSERT INTO mock_attempts
     (id, workspace_id, taken_at, score, max_marks, pass1_sec, pass2_sec, sure_correct, sure_total, fifty_correct, fifty_total, guess_correct, guess_total, autopsy_json, sectional_json, shift_difficulty, platform_percentile, unseen_easy_tail_count, ckt_score)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    ['mock_1', 'jkssb', 1798000004000, 56.5, 80, 2100, 900, 48, 52, 9, 14, 2, 6, '{"CONCEPT":4}', '[{"subject":"Computers"}]', 'HARD', 91.4, 3, 27],
  );
  db.runSync(
    `INSERT INTO typing_sessions
     (id, taken_at, mode, strict_no_backspace, net_wpm, accuracy, weak_keys_json, eval_profile, full_mistakes, half_mistakes, error_pct, key_depressions, source_site, screenshot_uri, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    ['typ_1', 1798000005000, '10M', 1, 44.5, 96.2, '{"q":3}', 'SSC_DEST', 2, 3, 1.75, 2000, 'Monkeytype', 'file:///docs/typing-screenshots/typing_1.png', 'Wired USB'],
  );
  db.runSync(
    'INSERT INTO telemetry_sessions (id, started_at, ended_at, block_id, completion_hour, completed) VALUES (?, ?, ?, ?, ?, ?);',
    ['tel_1', 1798000000000, 1798003600000, 'blk_1', 7, 1],
  );
  db.runSync(
    'INSERT INTO subject_configs (workspace_id, subject_id, tracking_mode, course_name, total_classes, classes_per_day) VALUES (?, ?, ?, ?, ?, ?);',
    ['jkssb', 'Maths', 'class_based', 'Maths Hero', 90, 2],
  );
  db.runSync(
    `INSERT INTO course_classes
     (id, workspace_id, subject_id, class_number, title, notes, status, revised, linked_topic_ids_json, pdf_uri, pdf_page, completed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    ['cls_jkssb_maths_014', 'jkssb', 'Maths', 14, 'Successive %', 'Check ratio shortcut', 'DONE', 1, '["t_excel"]', 'file:///docs/m14.pdf', 7, 1798000006000],
  );
  db.runSync(
    'INSERT INTO pyq_packs (id, name, workspace_id, source_note, imported_at) VALUES (?, ?, ?, ?, ?);',
    ['pack_user', 'My Custom Pack', 'jkssb', 'Official PDF', 1798000007000],
  );
  db.runSync(
    'INSERT INTO pyq_passages (id, pack_id, subject, format, title, body_markdown) VALUES (?, ?, ?, ?, ?, ?);',
    ['psg_1', 'pack_user', 'English', 'RC_PASSAGE', 'Passage 1', 'Sample paragraph text.'],
  );
  db.runSync(
    `INSERT INTO pyq_questions
     (id, pack_id, workspace_ids_json, subject, canonical_topic_id, pyq_exam, pyq_year, difficulty, stem, options_json, correct_index, explanation, shortcut_tip, question_format, passage_id, trap_clue)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    ['q_1', 'pack_user', '["jkssb"]', 'Computers', 't_excel', 'JKSSB JA', 2024, 'MEDIUM', 'Excel stem?', '["A","B","C","D"]', 1, 'Because B', 'Tip B', 'MULTI_STATEMENT', 'psg_1', 'NOT'],
  );
  db.runSync(
    `INSERT INTO pyq_attempt_items
     (id, attempt_id, question_id, canonical_topic_id, selected_index, is_correct, time_spent_sec, confidence, pass_num, autopsy_bucket)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    ['pai_1', 'mock_1', 'q_1', 't_excel', 1, 1, 45, 'SURE', 1, null],
  );
  db.runSync(
    `INSERT INTO drill_sessions
     (id, date_iso, deck_id, taken_at, correct_count, total_count, elapsed_sec, avg_sec, input_mode)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    ['drl_1', '2026-12-25', 'MENTAL_MATHS', 1798000009000, 9, 10, 95, 9.5, 'KEYPAD'],
  );
}

function readAllUserData(db: AdapterDb) {
  const rawPrefs = db.getAllSync<{ key: string; value: string }>('SELECT key, value FROM app_prefs;');
  const prefsObj: Record<string, string> = {};
  for (const r of rawPrefs) prefsObj[r.key] = r.value;
  return {
    workspaces: db.getAllSync('SELECT * FROM workspaces ORDER BY id ASC;'),
    canonicalTopics: db.getAllSync('SELECT * FROM canonical_topics ORDER BY id ASC;'),
    workspaceTopics: db.getAllSync('SELECT * FROM workspace_topics ORDER BY workspace_id, topic_id;'),
    studyBlocks: db.getAllSync('SELECT * FROM study_blocks ORDER BY id ASC;'),
    vocabDaily: db.getAllSync('SELECT * FROM vocab_daily ORDER BY date_iso ASC;'),
    cheatSheets: db.getAllSync('SELECT * FROM cheat_sheets ORDER BY subject_id ASC;'),
    fsrsCards: db.getAllSync('SELECT * FROM fsrs_cards ORDER BY id ASC;'),
    mockAttempts: db.getAllSync('SELECT * FROM mock_attempts ORDER BY id ASC;'),
    typingSessions: db.getAllSync('SELECT * FROM typing_sessions ORDER BY id ASC;'),
    telemetrySessions: db.getAllSync('SELECT * FROM telemetry_sessions ORDER BY id ASC;'),
    subjectConfigs: db.getAllSync('SELECT * FROM subject_configs ORDER BY workspace_id, subject_id;'),
    courseClasses: db.getAllSync('SELECT * FROM course_classes ORDER BY id ASC;'),
    pyqPacks: db.getAllSync('SELECT * FROM pyq_packs ORDER BY id ASC;'),
    pyqPassages: db.getAllSync('SELECT * FROM pyq_passages ORDER BY id ASC;'),
    pyqQuestions: db.getAllSync('SELECT * FROM pyq_questions ORDER BY id ASC;'),
    pyqAttemptItems: db.getAllSync('SELECT * FROM pyq_attempt_items ORDER BY id ASC;'),
    drillSessions: db.getAllSync('SELECT * FROM drill_sessions ORDER BY id ASC;'),
    blackbookProgress: db.getAllSync<BlackbookProgressRow>(
      'SELECT id, pass_level, reviewed_count, last_reviewed_at FROM blackbook_items ORDER BY id ASC;',
    ),
    userPrefs: filterUserPrefs(prefsObj) as Record<string, string>,
  };
}

describe('Phase 1 — Atomic SQLite Backup Integrity (node:sqlite)', () => {
  it('export -> wipe -> restore returns identical rows across all user tables & v2-v6 columns', () => {
    const db = createMemoryKuonDb();
    seedRichUserDb(db);
    const before = readAllUserData(db);
    const json = buildSqliteBackupJson(before as Parameters<typeof buildSqliteBackupJson>[0]);

    // Wipe every user table + reset blackbook progress + flip user prefs (keep atlas & internal flags)
    db.execSync(`
      DELETE FROM workspaces; DELETE FROM canonical_topics; DELETE FROM workspace_topics;
      DELETE FROM study_blocks; DELETE FROM vocab_daily; DELETE FROM cheat_sheets;
      DELETE FROM fsrs_cards; DELETE FROM mock_attempts; DELETE FROM typing_sessions;
      DELETE FROM telemetry_sessions; DELETE FROM subject_configs; DELETE FROM course_classes;
      DELETE FROM pyq_attempt_items; DELETE FROM pyq_questions; DELETE FROM pyq_passages; DELETE FROM pyq_packs;
      DELETE FROM drill_sessions;
      UPDATE blackbook_items SET pass_level = 1, reviewed_count = 0, last_reviewed_at = NULL;
      UPDATE app_prefs SET value = 'LIGHT' WHERE key = 'theme';
      UPDATE app_prefs SET value = '0' WHERE key = 'sfx_enabled';
    `);

    const parsed = parseSqliteBackupJson(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    executeAtomicRestore(db, parsed.data);

    const after = readAllUserData(db);
    expect(after).toEqual(before);

    // Rebuildable atlas chapter & internal migration flags untouched
    expect(db.getAllSync('SELECT id FROM atlas_chapters;')).toEqual([{ id: 'atlas_1' }]);
    expect(db.getFirstSync<{ value: string }>("SELECT value FROM app_prefs WHERE key = 'v4_progressive_compiled';")?.value).toBe('1');
    expect(db.getFirstSync<{ value: string }>("SELECT value FROM app_prefs WHERE key = 'v42_maths_hero_seeded';")?.value).toBe('1');
    expect(db.getFirstSync<{ value: string }>("SELECT value FROM app_prefs WHERE key = 'v43_clean_block_titles';")?.value).toBe('1');
    db.raw.close();
  });

  it('restores an old version 2 backup fixture and preserves existing seeded PYQ tables & blackbook progress', () => {
    const db = createMemoryKuonDb();
    seedRichUserDb(db);

    const oldV2Fixture = JSON.stringify({
      version: 2,
      exportedAt: 1790000000000,
      snapshot: {
        workspaces: [
          {
            id: 'jkssb',
            name: 'JKSSB Old',
            is_dated: 1,
            start_date: '2027-01-01',
            exam_date: '2027-03-01',
            pace_weeks: 8,
            emergency_mode: 0,
            taper_days: 10,
            total_questions: 80,
            max_marks: 80,
            pos_mark: 1,
            neg_mark: 0.25,
            target_cutoff: 60,
            typing_benchmark_wpm: 35,
            subjects_json: '["Computers"]',
          },
        ],
        canonicalTopics: [
          {
            id: 't_old',
            title: 'Old Topic',
            subject: 'Computers',
            yield_marks: 4,
            est_hours: 2,
            mastery_status: 'OKAY',
            skipped: 0,
            pdf_uri: null,
            pdf_page: null,
          },
        ],
        workspaceTopics: [{ workspace_id: 'jkssb', topic_id: 't_old', is_delta: 0, exam_weight: 1 }],
        studyBlocks: [
          {
            id: 'old_blk',
            workspace_id: 'jkssb',
            day_index: 1,
            topic_id: 't_old',
            title: 'Study Old Topic',
            subject: 'Computers',
            mins: 45,
            status: 'DONE',
            completed_at: 1790000000000,
            pushed_from_day: null,
          },
        ],
        vocabDaily: [],
        cheatSheets: [],
        fsrsCards: [],
        mockAttempts: [],
        typingSessions: [],
        telemetrySessions: [],
      },
    });

    const parsed = parseSqliteBackupJson(oldV2Fixture);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.sourceVersion).toBe(2);
    expect(parsed.data.hasPyqTables).toBe(false);
    expect(parsed.data.hasBlackbookProgress).toBe(false);

    executeAtomicRestore(db, parsed.data);

    expect(db.getFirstSync<{ name: string }>('SELECT name FROM workspaces WHERE id = ?;', ['jkssb'])?.name).toBe('JKSSB Old');
    expect(db.getFirstSync<{ status: string }>('SELECT status FROM study_blocks WHERE id = ?;', ['old_blk'])?.status).toBe('DONE');
    // Seeded PYQ rows and blackbook progress are NOT wiped when v2 backup didn't include them
    expect(db.getAllSync('SELECT id FROM pyq_questions;')).toEqual([{ id: 'q_1' }]);
    expect(db.getFirstSync<{ pass_level: number }>("SELECT pass_level FROM blackbook_items WHERE id = 'bb_1';")?.pass_level).toBe(3);
    db.raw.close();
  });

  it('rejects corrupt JSON, invalid version, empty workspaces, and bad field types without changing data', () => {
    const db = createMemoryKuonDb();
    seedRichUserDb(db);
    const before = readAllUserData(db);

    const badInputs = [
      '{not valid json',
      JSON.stringify({ version: 99, snapshot: { workspaces: [], canonicalTopics: [], workspaceTopics: [], studyBlocks: [] } }),
      JSON.stringify({ version: 3, snapshot: { workspaces: [], canonicalTopics: [], workspaceTopics: [], studyBlocks: [] } }),
      JSON.stringify({
        version: 3,
        snapshot: {
          workspaces: [{ id: 'jkssb', name: 'Bad', is_dated: 1, pace_weeks: -2, subjects_json: '[]' }],
          canonicalTopics: [],
          workspaceTopics: [],
          studyBlocks: [],
        },
      }),
    ];

    for (const bad of badInputs) {
      const res = parseSqliteBackupJson(bad);
      expect(res.ok).toBe(false);
    }

    expect(readAllUserData(db)).toEqual(before);
    db.raw.close();
  });

  it('strips internal migration/seed flags from userPrefs so backups cannot reset migrations', () => {
    const db = createMemoryKuonDb();
    seedRichUserDb(db);
    const snapshot = readAllUserData(db);
    const injected = JSON.parse(
      buildSqliteBackupJson(snapshot as Parameters<typeof buildSqliteBackupJson>[0]),
    );
    injected.snapshot.userPrefs.v4_progressive_compiled = '0';
    injected.snapshot.userPrefs.v42_maths_hero_seeded = '0';
    injected.snapshot.userPrefs.v43_clean_block_titles = '0';
    injected.snapshot.userPrefs.theme = 'AMOLED';

    const parsed = parseSqliteBackupJson(JSON.stringify(injected));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.userPrefs).not.toHaveProperty('v4_progressive_compiled');
    expect(parsed.data.userPrefs).not.toHaveProperty('v42_maths_hero_seeded');
    expect(parsed.data.userPrefs).not.toHaveProperty('v43_clean_block_titles');
    expect(parsed.data.userPrefs.theme).toBe('AMOLED');

    executeAtomicRestore(db, parsed.data);
    expect(db.getFirstSync<{ value: string }>("SELECT value FROM app_prefs WHERE key = 'theme';")?.value).toBe('AMOLED');
    expect(db.getFirstSync<{ value: string }>("SELECT value FROM app_prefs WHERE key = 'v4_progressive_compiled';")?.value).toBe('1');
    db.raw.close();
  });

  it('rolls back the entire single transaction when a SQL constraint fails mid-restore', () => {
    const db = createMemoryKuonDb();
    seedRichUserDb(db);
    const before = readAllUserData(db);

    const payload = JSON.parse(
      buildSqliteBackupJson(before as Parameters<typeof buildSqliteBackupJson>[0]),
    );
    // Inject duplicate primary key on study_blocks -> passes Zod, fails SQLite UNIQUE constraint mid-transaction!
    payload.snapshot.studyBlocks.push({ ...payload.snapshot.studyBlocks[0] });
    payload.snapshot.workspaces[0].name = 'SHOULD NEVER COMMIT';

    const parsed = parseSqliteBackupJson(JSON.stringify(payload));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(() => executeAtomicRestore(db, parsed.data)).toThrow();
    // Entire transaction rolled back: zero partial deletes, zero renamed workspace!
    expect(readAllUserData(db)).toEqual(before);
    db.raw.close();
  });

  it('previews a valid backup payload read-only with exact exported date and item counts', () => {
    const db = createMemoryKuonDb();
    seedRichUserDb(db);
    const json = buildSqliteBackupJson(
      readAllUserData(db) as Parameters<typeof buildSqliteBackupJson>[0],
    );
    const res = previewBackupPayload(json);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.preview.schemaVersion).toBeGreaterThanOrEqual(4);
    expect(res.preview.workspaceCount).toBe(1);
    expect(res.preview.topicCount).toBeGreaterThanOrEqual(1);
    expect(res.preview.totalBlocksCount).toBeGreaterThanOrEqual(1);
    expect(res.preview.drillSessionsCount).toBeGreaterThanOrEqual(1);
    expect(res.preview.exportedAtIso).toMatch(/^\d{4}-\d{2}-\d{2}/);
    db.raw.close();
  });

  it('rejects corrupt or malformed JSON during preview with a clear error message', () => {
    const bad = previewBackupPayload('{not valid json');
    expect(bad.ok).toBe(false);
    if (bad.ok) return;
    expect(bad.error.length).toBeGreaterThan(0);

    const wrongShape = previewBackupPayload('{"hello":"world"}');
    expect(wrongShape.ok).toBe(false);
  });

  it('round-trips v14 daily_notes, study_plans.start_date, study_blocks.sort_order, and tri-exam prefs identically', () => {
    const db = createMemoryKuonDb();
    seedRichUserDb(db);
    db.runSync(
      `INSERT INTO study_plans (id, workspace_id, name, start_date, target_date, study_weekdays, created_at)
       VALUES ('sp_v14', 'jkssb', 'Sprint', '2026-12-20', '2027-01-10', '[1,2,3,4,5]', 1798000000000);`,
      [],
    );
    db.runSync(
      `INSERT INTO study_blocks (id, workspace_id, day_index, topic_id, title, subject, mins, status, sort_order)
       VALUES ('blk_sort', 'jkssb', 1, 't_excel', 'Sorted First', 'Computers', 45, 'PENDING', -3);`,
      [],
    );
    db.runSync(
      `INSERT INTO daily_notes (id, workspace_id, day_index, date_iso, body, applied_summary, updated_at)
       VALUES ('dn_1', 'jkssb', 1, '2026-12-27', 'did syllogism 45m', '1 logged', 1798000002000);`,
      [],
    );
    db.runSync(`INSERT INTO app_prefs (key, value) VALUES ('tri_exam_expanded_json', '{"t_math_di":true}');`, []);
    db.runSync(`INSERT INTO app_prefs (key, value) VALUES ('tri_exam_pst_pet_json', '{"pst_m_ht":true}');`, []);
    db.runSync(`INSERT INTO app_prefs (key, value) VALUES ('plan_dismissed_carry_week', '1');`, []);

    const data = readAllUserData(db) as Record<string, unknown>;
    data.studyPlans = db.getAllSync('SELECT * FROM study_plans;');
    data.dailyNotes = db.getAllSync('SELECT * FROM daily_notes;');
    const json = buildSqliteBackupJson(data as Parameters<typeof buildSqliteBackupJson>[0]);
    expect(JSON.parse(json).version).toBe(7);

    const parsed = parseSqliteBackupJson(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const freshDb = createMemoryKuonDb();
    executeAtomicRestore(freshDb, parsed.data);

    expect(
      freshDb.getFirstSync<{ start_date: string | null }>(
        `SELECT start_date FROM study_plans WHERE id = 'sp_v14';`,
      )?.start_date,
    ).toBe('2026-12-20');
    expect(
      freshDb.getFirstSync<{ sort_order: number | null }>(
        `SELECT sort_order FROM study_blocks WHERE id = 'blk_sort';`,
      )?.sort_order,
    ).toBe(-3);
    expect(
      freshDb.getFirstSync<{ body: string; applied_summary: string | null }>(
        `SELECT body, applied_summary FROM daily_notes WHERE id = 'dn_1';`,
      ),
    ).toEqual({ body: 'did syllogism 45m', applied_summary: '1 logged' });
    expect(
      freshDb.getFirstSync<{ value: string }>(
        `SELECT value FROM app_prefs WHERE key = 'tri_exam_pst_pet_json';`,
      )?.value,
    ).toBe('{"pst_m_ht":true}');
    expect(
      freshDb.getFirstSync<{ value: string }>(
        `SELECT value FROM app_prefs WHERE key = 'plan_dismissed_carry_week';`,
      )?.value,
    ).toBe('1');
    db.raw.close();
    freshDb.raw.close();
  });

  it('clears one-time curriculum sync flags on executeAtomicRestore so pre-v16 backups re-sync cleanly', () => {
    const db = createMemoryKuonDb();
    seedRichUserDb(db);
    const json = buildSqliteBackupJson(
      readAllUserData(db) as unknown as Parameters<typeof buildSqliteBackupJson>[0],
    );
    const parsed = parseSqliteBackupJson(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const targetDb = createMemoryKuonDb();
    targetDb.runSync(`INSERT OR REPLACE INTO app_prefs (key, value) VALUES ('v16_master_syllabus_sync_v1', '1');`, []);
    targetDb.runSync(`INSERT OR REPLACE INTO app_prefs (key, value) VALUES ('v16_her_clean_sem3_v1', '1');`, []);
    targetDb.runSync(`INSERT OR REPLACE INTO app_prefs (key, value) VALUES ('v16_her_clean_sem3_v2', '1');`, []);
    targetDb.runSync(`INSERT OR REPLACE INTO app_prefs (key, value) VALUES ('v72_inc_verbatim_synced', '1');`, []);

    executeAtomicRestore(targetDb, parsed.data);

    for (const key of [
      'v16_master_syllabus_sync_v1',
      'v16_her_clean_sem3_v1',
      'v16_her_clean_sem3_v2',
      'v72_inc_verbatim_synced',
    ]) {
      expect(
        targetDb.getFirstSync<{ value: string }>(`SELECT value FROM app_prefs WHERE key = ?;`, [key]),
      ).toBeNull();
    }
    db.raw.close();
    targetDb.raw.close();
  });
});
