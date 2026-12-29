import type { SQLiteDatabase } from 'expo-sqlite';

const MIGRATION_V1 = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  is_dated INTEGER NOT NULL,
  start_date TEXT,
  exam_date TEXT,
  pace_weeks INTEGER NOT NULL,
  emergency_mode INTEGER NOT NULL DEFAULT 0,
  taper_days INTEGER NOT NULL DEFAULT 10,
  total_questions INTEGER NOT NULL DEFAULT 80,
  max_marks INTEGER NOT NULL DEFAULT 80,
  pos_mark REAL NOT NULL DEFAULT 1,
  neg_mark REAL NOT NULL DEFAULT 0.25,
  target_cutoff REAL NOT NULL DEFAULT 68,
  typing_benchmark_wpm INTEGER NOT NULL DEFAULT 35,
  subjects_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS canonical_topics (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subject TEXT NOT NULL,
  yield_marks REAL NOT NULL,
  est_hours REAL NOT NULL,
  mastery_status TEXT NOT NULL DEFAULT 'TODO',
  skipped INTEGER NOT NULL DEFAULT 0,
  pdf_uri TEXT,
  pdf_page INTEGER
);

CREATE TABLE IF NOT EXISTS workspace_topics (
  workspace_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  is_delta INTEGER NOT NULL DEFAULT 0,
  exam_weight REAL NOT NULL DEFAULT 1,
  PRIMARY KEY (workspace_id, topic_id)
);

CREATE TABLE IF NOT EXISTS study_blocks (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  day_index INTEGER NOT NULL,
  topic_id TEXT,
  title TEXT NOT NULL,
  subject TEXT NOT NULL,
  mins INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  completed_at INTEGER,
  pushed_from_day INTEGER
);

CREATE INDEX IF NOT EXISTS idx_blocks_ws_day ON study_blocks (workspace_id, day_index);

CREATE TABLE IF NOT EXISTS vocab_daily (
  date_iso TEXT PRIMARY KEY,
  words_count INTEGER NOT NULL DEFAULT 0,
  idioms_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS cheat_sheets (
  subject_id TEXT PRIMARY KEY,
  markdown_content TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS fsrs_cards (
  id TEXT PRIMARY KEY,
  subject TEXT NOT NULL,
  bucket TEXT NOT NULL,
  prompt TEXT NOT NULL,
  answer TEXT NOT NULL,
  photo_uri TEXT,
  stability REAL NOT NULL,
  difficulty REAL NOT NULL,
  due_at INTEGER NOT NULL,
  reps INTEGER NOT NULL,
  lapses INTEGER NOT NULL,
  state INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_fsrs_due ON fsrs_cards (due_at);

CREATE TABLE IF NOT EXISTS mock_attempts (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  taken_at INTEGER NOT NULL,
  score REAL NOT NULL,
  max_marks REAL NOT NULL,
  pass1_sec INTEGER NOT NULL,
  pass2_sec INTEGER NOT NULL,
  sure_correct INTEGER NOT NULL,
  sure_total INTEGER NOT NULL,
  fifty_correct INTEGER NOT NULL,
  fifty_total INTEGER NOT NULL,
  guess_correct INTEGER NOT NULL,
  guess_total INTEGER NOT NULL,
  autopsy_json TEXT NOT NULL,
  sectional_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS typing_sessions (
  id TEXT PRIMARY KEY,
  taken_at INTEGER NOT NULL,
  mode TEXT NOT NULL,
  strict_no_backspace INTEGER NOT NULL,
  net_wpm REAL NOT NULL,
  accuracy REAL NOT NULL,
  weak_keys_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS telemetry_sessions (
  id TEXT PRIMARY KEY,
  started_at INTEGER NOT NULL,
  ended_at INTEGER NOT NULL,
  block_id TEXT,
  completion_hour INTEGER NOT NULL,
  completed INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS app_prefs (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

function addColumnIfMissing(
  db: SQLiteDatabase,
  table: string,
  column: string,
  definition: string,
): void {
  const cols = db.getAllSync<{ name: string }>(`PRAGMA table_info(${table});`);
  if (!cols.some((c) => c.name === column)) {
    db.execSync(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
  }
}

const MIGRATION_V2_TABLES = `
CREATE TABLE IF NOT EXISTS pyq_packs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  source_note TEXT,
  imported_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS pyq_questions (
  id TEXT PRIMARY KEY,
  pack_id TEXT NOT NULL,
  workspace_ids_json TEXT NOT NULL,
  subject TEXT NOT NULL,
  canonical_topic_id TEXT NOT NULL,
  pyq_exam TEXT NOT NULL,
  pyq_year INTEGER NOT NULL,
  difficulty TEXT NOT NULL,
  stem TEXT NOT NULL,
  options_json TEXT NOT NULL,
  correct_index INTEGER NOT NULL,
  explanation TEXT NOT NULL,
  shortcut_tip TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pyq_pack ON pyq_questions (pack_id);
CREATE INDEX IF NOT EXISTS idx_pyq_topic ON pyq_questions (canonical_topic_id);

CREATE TABLE IF NOT EXISTS pyq_attempt_items (
  id TEXT PRIMARY KEY,
  attempt_id TEXT NOT NULL,
  question_id TEXT NOT NULL,
  canonical_topic_id TEXT NOT NULL,
  selected_index INTEGER,
  is_correct INTEGER NOT NULL,
  time_spent_sec INTEGER NOT NULL,
  confidence TEXT NOT NULL,
  pass_num INTEGER NOT NULL,
  autopsy_bucket TEXT
);

CREATE INDEX IF NOT EXISTS idx_pyq_attempt ON pyq_attempt_items (attempt_id);
`;

const MIGRATION_V3_TABLES = `
CREATE TABLE IF NOT EXISTS pyq_passages (
  id TEXT PRIMARY KEY,
  pack_id TEXT NOT NULL,
  subject TEXT NOT NULL,
  format TEXT NOT NULL,
  title TEXT NOT NULL,
  body_markdown TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS atlas_chapters (
  id TEXT PRIMARY KEY,
  workspace_ids_json TEXT NOT NULL,
  subject TEXT NOT NULL,
  canonical_topic_id TEXT,
  title TEXT NOT NULL,
  tag_label TEXT NOT NULL,
  markdown_body TEXT NOT NULL,
  high_yield_rank INTEGER NOT NULL DEFAULT 100
);

CREATE INDEX IF NOT EXISTS idx_atlas_subject ON atlas_chapters (subject);

CREATE TABLE IF NOT EXISTS blackbook_items (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  term TEXT NOT NULL,
  meaning TEXT NOT NULL,
  synonyms_antonyms TEXT,
  exam_example TEXT NOT NULL,
  repeat_tier TEXT NOT NULL,
  pass_level INTEGER NOT NULL DEFAULT 1,
  reviewed_count INTEGER NOT NULL DEFAULT 0,
  last_reviewed_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_bb_cat_pass ON blackbook_items (category, pass_level);

CREATE TABLE IF NOT EXISTS search_documents (
  doc_id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  subject TEXT NOT NULL,
  title TEXT NOT NULL,
  snippet TEXT NOT NULL,
  body TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_search_kind_title ON search_documents (kind, title);
`;

const MIGRATION_V4_TABLES = `
CREATE TABLE IF NOT EXISTS subject_configs (
  workspace_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  tracking_mode TEXT NOT NULL DEFAULT 'topic_based',
  course_name TEXT NOT NULL DEFAULT '',
  total_classes INTEGER NOT NULL DEFAULT 90,
  classes_per_day INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (workspace_id, subject_id)
);

CREATE TABLE IF NOT EXISTS course_classes (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  class_number INTEGER NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PENDING',
  revised INTEGER NOT NULL DEFAULT 0,
  linked_topic_ids_json TEXT NOT NULL DEFAULT '[]',
  pdf_uri TEXT,
  pdf_page INTEGER,
  completed_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_course_classes_ws_sub ON course_classes (workspace_id, subject_id, class_number);
`;

export function runMigrations(db: SQLiteDatabase): void {
  db.execSync(
    'CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL);',
  );
  const row = db.getFirstSync<{ version: number }>(
    'SELECT MAX(version) as version FROM schema_migrations;',
  );
  let current = row?.version ?? 0;
  if (current < 1) {
    db.withTransactionSync(() => {
      db.execSync(MIGRATION_V1);
      db.runSync('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?);', [
        1,
        Date.now(),
      ]);
    });
    current = 1;
  }
  if (current < 2) {
    db.withTransactionSync(() => {
      addColumnIfMissing(db, 'workspaces', 'ncc_bonus', 'REAL NOT NULL DEFAULT 0');
      addColumnIfMissing(db, 'workspaces', 'sectional_locks_json', 'TEXT');
      addColumnIfMissing(db, 'workspaces', 'section_weights_json', 'TEXT');
      addColumnIfMissing(db, 'workspaces', 'urdu_paper2_enabled', 'INTEGER NOT NULL DEFAULT 0');
      addColumnIfMissing(db, 'canonical_topics', 'diagnostic_band', 'TEXT');
      db.execSync(MIGRATION_V2_TABLES);
      db.runSync('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?);', [
        2,
        Date.now(),
      ]);
    });
    current = 2;
  }
  if (current < 3) {
    db.withTransactionSync(() => {
      // canonical_topics v4 extensions
      addColumnIfMissing(db, 'canonical_topics', 'subtopics_json', "TEXT NOT NULL DEFAULT '[]'");
      addColumnIfMissing(db, 'canonical_topics', 'subtopics_done_json', "TEXT NOT NULL DEFAULT '[]'");
      addColumnIfMissing(db, 'canonical_topics', 'pyq_frequency_label', 'TEXT');
      addColumnIfMissing(db, 'canonical_topics', 'trap_2026_note', 'TEXT');
      addColumnIfMissing(db, 'canonical_topics', 'course_guidance', 'TEXT');
      // pyq_questions v4 extensions
      addColumnIfMissing(db, 'pyq_questions', 'question_format', "TEXT NOT NULL DEFAULT 'SINGLE'");
      addColumnIfMissing(db, 'pyq_questions', 'passage_id', 'TEXT');
      addColumnIfMissing(db, 'pyq_questions', 'trap_clue', 'TEXT');
      // fsrs_cards v4 extensions
      addColumnIfMissing(db, 'fsrs_cards', 'canonical_topic_id', 'TEXT');
      addColumnIfMissing(db, 'fsrs_cards', 'is_hypercorrection', 'INTEGER NOT NULL DEFAULT 0');
      addColumnIfMissing(db, 'fsrs_cards', 'trap_tag', 'TEXT');
      // mock_attempts v4 extensions
      addColumnIfMissing(db, 'mock_attempts', 'shift_difficulty', "TEXT NOT NULL DEFAULT 'MODERATE'");
      addColumnIfMissing(db, 'mock_attempts', 'platform_percentile', 'REAL');
      addColumnIfMissing(db, 'mock_attempts', 'unseen_easy_tail_count', 'INTEGER NOT NULL DEFAULT 0');
      addColumnIfMissing(db, 'mock_attempts', 'ckt_score', 'REAL');
      // typing_sessions v4 extensions
      addColumnIfMissing(db, 'typing_sessions', 'eval_profile', "TEXT NOT NULL DEFAULT 'JKSSB_JA'");
      addColumnIfMissing(db, 'typing_sessions', 'full_mistakes', 'INTEGER NOT NULL DEFAULT 0');
      addColumnIfMissing(db, 'typing_sessions', 'half_mistakes', 'INTEGER NOT NULL DEFAULT 0');
      addColumnIfMissing(db, 'typing_sessions', 'error_pct', 'REAL NOT NULL DEFAULT 0');
      addColumnIfMissing(db, 'typing_sessions', 'key_depressions', 'INTEGER NOT NULL DEFAULT 0');

      db.execSync(MIGRATION_V3_TABLES);
      db.runSync('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?);', [
        3,
        Date.now(),
      ]);
    });
    // Capability-checked FTS5 virtual table (outside main ALTER tx so unsupported builds never roll back v3)
    try {
      db.execSync(
        `CREATE VIRTUAL TABLE IF NOT EXISTS search_index_fts USING fts5(
          doc_id UNINDEXED,
          kind UNINDEXED,
          subject UNINDEXED,
          title,
          body,
          tokenize='unicode61'
        );`,
      );
    } catch {
      // Vendor SQLite without FTS5 falls back cleanly to search_documents LIKE queries
    }
    current = 3;
  }
  if (current < 4) {
    db.withTransactionSync(() => {
      addColumnIfMissing(db, 'canonical_topics', 'is_custom', 'INTEGER NOT NULL DEFAULT 0');
      addColumnIfMissing(db, 'canonical_topics', 'is_customized', 'INTEGER NOT NULL DEFAULT 0');
      addColumnIfMissing(db, 'canonical_topics', 'is_high_yield', 'INTEGER NOT NULL DEFAULT 0');
      addColumnIfMissing(db, 'canonical_topics', 'priority_order', 'INTEGER NOT NULL DEFAULT 100');
      addColumnIfMissing(db, 'study_blocks', 'class_number', 'INTEGER');
      addColumnIfMissing(db, 'study_blocks', 'is_custom', 'INTEGER NOT NULL DEFAULT 0');
      db.execSync(MIGRATION_V4_TABLES);
      db.runSync('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?);', [
        4,
        Date.now(),
      ]);
    });
    current = 4;
  }
  if (current < 5) {
    db.withTransactionSync(() => {
      addColumnIfMissing(db, 'typing_sessions', 'source_site', 'TEXT');
      addColumnIfMissing(db, 'typing_sessions', 'screenshot_uri', 'TEXT');
      addColumnIfMissing(db, 'typing_sessions', 'note', 'TEXT');
      db.runSync('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?);', [
        5,
        Date.now(),
      ]);
    });
    current = 5;
  }
  if (current < 6) {
    db.withTransactionSync(() => {
      addColumnIfMissing(db, 'workspaces', 'is_custom', 'INTEGER NOT NULL DEFAULT 0');
      addColumnIfMissing(db, 'workspaces', 'is_customized', 'INTEGER NOT NULL DEFAULT 0');
      addColumnIfMissing(db, 'workspaces', 'source_filename', 'TEXT');
      addColumnIfMissing(db, 'workspaces', 'imported_at', 'INTEGER');
      db.execSync(`
        CREATE TABLE IF NOT EXISTS drill_sessions (
          id TEXT PRIMARY KEY,
          date_iso TEXT NOT NULL,
          deck_id TEXT NOT NULL,
          taken_at INTEGER NOT NULL,
          correct_count INTEGER NOT NULL,
          total_count INTEGER NOT NULL,
          elapsed_sec INTEGER NOT NULL,
          avg_sec REAL NOT NULL,
          input_mode TEXT NOT NULL DEFAULT 'MCQ'
        );
        CREATE INDEX IF NOT EXISTS idx_drill_date ON drill_sessions (date_iso, taken_at);
      `);
      db.runSync('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?);', [
        6,
        Date.now(),
      ]);
    });
    current = 6;
  }
  if (current < 7) {
    db.withTransactionSync(() => {
      addColumnIfMissing(db, 'workspaces', 'verified_at', 'INTEGER');
      addColumnIfMissing(db, 'workspaces', 'verified_source', 'TEXT');
      addColumnIfMissing(db, 'workspaces', 'revision_days_json', "TEXT NOT NULL DEFAULT '[3,7]'");
      addColumnIfMissing(db, 'study_blocks', 'block_kind', "TEXT NOT NULL DEFAULT 'STUDY'");
      addColumnIfMissing(db, 'study_blocks', 'revision_step', 'INTEGER');
      db.execSync(
        `UPDATE workspaces
         SET verified_at = COALESCE(imported_at, 1798000000000),
             verified_source = COALESCE(source_filename, 'Custom syllabus')
         WHERE COALESCE(is_custom, 0) = 1 AND verified_at IS NULL;`,
      );
      db.runSync('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?);', [
        7,
        Date.now(),
      ]);
    });
    current = 7;
  }
  if (current < 8) {
    db.withTransactionSync(() => {
      addColumnIfMissing(db, 'workspaces', 'profile_json', "TEXT NOT NULL DEFAULT '{}'");
      addColumnIfMissing(db, 'study_blocks', 'track_kind', "TEXT NOT NULL DEFAULT 'PRIMARY'");
      db.runSync('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?);', [
        8,
        Date.now(),
      ]);
    });
    current = 8;
  }
  if (current < 9) {
    db.withTransactionSync(() => {
      db.execSync(`
        CREATE TABLE IF NOT EXISTS exam_milestones (
          id TEXT PRIMARY KEY,
          workspace_id TEXT NOT NULL,
          semester INTEGER NOT NULL DEFAULT 1,
          title TEXT NOT NULL,
          kind TEXT NOT NULL DEFAULT 'CLASS_TEST',
          exam_date TEXT NOT NULL,
          unit_topic_ids_json TEXT NOT NULL DEFAULT '[]',
          daily_mins INTEGER NOT NULL DEFAULT 120,
          status TEXT NOT NULL DEFAULT 'ACTIVE',
          created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_milestones_ws_sem ON exam_milestones (workspace_id, semester);

        CREATE TABLE IF NOT EXISTS nursing_internals (
          id TEXT PRIMARY KEY,
          workspace_id TEXT NOT NULL,
          semester INTEGER NOT NULL,
          course_code TEXT NOT NULL,
          subject_name TEXT NOT NULL,
          attendance_pct REAL NOT NULL DEFAULT 85,
          assignments_score REAL NOT NULL DEFAULT 0,
          seminars_score REAL NOT NULL DEFAULT 0,
          project_score REAL NOT NULL DEFAULT 0,
          mandatory_module_score REAL NOT NULL DEFAULT 0,
          sessional1_score REAL NOT NULL DEFAULT 0,
          sessional2_score REAL NOT NULL DEFAULT 0,
          external_score REAL,
          updated_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_nursing_int_ws_sem ON nursing_internals (workspace_id, semester);

        CREATE TABLE IF NOT EXISTS nursing_clinical_logs (
          id TEXT PRIMARY KEY,
          workspace_id TEXT NOT NULL,
          semester INTEGER NOT NULL,
          procedure_id TEXT NOT NULL,
          category TEXT NOT NULL,
          title TEXT NOT NULL,
          skill_lab_done INTEGER NOT NULL DEFAULT 0,
          clinical_done INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'PENDING',
          notes TEXT NOT NULL DEFAULT '',
          updated_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_nursing_clin_ws_sem ON nursing_clinical_logs (workspace_id, semester);
      `);
      db.runSync('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?);', [
        9,
        Date.now(),
      ]);
    });
    current = 9;
  }
  if (current < 10) {
    db.withTransactionSync(() => {
      addColumnIfMissing(db, 'study_blocks', 'target_subtopics_json', 'TEXT');
      db.runSync('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?);', [
        10,
        Date.now(),
      ]);
    });
    current = 10;
  }
  if (current < 11) {
    db.withTransactionSync(() => {
      addColumnIfMissing(db, 'study_blocks', 'points_json', 'TEXT');
      db.runSync(
        'UPDATE study_blocks SET points_json = target_subtopics_json WHERE points_json IS NULL AND target_subtopics_json IS NOT NULL;',
      );
      db.runSync('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?);', [
        11,
        Date.now(),
      ]);
    });
    current = 11;
  }
  if (current < 12) {
    db.withTransactionSync(() => {
      db.execSync(`
        CREATE TABLE IF NOT EXISTS study_plans (
          id TEXT PRIMARY KEY,
          workspace_id TEXT NOT NULL,
          name TEXT NOT NULL,
          target_date TEXT NOT NULL,
          study_weekdays TEXT NOT NULL DEFAULT '[1,2,3,4,5,6,0]',
          created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_study_plans_ws ON study_plans (workspace_id);
      `);
      addColumnIfMissing(db, 'study_blocks', 'plan_id', 'TEXT');
      db.runSync('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?);', [
        12,
        Date.now(),
      ]);
    });
    current = 12;
  }
  if (current < 13) {
    db.withTransactionSync(() => {
      addColumnIfMissing(db, 'study_plans', 'start_date', 'TEXT');
      addColumnIfMissing(db, 'study_blocks', 'sort_order', 'INTEGER');
      db.runSync('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?);', [
        13,
        Date.now(),
      ]);
    });
    current = 13;
  }
  if (current < 14) {
    db.withTransactionSync(() => {
      db.execSync(`
        CREATE TABLE IF NOT EXISTS daily_notes (
          id TEXT PRIMARY KEY,
          workspace_id TEXT NOT NULL,
          day_index INTEGER NOT NULL,
          date_iso TEXT NOT NULL,
          body TEXT NOT NULL,
          applied_summary TEXT,
          updated_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_daily_notes_ws_day ON daily_notes (workspace_id, day_index);
      `);
      db.runSync('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?);', [
        14,
        Date.now(),
      ]);
    });
    current = 14;
  }
  if (current < 15) {
    db.withTransactionSync(() => {
      db.execSync(`
        CREATE TABLE IF NOT EXISTS learning_subtopics (
          id TEXT PRIMARY KEY,
          workspace_id TEXT NOT NULL,
          syllabus_point_id TEXT NOT NULL,
          title TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          difficulty TEXT NOT NULL DEFAULT 'MEDIUM',
          priority TEXT NOT NULL DEFAULT 'MEDIUM',
          est_mins INTEGER NOT NULL DEFAULT 30,
          order_index INTEGER NOT NULL DEFAULT 0,
          source_type TEXT NOT NULL DEFAULT 'MANUAL',
          original_title TEXT,
          learning_status TEXT NOT NULL DEFAULT 'NOT_STARTED',
          completion_pct INTEGER NOT NULL DEFAULT 0,
          mastery_pct REAL,
          practice_target INTEGER NOT NULL DEFAULT 0,
          last_studied_at INTEGER,
          notes TEXT NOT NULL DEFAULT '',
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_learn_sub_ws_topic ON learning_subtopics (workspace_id, syllabus_point_id, order_index);

        CREATE TABLE IF NOT EXISTS learning_concepts (
          id TEXT PRIMARY KEY,
          workspace_id TEXT NOT NULL,
          subtopic_id TEXT NOT NULL,
          title TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          est_mins INTEGER NOT NULL DEFAULT 15,
          order_index INTEGER NOT NULL DEFAULT 0,
          source_type TEXT NOT NULL DEFAULT 'MANUAL',
          original_title TEXT,
          is_done INTEGER NOT NULL DEFAULT 0,
          practice_target INTEGER NOT NULL DEFAULT 0,
          accuracy_pct REAL,
          notes TEXT NOT NULL DEFAULT '',
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_learn_concept_sub ON learning_concepts (subtopic_id, order_index);

        CREATE TABLE IF NOT EXISTS practice_records (
          id TEXT PRIMARY KEY,
          workspace_id TEXT NOT NULL,
          syllabus_point_id TEXT,
          subtopic_id TEXT,
          concept_id TEXT,
          source_kind TEXT NOT NULL DEFAULT 'MANUAL',
          deck_id TEXT,
          questions_attempted INTEGER NOT NULL,
          correct_answers INTEGER NOT NULL,
          incorrect_answers INTEGER NOT NULL,
          time_spent_sec INTEGER NOT NULL DEFAULT 0,
          attempted_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_practice_ws_topic ON practice_records (workspace_id, syllabus_point_id, attempted_at);
        CREATE INDEX IF NOT EXISTS idx_practice_sub ON practice_records (subtopic_id, attempted_at);
      `);
      addColumnIfMissing(db, 'study_blocks', 'subtopic_id', 'TEXT');
      addColumnIfMissing(db, 'study_blocks', 'concept_id', 'TEXT');
      addColumnIfMissing(db, 'study_blocks', 'task_type', 'TEXT');
      addColumnIfMissing(db, 'study_blocks', 'actual_mins', 'INTEGER');
      addColumnIfMissing(db, 'study_blocks', 'is_locked', 'INTEGER NOT NULL DEFAULT 0');
      addColumnIfMissing(db, 'study_blocks', 'is_manual_edit', 'INTEGER NOT NULL DEFAULT 0');
      addColumnIfMissing(db, 'drill_sessions', 'syllabus_point_id', 'TEXT');
      addColumnIfMissing(db, 'drill_sessions', 'subtopic_id', 'TEXT');
      db.runSync('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?);', [
        15,
        Date.now(),
      ]);
    });
    current = 15;
  }

  if (current < 16) {
    db.withTransactionSync(() => {
      db.execSync(`
        CREATE TABLE IF NOT EXISTS weekly_day_cards (
          id TEXT PRIMARY KEY,
          workspace_id TEXT NOT NULL,
          date_iso TEXT NOT NULL,
          position INTEGER NOT NULL,
          subject TEXT NOT NULL,
          title TEXT NOT NULL,
          mins INTEGER NOT NULL DEFAULT 45,
          note TEXT,
          topic_id TEXT,
          state TEXT NOT NULL DEFAULT 'PENDING',
          pinned INTEGER NOT NULL DEFAULT 0,
          log_block_id TEXT,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_weekly_day_cards_ws_date
          ON weekly_day_cards (workspace_id, date_iso, position);

        CREATE TABLE IF NOT EXISTS class_log_state (
          workspace_id TEXT NOT NULL,
          log_kind TEXT NOT NULL,
          payload_json TEXT NOT NULL,
          updated_at INTEGER NOT NULL,
          PRIMARY KEY (workspace_id, log_kind)
        );
      `);
      db.runSync('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?);', [
        16,
        Date.now(),
      ]);
    });
    current = 16;
  }
}
