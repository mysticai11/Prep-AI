import { getDatabase } from './database';
import {
  loadLearningConcepts,
  loadLearningSubtopics,
  loadPracticeRecords,
} from './learningRepository';
import {
  loadAllClassLogStateRows,
  loadAllWeeklyDayCardRows,
} from './weeklyPlannerRepository';
import type {
  ClassLogStateRow,
  WeeklyDayCardRow,
} from '../core/weekly/types';
import type {
  DbLearningConceptRow,
  DbLearningSubtopicRow,
  DbPracticeRecordRow,
  LearningTaskType,
} from '../core/syllabusIntelligence/types';
import {
  runEraseAllUserDataQueries,
  runResetWorkspaceProgressQueries,
} from './resetQueries';
import {
  executeAtomicRestore,
  filterUserPrefs,
  type BlackbookProgressRow,
  type NormalizedBackupData,
} from '../core/backup/sqliteBackup';
import type { SwissThemeMode } from '../theme/tokens';

export interface DbWorkspaceRow {
  id: string;
  name: string;
  is_dated: number;
  start_date: string | null;
  exam_date: string | null;
  pace_weeks: number;
  emergency_mode: number;
  taper_days: number;
  total_questions: number;
  max_marks: number;
  pos_mark: number;
  neg_mark: number;
  target_cutoff: number;
  typing_benchmark_wpm: number;
  subjects_json: string;
  ncc_bonus?: number;
  sectional_locks_json?: string | null;
  section_weights_json?: string | null;
  urdu_paper2_enabled?: number;
  is_custom?: number;
  is_customized?: number;
  source_filename?: string | null;
  imported_at?: number | null;
  verified_at?: number | null;
  verified_source?: string | null;
  revision_days_json?: string | null;
  profile_json?: string | null;
}

export interface DbDrillSessionRow {
  id: string;
  date_iso: string;
  deck_id: string;
  taken_at: number;
  correct_count: number;
  total_count: number;
  elapsed_sec: number;
  avg_sec: number;
  input_mode: 'MCQ' | 'KEYPAD';
  syllabus_point_id?: string | null;
  subtopic_id?: string | null;
}

export interface DbExamMilestoneRow {
  id: string;
  workspace_id: string;
  semester: number;
  title: string;
  kind: 'CLASS_TEST' | 'SESSIONAL_1' | 'SESSIONAL_2' | 'PRE_SEM' | 'END_SEM';
  exam_date: string;
  unit_topic_ids_json: string;
  daily_mins: number;
  status: 'ACTIVE' | 'DONE';
  created_at: number;
}

export interface DbNursingInternalRow {
  id: string;
  workspace_id: string;
  semester: number;
  course_code: string;
  subject_name: string;
  attendance_pct: number;
  assignments_score: number;
  seminars_score: number;
  project_score: number;
  mandatory_module_score: number;
  sessional1_score: number;
  sessional2_score: number;
  external_score: number | null;
  updated_at: number;
}

export interface DbNursingClinicalLogRow {
  id: string;
  workspace_id: string;
  semester: number;
  procedure_id: string;
  category: string;
  title: string;
  skill_lab_done: number;
  clinical_done: number;
  status: 'PENDING' | 'ASSISTED' | 'INDEPENDENT';
  notes: string;
  updated_at: number;
}

export interface DbCanonicalTopicRow {
  id: string;
  title: string;
  subject: string;
  yield_marks: number;
  est_hours: number;
  mastery_status: 'TODO' | 'OKAY' | 'SOLID';
  skipped: number;
  pdf_uri: string | null;
  pdf_page: number | null;
  diagnostic_band?: 'STRENGTH' | 'SPEED_GAP' | 'SHAKY' | 'WEAKNESS' | null;
  subtopics_json?: string;
  subtopics_done_json?: string;
  pyq_frequency_label?: string | null;
  trap_2026_note?: string | null;
  course_guidance?: string | null;
  is_custom?: number;
  is_customized?: number;
  is_high_yield?: number;
  priority_order?: number;
}

export interface DbSubjectConfigRow {
  workspace_id: string;
  subject_id: string;
  tracking_mode: 'topic_based' | 'class_based';
  course_name: string;
  total_classes: number;
  classes_per_day: number;
}

export interface DbCourseClassRow {
  id: string;
  workspace_id: string;
  subject_id: string;
  class_number: number;
  title: string;
  notes: string;
  status: 'PENDING' | 'DONE';
  revised: number;
  linked_topic_ids_json: string;
  pdf_uri: string | null;
  pdf_page: number | null;
  completed_at: number | null;
}

export interface DbWorkspaceTopicRow {
  workspace_id: string;
  topic_id: string;
  is_delta: number;
  exam_weight: number;
}

export interface DbStudyBlockRow {
  id: string;
  workspace_id: string;
  day_index: number;
  topic_id: string | null;
  title: string;
  subject: string;
  mins: number;
  status: 'PENDING' | 'DONE';
  completed_at: number | null;
  pushed_from_day: number | null;
  class_number?: number | null;
  is_custom?: number;
  block_kind?: 'STUDY' | 'REVISION' | 'CUSTOM';
  revision_step?: number | null;
  track_kind?: 'PRIMARY' | 'SIDE';
  target_subtopics_json?: string | null;
  points_json?: string | null;
  plan_id?: string | null;
  sort_order?: number | null;
  subtopic_id?: string | null;
  concept_id?: string | null;
  task_type?: LearningTaskType | null;
  actual_mins?: number | null;
  is_locked?: number;
  is_manual_edit?: number;
}

export interface DbStudyPlanRow {
  id: string;
  workspace_id: string;
  name: string;
  start_date?: string | null;
  target_date: string;
  study_weekdays: string; // JSON array of 0..6 (0=Sun..6=Sat)
  created_at: number;
}

export interface DbDailyNoteRow {
  id: string;
  workspace_id: string;
  day_index: number;
  date_iso: string;
  body: string;
  applied_summary: string | null;
  updated_at: number;
}

export interface DbVocabDailyRow {
  date_iso: string;
  words_count: number;
  idioms_count: number;
}

export interface DbCheatSheetRow {
  subject_id: string;
  markdown_content: string;
  updated_at: number;
}

export interface DbFsrsCardRow {
  id: string;
  subject: string;
  bucket: string;
  prompt: string;
  answer: string;
  photo_uri: string | null;
  stability: number;
  difficulty: number;
  due_at: number;
  reps: number;
  lapses: number;
  state: number;
  canonical_topic_id?: string | null;
  is_hypercorrection?: number;
  trap_tag?: string | null;
}

export interface DbMockAttemptRow {
  id: string;
  workspace_id: string;
  taken_at: number;
  score: number;
  max_marks: number;
  pass1_sec: number;
  pass2_sec: number;
  sure_correct: number;
  sure_total: number;
  fifty_correct: number;
  fifty_total: number;
  guess_correct: number;
  guess_total: number;
  autopsy_json: string;
  sectional_json: string;
  shift_difficulty?: 'EASY' | 'MODERATE' | 'HARD';
  platform_percentile?: number | null;
  unseen_easy_tail_count?: number;
  ckt_score?: number | null;
}

export interface DbTypingSessionRow {
  id: string;
  taken_at: number;
  mode: '1M' | '10M';
  strict_no_backspace: number;
  net_wpm: number;
  accuracy: number;
  weak_keys_json: string;
  eval_profile?: 'JKSSB_JA' | 'SSC_DEST' | 'CHSL_LDC';
  full_mistakes?: number;
  half_mistakes?: number;
  error_pct?: number;
  key_depressions?: number;
  source_site?: string | null;
  screenshot_uri?: string | null;
  note?: string | null;
}

export interface DbTelemetrySessionRow {
  id: string;
  started_at: number;
  ended_at: number;
  block_id: string | null;
  completion_hour: number;
  completed: number;
}

export interface DbPyqPackRow {
  id: string;
  name: string;
  workspace_id: string;
  source_note: string | null;
  imported_at: number;
}

export interface DbPyqPassageRow {
  id: string;
  pack_id: string;
  subject: string;
  format: 'RC_PASSAGE' | 'CLOZE' | 'PUZZLE_SET' | 'DI_TABLE';
  title: string;
  body_markdown: string;
}

export interface DbAtlasChapterRow {
  id: string;
  workspace_ids_json: string;
  subject: string;
  canonical_topic_id: string | null;
  title: string;
  tag_label: string;
  markdown_body: string;
  high_yield_rank: number;
}

export interface DbBlackbookItemRow {
  id: string;
  category: 'SYN_ANT' | 'IDIOM' | 'OWS' | 'PREPOSITION' | 'HOMONYM' | 'SPELLING';
  term: string;
  meaning: string;
  synonyms_antonyms: string | null;
  exam_example: string;
  repeat_tier: 'TOP_200' | 'EDITORIAL_2026' | 'HIGH_TRAP';
  pass_level: 1 | 2 | 3;
  reviewed_count: number;
  last_reviewed_at: number | null;
}

export interface DbPyqQuestionRow {
  id: string;
  pack_id: string;
  workspace_ids_json: string;
  subject: string;
  canonical_topic_id: string;
  pyq_exam: string;
  pyq_year: number;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  stem: string;
  options_json: string;
  correct_index: number;
  explanation: string;
  shortcut_tip: string;
  question_format?: 'SINGLE' | 'MULTI_STATEMENT' | 'ASSERTION_REASON' | 'MATCH_LIST' | 'PASSAGE_GROUP';
  passage_id?: string | null;
  trap_clue?: string | null;
}

export interface DbPyqAttemptItemRow {
  id: string;
  attempt_id: string;
  question_id: string;
  canonical_topic_id: string;
  selected_index: number | null;
  is_correct: number;
  time_spent_sec: number;
  confidence: 'SURE' | 'FIFTY_FIFTY' | 'GUESS';
  pass_num: number;
  autopsy_bucket: string | null;
}

export interface FullSqliteSnapshot {
  workspaces: DbWorkspaceRow[];
  canonicalTopics: DbCanonicalTopicRow[];
  workspaceTopics: DbWorkspaceTopicRow[];
  studyBlocks: DbStudyBlockRow[];
  vocabDaily: DbVocabDailyRow[];
  cheatSheets: DbCheatSheetRow[];
  fsrsCards: DbFsrsCardRow[];
  mockAttempts: DbMockAttemptRow[];
  typingSessions: DbTypingSessionRow[];
  telemetrySessions: DbTelemetrySessionRow[];
  pyqPacks?: DbPyqPackRow[];
  pyqPassages?: DbPyqPassageRow[];
  pyqQuestions?: DbPyqQuestionRow[];
  pyqAttemptItems?: DbPyqAttemptItemRow[];
  atlasChapters?: DbAtlasChapterRow[];
  blackbookItems?: DbBlackbookItemRow[];
  subjectConfigs?: DbSubjectConfigRow[];
  courseClasses?: DbCourseClassRow[];
  drillSessions?: DbDrillSessionRow[];
  examMilestones?: DbExamMilestoneRow[];
  nursingInternals?: DbNursingInternalRow[];
  nursingClinicalLogs?: DbNursingClinicalLogRow[];
  studyPlans?: DbStudyPlanRow[];
  dailyNotes?: DbDailyNoteRow[];
  learningSubtopics?: DbLearningSubtopicRow[];
  learningConcepts?: DbLearningConceptRow[];
  practiceRecords?: DbPracticeRecordRow[];
  weeklyDayCards?: WeeklyDayCardRow[];
  classLogStates?: ClassLogStateRow[];
}

export function isDatabaseSeeded(): boolean {
  const db = getDatabase();
  const row = db.getFirstSync<{ cnt: number }>('SELECT COUNT(*) as cnt FROM workspaces;');
  return (row?.cnt ?? 0) > 0;
}

export function seedInitialDatabase(snapshot: FullSqliteSnapshot): void {
  const db = getDatabase();
  db.withTransactionSync(() => {
    for (const w of snapshot.workspaces) {
      db.runSync(
        `INSERT OR REPLACE INTO workspaces
         (id, name, is_dated, start_date, exam_date, pace_weeks, emergency_mode, taper_days,
          total_questions, max_marks, pos_mark, neg_mark, target_cutoff, typing_benchmark_wpm, subjects_json,
          ncc_bonus, sectional_locks_json, section_weights_json, urdu_paper2_enabled)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          w.id,
          w.name,
          w.is_dated,
          w.start_date,
          w.exam_date,
          w.pace_weeks,
          w.emergency_mode,
          w.taper_days,
          w.total_questions,
          w.max_marks,
          w.pos_mark,
          w.neg_mark,
          w.target_cutoff,
          w.typing_benchmark_wpm,
          w.subjects_json,
          w.ncc_bonus ?? 0,
          w.sectional_locks_json ?? null,
          w.section_weights_json ?? null,
          w.urdu_paper2_enabled ?? 0,
        ],
      );
    }
    for (const t of snapshot.canonicalTopics) {
      db.runSync(
        `INSERT OR REPLACE INTO canonical_topics
         (id, title, subject, yield_marks, est_hours, mastery_status, skipped, pdf_uri, pdf_page)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          t.id,
          t.title,
          t.subject,
          t.yield_marks,
          t.est_hours,
          t.mastery_status,
          t.skipped,
          t.pdf_uri,
          t.pdf_page,
        ],
      );
    }
    for (const wt of snapshot.workspaceTopics) {
      db.runSync(
        `INSERT OR REPLACE INTO workspace_topics (workspace_id, topic_id, is_delta, exam_weight)
         VALUES (?, ?, ?, ?);`,
        [wt.workspace_id, wt.topic_id, wt.is_delta, wt.exam_weight],
      );
    }
    for (const b of snapshot.studyBlocks) {
      db.runSync(
        `INSERT OR REPLACE INTO study_blocks
         (id, workspace_id, day_index, topic_id, title, subject, mins, status, completed_at, pushed_from_day)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          b.id,
          b.workspace_id,
          b.day_index,
          b.topic_id,
          b.title,
          b.subject,
          b.mins,
          b.status,
          b.completed_at,
          b.pushed_from_day,
        ],
      );
    }
    for (const c of snapshot.cheatSheets) {
      db.runSync(
        `INSERT OR REPLACE INTO cheat_sheets (subject_id, markdown_content, updated_at)
         VALUES (?, ?, ?);`,
        [c.subject_id, c.markdown_content, c.updated_at],
      );
    }
    for (const p of snapshot.pyqPacks ?? []) {
      db.runSync(
        `INSERT OR REPLACE INTO pyq_packs (id, name, workspace_id, source_note, imported_at)
         VALUES (?, ?, ?, ?, ?);`,
        [p.id, p.name, p.workspace_id, p.source_note, p.imported_at],
      );
    }
    for (const q of snapshot.pyqQuestions ?? []) {
      db.runSync(
        `INSERT OR REPLACE INTO pyq_questions
         (id, pack_id, workspace_ids_json, subject, canonical_topic_id, pyq_exam, pyq_year, difficulty, stem, options_json, correct_index, explanation, shortcut_tip)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          q.id,
          q.pack_id,
          q.workspace_ids_json,
          q.subject,
          q.canonical_topic_id,
          q.pyq_exam,
          q.pyq_year,
          q.difficulty,
          q.stem,
          q.options_json,
          q.correct_index,
          q.explanation,
          q.shortcut_tip,
        ],
      );
    }
  });
}

/**
 * Idempotent v1 -> v2 catalog sync: upgrades workspace rules, adds new workspaces (e.g. rrb_ntpc),
 * adds new canonical topics & starter PYQ packs WITHOUT touching user mastery, PDFs, or logged history.
 */
export function syncReferenceCatalog(
  seed: FullSqliteSnapshot,
  packs: DbPyqPackRow[],
  questions: DbPyqQuestionRow[],
): void {
  const db = getDatabase();
  db.withTransactionSync(() => {
    for (const w of seed.workspaces) {
      const existing = db.getFirstSync<{ id: string }>('SELECT id FROM workspaces WHERE id = ?;', [w.id]);
      if (!existing) {
        db.runSync(
          `INSERT INTO workspaces
           (id, name, is_dated, start_date, exam_date, pace_weeks, emergency_mode, taper_days,
            total_questions, max_marks, pos_mark, neg_mark, target_cutoff, typing_benchmark_wpm, subjects_json,
            ncc_bonus, sectional_locks_json, section_weights_json, urdu_paper2_enabled)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            w.id,
            w.name,
            w.is_dated,
            w.start_date,
            w.exam_date,
            w.pace_weeks,
            w.emergency_mode,
            w.taper_days,
            w.total_questions,
            w.max_marks,
            w.pos_mark,
            w.neg_mark,
            w.target_cutoff,
            w.typing_benchmark_wpm,
            w.subjects_json,
            w.ncc_bonus ?? 0,
            w.sectional_locks_json ?? null,
            w.section_weights_json ?? null,
            w.urdu_paper2_enabled ?? 0,
          ],
        );
      } else {
        db.runSync(
          `UPDATE workspaces
           SET name = ?, total_questions = ?, max_marks = ?, pos_mark = ?, neg_mark = ?,
               target_cutoff = ?, typing_benchmark_wpm = ?, subjects_json = ?,
               sectional_locks_json = ?, section_weights_json = ?
           WHERE id = ? AND COALESCE(is_customized, 0) = 0 AND COALESCE(is_custom, 0) = 0;`,
          [
            w.name,
            w.total_questions,
            w.max_marks,
            w.pos_mark,
            w.neg_mark,
            w.target_cutoff,
            w.typing_benchmark_wpm,
            w.subjects_json,
            w.sectional_locks_json ?? null,
            w.section_weights_json ?? null,
            w.id,
          ],
        );
      }
    }

    for (const t of seed.canonicalTopics) {
      db.runSync(
        `INSERT OR IGNORE INTO canonical_topics
         (id, title, subject, yield_marks, est_hours, mastery_status, skipped, pdf_uri, pdf_page, diagnostic_band)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL);`,
        [t.id, t.title, t.subject, t.yield_marks, t.est_hours, t.mastery_status, t.skipped, t.pdf_uri, t.pdf_page],
      );
    }

    for (const wt of seed.workspaceTopics) {
      db.runSync(
        `INSERT OR IGNORE INTO workspace_topics (workspace_id, topic_id, is_delta, exam_weight)
         VALUES (?, ?, ?, ?);`,
        [wt.workspace_id, wt.topic_id, wt.is_delta, wt.exam_weight],
      );
    }

    for (const b of seed.studyBlocks) {
      const hasWsBlocks = db.getFirstSync<{ cnt: number }>(
        'SELECT COUNT(*) as cnt FROM study_blocks WHERE workspace_id = ?;',
        [b.workspace_id],
      );
      if ((hasWsBlocks?.cnt ?? 0) === 0) {
        db.runSync(
          `INSERT OR IGNORE INTO study_blocks
           (id, workspace_id, day_index, topic_id, title, subject, mins, status, completed_at, pushed_from_day)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [b.id, b.workspace_id, b.day_index, b.topic_id, b.title, b.subject, b.mins, b.status, b.completed_at, b.pushed_from_day],
        );
      }
    }

    for (const p of packs) {
      db.runSync(
        `INSERT OR IGNORE INTO pyq_packs (id, name, workspace_id, source_note, imported_at)
         VALUES (?, ?, ?, ?, ?);`,
        [p.id, p.name, p.workspace_id, p.source_note, p.imported_at],
      );
    }
    for (const q of questions) {
      db.runSync(
        `INSERT OR IGNORE INTO pyq_questions
         (id, pack_id, workspace_ids_json, subject, canonical_topic_id, pyq_exam, pyq_year, difficulty, stem, options_json, correct_index, explanation, shortcut_tip)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          q.id,
          q.pack_id,
          q.workspace_ids_json,
          q.subject,
          q.canonical_topic_id,
          q.pyq_exam,
          q.pyq_year,
          q.difficulty,
          q.stem,
          q.options_json,
          q.correct_index,
          q.explanation,
          q.shortcut_tip,
        ],
      );
    }
  });
}

export function loadFullSnapshot(): FullSqliteSnapshot {
  const db = getDatabase();
  return {
    workspaces: db.getAllSync<DbWorkspaceRow>('SELECT * FROM workspaces;'),
    canonicalTopics: db.getAllSync<DbCanonicalTopicRow>('SELECT * FROM canonical_topics;'),
    workspaceTopics: db.getAllSync<DbWorkspaceTopicRow>('SELECT * FROM workspace_topics;'),
    studyBlocks: db.getAllSync<DbStudyBlockRow>('SELECT * FROM study_blocks ORDER BY day_index ASC, id ASC;'),
    vocabDaily: db.getAllSync<DbVocabDailyRow>('SELECT * FROM vocab_daily;'),
    cheatSheets: db.getAllSync<DbCheatSheetRow>('SELECT * FROM cheat_sheets;'),
    fsrsCards: db.getAllSync<DbFsrsCardRow>('SELECT * FROM fsrs_cards ORDER BY due_at ASC;'),
    mockAttempts: db.getAllSync<DbMockAttemptRow>('SELECT * FROM mock_attempts ORDER BY taken_at ASC;'),
    typingSessions: db.getAllSync<DbTypingSessionRow>('SELECT * FROM typing_sessions ORDER BY taken_at ASC;'),
    telemetrySessions: db.getAllSync<DbTelemetrySessionRow>('SELECT * FROM telemetry_sessions ORDER BY started_at ASC;'),
    pyqPacks: db.getAllSync<DbPyqPackRow>('SELECT * FROM pyq_packs ORDER BY imported_at ASC;'),
    pyqPassages: db.getAllSync<DbPyqPassageRow>('SELECT * FROM pyq_passages;'),
    pyqQuestions: db.getAllSync<DbPyqQuestionRow>('SELECT * FROM pyq_questions;'),
    pyqAttemptItems: db.getAllSync<DbPyqAttemptItemRow>('SELECT * FROM pyq_attempt_items;'),
    atlasChapters: db.getAllSync<DbAtlasChapterRow>('SELECT * FROM atlas_chapters ORDER BY high_yield_rank ASC, title ASC;'),
    blackbookItems: db.getAllSync<DbBlackbookItemRow>('SELECT * FROM blackbook_items ORDER BY pass_level DESC, category ASC, term ASC;'),
    subjectConfigs: db.getAllSync<DbSubjectConfigRow>('SELECT * FROM subject_configs;'),
    courseClasses: db.getAllSync<DbCourseClassRow>('SELECT * FROM course_classes ORDER BY workspace_id ASC, subject_id ASC, class_number ASC;'),
    drillSessions: db.getAllSync<DbDrillSessionRow>('SELECT * FROM drill_sessions ORDER BY taken_at DESC;'),
    examMilestones: db.getAllSync<DbExamMilestoneRow>('SELECT * FROM exam_milestones ORDER BY exam_date ASC;'),
    nursingInternals: db.getAllSync<DbNursingInternalRow>('SELECT * FROM nursing_internals ORDER BY semester ASC, course_code ASC;'),
    nursingClinicalLogs: db.getAllSync<DbNursingClinicalLogRow>('SELECT * FROM nursing_clinical_logs ORDER BY semester ASC, category ASC, procedure_id ASC;'),
    studyPlans: db.getAllSync<DbStudyPlanRow>('SELECT * FROM study_plans ORDER BY created_at DESC;'),
    dailyNotes: db.getAllSync<DbDailyNoteRow>('SELECT * FROM daily_notes ORDER BY day_index DESC, updated_at DESC;'),
    learningSubtopics: loadLearningSubtopics(db),
    learningConcepts: loadLearningConcepts(db),
    practiceRecords: loadPracticeRecords(db),
    weeklyDayCards: loadAllWeeklyDayCardRows(db),
    classLogStates: loadAllClassLogStateRows(db),
  };
}

export function getPref(key: string, fallback: string): string {
  const db = getDatabase();
  const row = db.getFirstSync<{ value: string }>('SELECT value FROM app_prefs WHERE key = ?;', [key]);
  return row?.value ?? fallback;
}

export function setPref(key: string, value: string): void {
  const db = getDatabase();
  db.runSync('INSERT OR REPLACE INTO app_prefs (key, value) VALUES (?, ?);', [key, value]);
}

export function getThemePref(): SwissThemeMode {
  const v = getPref('theme', 'SYSTEM');
  if (v === 'SYSTEM' || v === 'MIDNIGHT' || v === 'AMOLED' || v === 'SAKURA') return v;
  return 'LIGHT';
}

export function upsertStudyBlocksForWorkspace(workspaceId: string, blocks: DbStudyBlockRow[]): void {
  const db = getDatabase();
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM study_blocks WHERE workspace_id = ?;', [workspaceId]);
    for (const b of blocks) {
      db.runSync(
        `INSERT INTO study_blocks
         (id, workspace_id, day_index, topic_id, title, subject, mins, status, completed_at, pushed_from_day, class_number, is_custom, block_kind, revision_step, track_kind, target_subtopics_json, points_json, plan_id, sort_order, subtopic_id, concept_id, task_type, actual_mins, is_locked, is_manual_edit)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          b.id,
          b.workspace_id,
          b.day_index,
          b.topic_id,
          b.title,
          b.subject,
          b.mins,
          b.status,
          b.completed_at,
          b.pushed_from_day,
          b.class_number ?? null,
          b.is_custom ?? 0,
          b.block_kind ?? 'STUDY',
          b.revision_step ?? null,
          b.track_kind ?? 'PRIMARY',
          b.target_subtopics_json ?? b.points_json ?? null,
          b.points_json ?? b.target_subtopics_json ?? null,
          b.plan_id ?? null,
          b.sort_order ?? null,
          b.subtopic_id ?? null,
          b.concept_id ?? null,
          b.task_type ?? null,
          b.actual_mins ?? null,
          b.is_locked ?? 0,
          b.is_manual_edit ?? 0,
        ],
      );
    }
  });
}

export function updateStudyBlockRow(b: DbStudyBlockRow): void {
  const db = getDatabase();
  db.runSync(
    `UPDATE study_blocks
     SET day_index = ?, title = ?, subject = ?, mins = ?, status = ?, completed_at = ?, pushed_from_day = ?, class_number = ?, is_custom = ?, block_kind = ?, revision_step = ?, track_kind = ?, target_subtopics_json = ?, points_json = ?, plan_id = ?, sort_order = ?, subtopic_id = ?, concept_id = ?, task_type = ?, actual_mins = ?, is_locked = ?, is_manual_edit = ?
     WHERE id = ?;`,
    [
      b.day_index,
      b.title,
      b.subject,
      b.mins,
      b.status,
      b.completed_at,
      b.pushed_from_day,
      b.class_number ?? null,
      b.is_custom ?? 0,
      b.block_kind ?? 'STUDY',
      b.revision_step ?? null,
      b.track_kind ?? 'PRIMARY',
      b.target_subtopics_json ?? b.points_json ?? null,
      b.points_json ?? b.target_subtopics_json ?? null,
      b.plan_id ?? null,
      b.sort_order ?? null,
      b.subtopic_id ?? null,
      b.concept_id ?? null,
      b.task_type ?? null,
      b.actual_mins ?? null,
      b.is_locked ?? 0,
      b.is_manual_edit ?? 0,
      b.id,
    ],
  );
}

export function insertStudyBlockRow(b: DbStudyBlockRow): void {
  const db = getDatabase();
  db.runSync(
    `INSERT OR REPLACE INTO study_blocks
     (id, workspace_id, day_index, topic_id, title, subject, mins, status, completed_at, pushed_from_day, class_number, is_custom, block_kind, revision_step, track_kind, target_subtopics_json, points_json, plan_id, sort_order, subtopic_id, concept_id, task_type, actual_mins, is_locked, is_manual_edit)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      b.id,
      b.workspace_id,
      b.day_index,
      b.topic_id,
      b.title,
      b.subject,
      b.mins,
      b.status,
      b.completed_at,
      b.pushed_from_day,
      b.class_number ?? null,
      b.is_custom ?? 0,
      b.block_kind ?? 'STUDY',
      b.revision_step ?? null,
      b.track_kind ?? 'PRIMARY',
      b.target_subtopics_json ?? b.points_json ?? null,
      b.points_json ?? b.target_subtopics_json ?? null,
      b.plan_id ?? null,
      b.sort_order ?? null,
      b.subtopic_id ?? null,
      b.concept_id ?? null,
      b.task_type ?? null,
      b.actual_mins ?? null,
      b.is_locked ?? 0,
      b.is_manual_edit ?? 0,
    ],
  );
}

export function insertStudyPlanRow(p: DbStudyPlanRow): void {
  const db = getDatabase();
  db.runSync(
    `INSERT OR REPLACE INTO study_plans (id, workspace_id, name, start_date, target_date, study_weekdays, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?);`,
    [p.id, p.workspace_id, p.name, p.start_date ?? null, p.target_date, p.study_weekdays, p.created_at],
  );
}

export function updateStudyPlanRow(p: DbStudyPlanRow): void {
  const db = getDatabase();
  db.runSync(
    `UPDATE study_plans SET name = ?, start_date = ?, target_date = ?, study_weekdays = ? WHERE id = ?;`,
    [p.name, p.start_date ?? null, p.target_date, p.study_weekdays, p.id],
  );
}

export function deleteStudyPlanRow(planId: string): void {
  const db = getDatabase();
  db.runSync('DELETE FROM study_plans WHERE id = ?;', [planId]);
}

export function upsertDailyNoteRow(n: DbDailyNoteRow): void {
  const db = getDatabase();
  db.runSync(
    `INSERT OR REPLACE INTO daily_notes (id, workspace_id, day_index, date_iso, body, applied_summary, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?);`,
    [n.id, n.workspace_id, n.day_index, n.date_iso, n.body, n.applied_summary, n.updated_at],
  );
}

export function deleteDailyNoteRow(noteId: string): void {
  const db = getDatabase();
  db.runSync('DELETE FROM daily_notes WHERE id = ?;', [noteId]);
}

export function deleteStudyBlockRow(blockId: string): void {
  const db = getDatabase();
  db.runSync('DELETE FROM study_blocks WHERE id = ?;', [blockId]);
}

export function updateWorkspaceRow(w: DbWorkspaceRow): void {
  const db = getDatabase();
  db.runSync(
    `UPDATE workspaces SET start_date = ?, exam_date = ?, pace_weeks = ?, emergency_mode = ? WHERE id = ?;`,
    [w.start_date, w.exam_date, w.pace_weeks, w.emergency_mode, w.id],
  );
}

export function updateCanonicalTopicRow(t: DbCanonicalTopicRow): void {
  const db = getDatabase();
  db.runSync(
    `UPDATE canonical_topics SET mastery_status = ?, skipped = ?, pdf_uri = ?, pdf_page = ? WHERE id = ?;`,
    [t.mastery_status, t.skipped, t.pdf_uri, t.pdf_page, t.id],
  );
}

export function upsertVocabRow(v: DbVocabDailyRow): void {
  const db = getDatabase();
  db.runSync(
    'INSERT OR REPLACE INTO vocab_daily (date_iso, words_count, idioms_count) VALUES (?, ?, ?);',
    [v.date_iso, v.words_count, v.idioms_count],
  );
}

export function upsertCheatSheetRow(c: DbCheatSheetRow): void {
  const db = getDatabase();
  db.runSync(
    'INSERT OR REPLACE INTO cheat_sheets (subject_id, markdown_content, updated_at) VALUES (?, ?, ?);',
    [c.subject_id, c.markdown_content, c.updated_at],
  );
}

export function upsertFsrsCardRow(card: DbFsrsCardRow): void {
  const db = getDatabase();
  db.runSync(
    `INSERT OR REPLACE INTO fsrs_cards
     (id, subject, bucket, prompt, answer, photo_uri, stability, difficulty, due_at, reps, lapses, state,
      canonical_topic_id, is_hypercorrection, trap_tag)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      card.id,
      card.subject,
      card.bucket,
      card.prompt,
      card.answer,
      card.photo_uri,
      card.stability,
      card.difficulty,
      card.due_at,
      card.reps,
      card.lapses,
      card.state,
      card.canonical_topic_id ?? null,
      card.is_hypercorrection ?? 0,
      card.trap_tag ?? null,
    ],
  );
}

export function insertMockAttemptRow(m: DbMockAttemptRow): void {
  const db = getDatabase();
  db.runSync(
    `INSERT OR REPLACE INTO mock_attempts
     (id, workspace_id, taken_at, score, max_marks, pass1_sec, pass2_sec, sure_correct, sure_total,
      fifty_correct, fifty_total, guess_correct, guess_total, autopsy_json, sectional_json,
      shift_difficulty, platform_percentile, unseen_easy_tail_count, ckt_score)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      m.id,
      m.workspace_id,
      m.taken_at,
      m.score,
      m.max_marks,
      m.pass1_sec,
      m.pass2_sec,
      m.sure_correct,
      m.sure_total,
      m.fifty_correct,
      m.fifty_total,
      m.guess_correct,
      m.guess_total,
      m.autopsy_json,
      m.sectional_json,
      m.shift_difficulty ?? 'MODERATE',
      m.platform_percentile ?? null,
      m.unseen_easy_tail_count ?? 0,
      m.ckt_score ?? null,
    ],
  );
}

export function insertTypingSessionRow(ts: DbTypingSessionRow): void {
  const db = getDatabase();
  db.runSync(
    `INSERT OR REPLACE INTO typing_sessions
     (id, taken_at, mode, strict_no_backspace, net_wpm, accuracy, weak_keys_json,
      eval_profile, full_mistakes, half_mistakes, error_pct, key_depressions,
      source_site, screenshot_uri, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      ts.id,
      ts.taken_at,
      ts.mode,
      ts.strict_no_backspace,
      ts.net_wpm,
      ts.accuracy,
      ts.weak_keys_json,
      ts.eval_profile ?? 'JKSSB_JA',
      ts.full_mistakes ?? 0,
      ts.half_mistakes ?? 0,
      ts.error_pct ?? 0,
      ts.key_depressions ?? 0,
      ts.source_site ?? null,
      ts.screenshot_uri ?? null,
      ts.note ?? null,
    ],
  );
}

export function deleteTypingSessionRow(id: string): void {
  const db = getDatabase();
  db.runSync('DELETE FROM typing_sessions WHERE id = ?;', [id]);
}

export function updateBlackbookItemRow(item: DbBlackbookItemRow): void {
  const db = getDatabase();
  db.runSync(
    `UPDATE blackbook_items SET pass_level = ?, reviewed_count = ?, last_reviewed_at = ? WHERE id = ?;`,
    [item.pass_level, item.reviewed_count, item.last_reviewed_at, item.id],
  );
}

export function updateCanonicalTopicSubtopicsDone(topicId: string, doneList: string[]): void {
  const db = getDatabase();
  db.runSync('UPDATE canonical_topics SET subtopics_done_json = ? WHERE id = ?;', [
    JSON.stringify(doneList),
    topicId,
  ]);
}

export function syncReferenceCatalogV4(params: {
  canonicalTopics: DbCanonicalTopicRow[];
  workspaceTopics: DbWorkspaceTopicRow[];
  pyqPacks: DbPyqPackRow[];
  pyqPassages: DbPyqPassageRow[];
  pyqQuestions: DbPyqQuestionRow[];
  atlasChapters: DbAtlasChapterRow[];
  blackbookItems: DbBlackbookItemRow[];
}): void {
  const db = getDatabase();
  db.withTransactionSync(() => {
    for (const t of params.canonicalTopics) {
      const exists = db.getFirstSync<{ id: string }>('SELECT id FROM canonical_topics WHERE id = ?;', [t.id]);
      if (!exists) {
        db.runSync(
          `INSERT INTO canonical_topics
           (id, title, subject, yield_marks, est_hours, mastery_status, skipped, pdf_uri, pdf_page,
            diagnostic_band, subtopics_json, subtopics_done_json, pyq_frequency_label, trap_2026_note, course_guidance)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, '[]', ?, ?, ?);`,
          [
            t.id,
            t.title,
            t.subject,
            t.yield_marks,
            t.est_hours,
            t.mastery_status,
            t.skipped,
            t.pdf_uri,
            t.pdf_page,
            t.subtopics_json ?? '[]',
            t.pyq_frequency_label ?? null,
            t.trap_2026_note ?? null,
            t.course_guidance ?? null,
          ],
        );
      } else {
        // Preserve user mastery_status, skipped, pdf_uri, pdf_page, diagnostic_band, subtopics_done_json, and user-customized topics
        db.runSync(
          `UPDATE canonical_topics
           SET title = ?, yield_marks = ?, est_hours = ?, subtopics_json = ?,
               pyq_frequency_label = ?, trap_2026_note = ?, course_guidance = ?
           WHERE id = ? AND COALESCE(is_customized, 0) = 0 AND COALESCE(is_custom, 0) = 0;`,
          [
            t.title,
            t.yield_marks,
            t.est_hours,
            t.subtopics_json ?? '[]',
            t.pyq_frequency_label ?? null,
            t.trap_2026_note ?? null,
            t.course_guidance ?? null,
            t.id,
          ],
        );
      }
    }

    for (const wt of params.workspaceTopics) {
      db.runSync(
        `INSERT OR IGNORE INTO workspace_topics (workspace_id, topic_id, is_delta, exam_weight)
         VALUES (?, ?, ?, ?);`,
        [wt.workspace_id, wt.topic_id, wt.is_delta, wt.exam_weight],
      );
    }

    for (const p of params.pyqPacks) {
      db.runSync(
        `INSERT OR REPLACE INTO pyq_packs (id, name, workspace_id, source_note, imported_at)
         VALUES (?, ?, ?, ?, ?);`,
        [p.id, p.name, p.workspace_id, p.source_note, p.imported_at],
      );
    }

    for (const psg of params.pyqPassages) {
      db.runSync(
        `INSERT OR REPLACE INTO pyq_passages (id, pack_id, subject, format, title, body_markdown)
         VALUES (?, ?, ?, ?, ?, ?);`,
        [psg.id, psg.pack_id, psg.subject, psg.format, psg.title, psg.body_markdown],
      );
    }

    for (const q of params.pyqQuestions) {
      db.runSync(
        `INSERT OR REPLACE INTO pyq_questions
         (id, pack_id, workspace_ids_json, subject, canonical_topic_id, pyq_exam, pyq_year, difficulty,
          stem, options_json, correct_index, explanation, shortcut_tip, question_format, passage_id, trap_clue)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          q.id,
          q.pack_id,
          q.workspace_ids_json,
          q.subject,
          q.canonical_topic_id,
          q.pyq_exam,
          q.pyq_year,
          q.difficulty,
          q.stem,
          q.options_json,
          q.correct_index,
          q.explanation,
          q.shortcut_tip,
          q.question_format ?? 'SINGLE',
          q.passage_id ?? null,
          q.trap_clue ?? null,
        ],
      );
    }

    for (const ch of params.atlasChapters) {
      db.runSync(
        `INSERT OR REPLACE INTO atlas_chapters
         (id, workspace_ids_json, subject, canonical_topic_id, title, tag_label, markdown_body, high_yield_rank)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          ch.id,
          ch.workspace_ids_json,
          ch.subject,
          ch.canonical_topic_id,
          ch.title,
          ch.tag_label,
          ch.markdown_body,
          ch.high_yield_rank,
        ],
      );
    }

    for (const bb of params.blackbookItems) {
      // Preserve user pass_level, reviewed_count, last_reviewed_at!
      db.runSync(
        `INSERT OR IGNORE INTO blackbook_items
         (id, category, term, meaning, synonyms_antonyms, exam_example, repeat_tier, pass_level, reviewed_count, last_reviewed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, NULL);`,
        [
          bb.id,
          bb.category,
          bb.term,
          bb.meaning,
          bb.synonyms_antonyms,
          bb.exam_example,
          bb.repeat_tier,
          bb.pass_level,
        ],
      );
    }
  });
}

export function insertTelemetryRow(tl: DbTelemetrySessionRow): void {
  const db = getDatabase();
  db.runSync(
    `INSERT OR REPLACE INTO telemetry_sessions
     (id, started_at, ended_at, block_id, completion_hour, completed)
     VALUES (?, ?, ?, ?, ?, ?);`,
    [tl.id, tl.started_at, tl.ended_at, tl.block_id, tl.completion_hour, tl.completed],
  );
}

export function upsertPyqPackAndQuestions(
  pack: DbPyqPackRow,
  questions: DbPyqQuestionRow[],
): void {
  const db = getDatabase();
  db.withTransactionSync(() => {
    db.runSync(
      `INSERT OR REPLACE INTO pyq_packs (id, name, workspace_id, source_note, imported_at)
       VALUES (?, ?, ?, ?, ?);`,
      [pack.id, pack.name, pack.workspace_id, pack.source_note, pack.imported_at],
    );
    for (const q of questions) {
      db.runSync(
        `INSERT OR REPLACE INTO pyq_questions
         (id, pack_id, workspace_ids_json, subject, canonical_topic_id, pyq_exam, pyq_year, difficulty, stem, options_json, correct_index, explanation, shortcut_tip)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          q.id,
          q.pack_id,
          q.workspace_ids_json,
          q.subject,
          q.canonical_topic_id,
          q.pyq_exam,
          q.pyq_year,
          q.difficulty,
          q.stem,
          q.options_json,
          q.correct_index,
          q.explanation,
          q.shortcut_tip,
        ],
      );
    }
  });
}

export function insertPyqAttemptItems(items: DbPyqAttemptItemRow[]): void {
  const db = getDatabase();
  db.withTransactionSync(() => {
    for (const it of items) {
      db.runSync(
        `INSERT OR REPLACE INTO pyq_attempt_items
         (id, attempt_id, question_id, canonical_topic_id, selected_index, is_correct, time_spent_sec, confidence, pass_num, autopsy_bucket)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          it.id,
          it.attempt_id,
          it.question_id,
          it.canonical_topic_id,
          it.selected_index,
          it.is_correct,
          it.time_spent_sec,
          it.confidence,
          it.pass_num,
          it.autopsy_bucket,
        ],
      );
    }
  });
}

export function updateCanonicalTopicDiagnosticBand(
  topicId: string,
  band: 'STRENGTH' | 'SPEED_GAP' | 'SHAKY' | 'WEAKNESS',
): void {
  const db = getDatabase();
  db.runSync('UPDATE canonical_topics SET diagnostic_band = ? WHERE id = ?;', [band, topicId]);
}

export function updateWorkspaceNccAndUrdu(
  workspaceId: string,
  nccBonus: number,
  urduEnabled: number,
): void {
  const db = getDatabase();
  db.runSync(
    'UPDATE workspaces SET ncc_bonus = ?, urdu_paper2_enabled = ? WHERE id = ?;',
    [nccBonus, urduEnabled, workspaceId],
  );
}

export function upsertSubjectConfigRow(cfg: DbSubjectConfigRow): void {
  const db = getDatabase();
  db.runSync(
    `INSERT OR REPLACE INTO subject_configs
     (workspace_id, subject_id, tracking_mode, course_name, total_classes, classes_per_day)
     VALUES (?, ?, ?, ?, ?, ?);`,
    [
      cfg.workspace_id,
      cfg.subject_id,
      cfg.tracking_mode,
      cfg.course_name,
      cfg.total_classes,
      cfg.classes_per_day,
    ],
  );
}

export function upsertCourseClassRow(row: DbCourseClassRow): void {
  const db = getDatabase();
  db.runSync(
    `INSERT OR REPLACE INTO course_classes
     (id, workspace_id, subject_id, class_number, title, notes, status, revised, linked_topic_ids_json, pdf_uri, pdf_page, completed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      row.id,
      row.workspace_id,
      row.subject_id,
      row.class_number,
      row.title,
      row.notes,
      row.status,
      row.revised,
      row.linked_topic_ids_json,
      row.pdf_uri,
      row.pdf_page,
      row.completed_at,
    ],
  );
}

export function upsertCourseClassBatch(rows: DbCourseClassRow[]): void {
  if (rows.length === 0) return;
  const db = getDatabase();
  db.withTransactionSync(() => {
    for (const row of rows) {
      db.runSync(
        `INSERT OR IGNORE INTO course_classes
         (id, workspace_id, subject_id, class_number, title, notes, status, revised, linked_topic_ids_json, pdf_uri, pdf_page, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          row.id,
          row.workspace_id,
          row.subject_id,
          row.class_number,
          row.title,
          row.notes,
          row.status,
          row.revised,
          row.linked_topic_ids_json,
          row.pdf_uri,
          row.pdf_page,
          row.completed_at,
        ],
      );
    }
  });
}

export function trimPendingCourseClassesAbove(
  workspaceId: string,
  subjectId: string,
  totalClasses: number,
): void {
  const db = getDatabase();
  db.runSync(
    `DELETE FROM course_classes
     WHERE workspace_id = ? AND subject_id = ? AND class_number > ? AND status = 'PENDING';`,
    [workspaceId, subjectId, totalClasses],
  );
}

export function upsertCustomCanonicalTopic(
  topic: DbCanonicalTopicRow,
  workspaceId: string,
  isDelta = 0,
  examWeight = 1,
): void {
  const db = getDatabase();
  db.withTransactionSync(() => {
    db.runSync(
      `INSERT OR REPLACE INTO canonical_topics
       (id, title, subject, yield_marks, est_hours, mastery_status, skipped, pdf_uri, pdf_page,
        diagnostic_band, subtopics_json, subtopics_done_json, pyq_frequency_label, trap_2026_note, course_guidance,
        is_custom, is_customized, is_high_yield, priority_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        topic.id,
        topic.title,
        topic.subject,
        topic.yield_marks,
        topic.est_hours,
        topic.mastery_status,
        topic.skipped,
        topic.pdf_uri,
        topic.pdf_page,
        topic.diagnostic_band ?? null,
        topic.subtopics_json ?? '[]',
        topic.subtopics_done_json ?? '[]',
        topic.pyq_frequency_label ?? null,
        topic.trap_2026_note ?? null,
        topic.course_guidance ?? null,
        topic.is_custom ?? 1,
        1,
        topic.is_high_yield ?? 0,
        topic.priority_order ?? 100,
      ],
    );
    db.runSync(
      `INSERT OR REPLACE INTO workspace_topics (workspace_id, topic_id, is_delta, exam_weight)
       VALUES (?, ?, ?, ?);`,
      [workspaceId, topic.id, isDelta, examWeight],
    );
  });
}

export function updateCanonicalTopicDetails(topic: DbCanonicalTopicRow): void {
  const db = getDatabase();
  db.runSync(
    `UPDATE canonical_topics
     SET title = ?, subject = ?, yield_marks = ?, est_hours = ?, skipped = ?,
         subtopics_json = ?, course_guidance = ?, is_customized = 1,
         is_high_yield = ?, priority_order = ?
     WHERE id = ?;`,
    [
      topic.title,
      topic.subject,
      topic.yield_marks,
      topic.est_hours,
      topic.skipped,
      topic.subtopics_json ?? '[]',
      topic.course_guidance ?? null,
      topic.is_high_yield ?? 0,
      topic.priority_order ?? 100,
      topic.id,
    ],
  );
}

export function updateWorkspaceTopicDelta(
  workspaceId: string,
  topicId: string,
  isDelta: number,
): void {
  const db = getDatabase();
  db.runSync(
    `UPDATE workspace_topics SET is_delta = ? WHERE workspace_id = ? AND topic_id = ?;`,
    [isDelta, workspaceId, topicId],
  );
}

export function unlinkWorkspaceTopic(workspaceId: string, topicId: string): void {
  const db = getDatabase();
  db.runSync(
    `DELETE FROM workspace_topics WHERE workspace_id = ? AND topic_id = ?;`,
    [workspaceId, topicId],
  );
}

export function updateTopicsPriorityOrderBatch(updates: Array<{ id: string; priority_order: number }>): void {
  if (updates.length === 0) return;
  const db = getDatabase();
  db.withTransactionSync(() => {
    for (const u of updates) {
      db.runSync('UPDATE canonical_topics SET priority_order = ?, is_customized = 1 WHERE id = ?;', [
        u.priority_order,
        u.id,
      ]);
    }
  });
}

export function deleteCustomTopicById(topicId: string): void {
  const db = getDatabase();
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM workspace_topics WHERE topic_id = ?;', [topicId]);
    db.runSync('DELETE FROM canonical_topics WHERE id = ? AND COALESCE(is_custom, 0) = 1;', [topicId]);
  });
}

export function loadBlackbookProgress(): BlackbookProgressRow[] {
  const db = getDatabase();
  return db.getAllSync<BlackbookProgressRow>(
    'SELECT id, pass_level, reviewed_count, last_reviewed_at FROM blackbook_items ORDER BY id ASC;',
  );
}

export function loadUserPrefs(): Record<string, string> {
  const db = getDatabase();
  const rows = db.getAllSync<{ key: string; value: string }>('SELECT key, value FROM app_prefs;');
  const raw: Record<string, string> = {};
  for (const r of rows) raw[r.key] = r.value;
  return filterUserPrefs(raw) as Record<string, string>;
}

export function loadFullBackupData() {
  const snap = loadFullSnapshot();
  return {
    workspaces: snap.workspaces.map((w) => ({
      ...w,
      ncc_bonus: w.ncc_bonus ?? 0,
      sectional_locks_json: w.sectional_locks_json ?? null,
      section_weights_json: w.section_weights_json ?? null,
      urdu_paper2_enabled: w.urdu_paper2_enabled ?? 0,
      is_custom: w.is_custom ?? 0,
      is_customized: w.is_customized ?? 0,
      source_filename: w.source_filename ?? null,
      imported_at: w.imported_at ?? null,
      verified_at: w.verified_at ?? null,
      verified_source: w.verified_source ?? null,
      revision_days_json: w.revision_days_json ?? '[3,7]',
      profile_json: w.profile_json ?? '{}',
    })),
    canonicalTopics: snap.canonicalTopics.map((t) => ({
      ...t,
      diagnostic_band: t.diagnostic_band ?? null,
      subtopics_json: t.subtopics_json ?? '[]',
      subtopics_done_json: t.subtopics_done_json ?? '[]',
      pyq_frequency_label: t.pyq_frequency_label ?? null,
      trap_2026_note: t.trap_2026_note ?? null,
      course_guidance: t.course_guidance ?? null,
      is_custom: t.is_custom ?? 0,
      is_customized: t.is_customized ?? 0,
      is_high_yield: t.is_high_yield ?? 0,
      priority_order: t.priority_order ?? 100,
    })),
    workspaceTopics: snap.workspaceTopics,
    studyBlocks: snap.studyBlocks.map((b) => ({
      ...b,
      class_number: b.class_number ?? null,
      is_custom: b.is_custom ?? 0,
      block_kind: b.block_kind ?? 'STUDY',
      revision_step: b.revision_step ?? null,
      track_kind: b.track_kind ?? 'PRIMARY',
      target_subtopics_json: b.target_subtopics_json ?? b.points_json ?? null,
      points_json: b.points_json ?? b.target_subtopics_json ?? null,
      plan_id: b.plan_id ?? null,
      sort_order: b.sort_order ?? null,
      subtopic_id: b.subtopic_id ?? null,
      concept_id: b.concept_id ?? null,
      task_type: b.task_type ?? null,
      actual_mins: b.actual_mins ?? null,
      is_locked: b.is_locked ?? 0,
      is_manual_edit: b.is_manual_edit ?? 0,
    })),
    vocabDaily: snap.vocabDaily,
    cheatSheets: snap.cheatSheets,
    fsrsCards: snap.fsrsCards.map((c) => ({
      ...c,
      canonical_topic_id: c.canonical_topic_id ?? null,
      is_hypercorrection: c.is_hypercorrection ?? 0,
      trap_tag: c.trap_tag ?? null,
    })),
    mockAttempts: snap.mockAttempts.map((m) => ({
      ...m,
      shift_difficulty: m.shift_difficulty ?? 'MODERATE',
      platform_percentile: m.platform_percentile ?? null,
      unseen_easy_tail_count: m.unseen_easy_tail_count ?? 0,
      ckt_score: m.ckt_score ?? null,
    })),
    typingSessions: snap.typingSessions.map((ts) => ({
      ...ts,
      eval_profile: ts.eval_profile ?? 'JKSSB_JA',
      full_mistakes: ts.full_mistakes ?? 0,
      half_mistakes: ts.half_mistakes ?? 0,
      error_pct: ts.error_pct ?? 0,
      key_depressions: ts.key_depressions ?? 0,
      source_site: ts.source_site ?? null,
      screenshot_uri: ts.screenshot_uri ?? null,
      note: ts.note ?? null,
    })),
    telemetrySessions: snap.telemetrySessions,
    subjectConfigs: snap.subjectConfigs ?? [],
    courseClasses: snap.courseClasses ?? [],
    drillSessions: (snap.drillSessions ?? []).map((ds) => ({
      ...ds,
      syllabus_point_id: ds.syllabus_point_id ?? null,
      subtopic_id: ds.subtopic_id ?? null,
    })),
    examMilestones: snap.examMilestones ?? [],
    nursingInternals: snap.nursingInternals ?? [],
    nursingClinicalLogs: snap.nursingClinicalLogs ?? [],
    studyPlans: (snap.studyPlans ?? []).map((sp) => ({
      ...sp,
      start_date: sp.start_date ?? null,
    })),
    dailyNotes: snap.dailyNotes ?? [],
    learningSubtopics: snap.learningSubtopics ?? [],
    learningConcepts: snap.learningConcepts ?? [],
    practiceRecords: snap.practiceRecords ?? [],
    weeklyDayCards: snap.weeklyDayCards ?? [],
    classLogStates: snap.classLogStates ?? [],
    pyqPacks: snap.pyqPacks ?? [],
    pyqPassages: snap.pyqPassages ?? [],
    pyqQuestions: (snap.pyqQuestions ?? []).map((q) => ({
      ...q,
      question_format: q.question_format ?? 'SINGLE',
      passage_id: q.passage_id ?? null,
      trap_clue: q.trap_clue ?? null,
    })),
    pyqAttemptItems: snap.pyqAttemptItems ?? [],
    blackbookProgress: loadBlackbookProgress(),
    userPrefs: loadUserPrefs(),
  };
}

export function restoreFullSnapshot(data: NormalizedBackupData): void {
  const db = getDatabase();
  executeAtomicRestore(db, data);
}

export function insertWorkspaceRow(w: DbWorkspaceRow): void {
  const db = getDatabase();
  db.runSync(
    `INSERT OR REPLACE INTO workspaces
     (id, name, is_dated, start_date, exam_date, pace_weeks, emergency_mode, taper_days,
      total_questions, max_marks, pos_mark, neg_mark, target_cutoff, typing_benchmark_wpm, subjects_json,
      ncc_bonus, sectional_locks_json, section_weights_json, urdu_paper2_enabled,
      is_custom, is_customized, source_filename, imported_at, verified_at, verified_source, revision_days_json, profile_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      w.id,
      w.name,
      w.is_dated,
      w.start_date,
      w.exam_date,
      w.pace_weeks,
      w.emergency_mode,
      w.taper_days,
      w.total_questions,
      w.max_marks,
      w.pos_mark,
      w.neg_mark,
      w.target_cutoff,
      w.typing_benchmark_wpm,
      w.subjects_json,
      w.ncc_bonus ?? 0,
      w.sectional_locks_json ?? null,
      w.section_weights_json ?? null,
      w.urdu_paper2_enabled ?? 0,
      w.is_custom ?? 1,
      w.is_customized ?? 1,
      w.source_filename ?? null,
      w.imported_at ?? null,
      w.verified_at ?? null,
      w.verified_source ?? null,
      w.revision_days_json ?? '[3,7]',
      w.profile_json ?? '{}',
    ],
  );
}

export function updateWorkspaceProfileRow(workspaceId: string, profileJson: string): void {
  const db = getDatabase();
  db.runSync('UPDATE workspaces SET profile_json = ? WHERE id = ?;', [profileJson, workspaceId]);
}

export function setWorkspaceVerificationRow(
  workspaceId: string,
  verifiedAt: number | null,
  verifiedSource: string | null,
): void {
  const db = getDatabase();
  db.runSync(
    `UPDATE workspaces SET verified_at = ?, verified_source = ? WHERE id = ?;`,
    [verifiedAt, verifiedSource, workspaceId],
  );
}

export function updateTopicPriorityOrderRow(topicId: string, priorityOrder: number): void {
  const db = getDatabase();
  db.runSync(
    `UPDATE canonical_topics SET priority_order = ?, is_customized = 1 WHERE id = ?;`,
    [priorityOrder, topicId],
  );
}

export function updateWorkspaceMetadataRow(params: {
  id: string;
  name: string;
  subjects_json: string;
  is_customized?: number;
}): void {
  const db = getDatabase();
  db.runSync(
    `UPDATE workspaces SET name = ?, subjects_json = ?, is_customized = ? WHERE id = ?;`,
    [params.name, params.subjects_json, params.is_customized ?? 1, params.id],
  );
}

export function deleteCustomWorkspaceCascade(workspaceId: string): void {
  const db = getDatabase();
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM study_blocks WHERE workspace_id = ?;', [workspaceId]);
    db.runSync('DELETE FROM workspace_topics WHERE workspace_id = ?;', [workspaceId]);
    db.runSync('DELETE FROM subject_configs WHERE workspace_id = ?;', [workspaceId]);
    db.runSync('DELETE FROM course_classes WHERE workspace_id = ?;', [workspaceId]);
    db.runSync('DELETE FROM exam_milestones WHERE workspace_id = ?;', [workspaceId]);
    db.runSync('DELETE FROM nursing_internals WHERE workspace_id = ?;', [workspaceId]);
    db.runSync('DELETE FROM nursing_clinical_logs WHERE workspace_id = ?;', [workspaceId]);
    db.runSync('DELETE FROM practice_records WHERE workspace_id = ?;', [workspaceId]);
    db.runSync('DELETE FROM learning_concepts WHERE workspace_id = ?;', [workspaceId]);
    db.runSync('DELETE FROM learning_subtopics WHERE workspace_id = ?;', [workspaceId]);
    db.runSync('DELETE FROM workspaces WHERE id = ? AND COALESCE(is_custom, 0) = 1;', [workspaceId]);
  });
}

export function insertDrillSessionRow(ds: DbDrillSessionRow): void {
  const db = getDatabase();
  db.runSync(
    `INSERT OR REPLACE INTO drill_sessions
     (id, date_iso, deck_id, taken_at, correct_count, total_count, elapsed_sec, avg_sec, input_mode, syllabus_point_id, subtopic_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      ds.id,
      ds.date_iso,
      ds.deck_id,
      ds.taken_at,
      ds.correct_count,
      ds.total_count,
      ds.elapsed_sec,
      ds.avg_sec,
      ds.input_mode,
      ds.syllabus_point_id ?? null,
      ds.subtopic_id ?? null,
    ],
  );
}

export function loadDrillSessions(): DbDrillSessionRow[] {
  const db = getDatabase();
  return db.getAllSync<DbDrillSessionRow>('SELECT * FROM drill_sessions ORDER BY taken_at DESC;');
}

export function upsertExamMilestoneRow(m: DbExamMilestoneRow): void {
  const db = getDatabase();
  db.runSync(
    `INSERT OR REPLACE INTO exam_milestones
     (id, workspace_id, semester, title, kind, exam_date, unit_topic_ids_json, daily_mins, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      m.id,
      m.workspace_id,
      m.semester,
      m.title,
      m.kind,
      m.exam_date,
      m.unit_topic_ids_json,
      m.daily_mins,
      m.status,
      m.created_at,
    ],
  );
}

export function deleteExamMilestoneRow(id: string): void {
  const db = getDatabase();
  db.runSync('DELETE FROM exam_milestones WHERE id = ?;', [id]);
}

export function upsertNursingInternalRow(n: DbNursingInternalRow): void {
  const db = getDatabase();
  db.runSync(
    `INSERT OR REPLACE INTO nursing_internals
     (id, workspace_id, semester, course_code, subject_name, attendance_pct,
      assignments_score, seminars_score, project_score, mandatory_module_score,
      sessional1_score, sessional2_score, external_score, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      n.id,
      n.workspace_id,
      n.semester,
      n.course_code,
      n.subject_name,
      n.attendance_pct,
      n.assignments_score,
      n.seminars_score,
      n.project_score,
      n.mandatory_module_score,
      n.sessional1_score,
      n.sessional2_score,
      n.external_score,
      n.updated_at,
    ],
  );
}

export function upsertNursingClinicalLogRow(cl: DbNursingClinicalLogRow): void {
  const db = getDatabase();
  db.runSync(
    `INSERT OR REPLACE INTO nursing_clinical_logs
     (id, workspace_id, semester, procedure_id, category, title,
      skill_lab_done, clinical_done, status, notes, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      cl.id,
      cl.workspace_id,
      cl.semester,
      cl.procedure_id,
      cl.category,
      cl.title,
      cl.skill_lab_done,
      cl.clinical_done,
      cl.status,
      cl.notes,
      cl.updated_at,
    ],
  );
}

export function upsertNursingClinicalLogBatch(rows: DbNursingClinicalLogRow[]): void {
  if (rows.length === 0) return;
  const db = getDatabase();
  db.withTransactionSync(() => {
    for (const cl of rows) {
      db.runSync(
        `INSERT OR IGNORE INTO nursing_clinical_logs
         (id, workspace_id, semester, procedure_id, category, title,
          skill_lab_done, clinical_done, status, notes, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          cl.id,
          cl.workspace_id,
          cl.semester,
          cl.procedure_id,
          cl.category,
          cl.title,
          cl.skill_lab_done,
          cl.clinical_done,
          cl.status,
          cl.notes,
          cl.updated_at,
        ],
      );
    }
  });
}

export function linkTopicToWorkspace(
  workspaceId: string,
  topicId: string,
  isDelta = 0,
  examWeight = 1,
): void {
  const db = getDatabase();
  db.runSync(
    `INSERT OR IGNORE INTO workspace_topics (workspace_id, topic_id, is_delta, exam_weight)
     VALUES (?, ?, ?, ?);`,
    [workspaceId, topicId, isDelta, examWeight],
  );
}

export function unlinkSubjectTopicsFromWorkspace(workspaceId: string, subjectId: string): void {
  const db = getDatabase();
  db.runSync(
    `DELETE FROM workspace_topics
     WHERE workspace_id = ?
       AND topic_id IN (SELECT id FROM canonical_topics WHERE subject = ?);`,
    [workspaceId, subjectId],
  );
}

export function renameSubjectInDb(workspaceId: string, oldName: string, newName: string): void {
  const db = getDatabase();
  db.withTransactionSync(() => {
    db.runSync(
      `UPDATE canonical_topics SET subject = ?, is_customized = 1
       WHERE subject = ?
         AND id IN (SELECT topic_id FROM workspace_topics WHERE workspace_id = ?);`,
      [newName, oldName, workspaceId],
    );
    db.runSync(
      `UPDATE study_blocks SET subject = ? WHERE workspace_id = ? AND subject = ?;`,
      [newName, workspaceId, oldName],
    );
    db.runSync(
      `UPDATE subject_configs SET subject_id = ? WHERE workspace_id = ? AND subject_id = ?;`,
      [newName, workspaceId, oldName],
    );
    db.runSync(
      `UPDATE course_classes SET subject_id = ? WHERE workspace_id = ? AND subject_id = ?;`,
      [newName, workspaceId, oldName],
    );
  });
}

/**
 * One-time idempotent Phase 2 honesty sync for existing installs:
 * - Relabels synthetic pyq_exam tags to 'Practice'
 * - Fixes GK & J&K cheat_sheet '25 GI Tags:' -> 'Key GI Tags (count unverified):'
 * - Refreshes read-only atlas_chapters 'at_jk_gi_hist' & 'at_nt_revenue'
 * - Preserves all user progress, custom topics, and customized rows (is_customized = 1)
 */
export function applyPhase2HonestySync(): void {
  const db = getDatabase();
  db.withTransactionSync(() => {
    db.runSync(
      `UPDATE pyq_questions
       SET pyq_exam = 'Practice'
       WHERE pyq_exam IN ('Kuon 2026 Set', 'JKSSB JA Trend', 'JKSSB Multi-Stmt', 'JKSSB NT Spec', 'JKSSB NT/SI', 'JKP SI / SSC');`,
    );
    db.runSync(
      `UPDATE cheat_sheets
       SET markdown_content = REPLACE(markdown_content, '25 GI Tags:', 'Key GI Tags (count unverified):')
       WHERE subject_id = 'GK & J&K' AND markdown_content LIKE '%25 GI Tags:%';`,
    );
    db.runSync(
      `UPDATE atlas_chapters
       SET title = 'J&K History Timeline, Dances & Key GI Tags (count unverified)',
           tag_label = 'Study note'
       WHERE id = 'at_jk_gi_hist';`,
    );
    db.runSync(
      `UPDATE atlas_chapters
       SET markdown_body = REPLACE(markdown_body, '1 Karam = 5.5 ft · 1 Marla = 9 Sq. Karam', '1 Karam = 5.5 ft (Jammu) / 5 ft (Kashmir) · 1 Marla = 9 Sq. Karam')
       WHERE id = 'at_nt_revenue' AND markdown_body LIKE '%1 Karam = 5.5 ft · 1 Marla = 9 Sq. Karam%';`,
    );
    db.runSync(
      `UPDATE canonical_topics
       SET pyq_frequency_label = 'Unverified (MS Office combined)'
       WHERE id = 't_comp_office' AND COALESCE(is_customized, 0) = 0 AND COALESCE(is_custom, 0) = 0;`,
    );
    db.runSync(
      `UPDATE canonical_topics
       SET pyq_frequency_label = 'Unverified'
       WHERE pyq_frequency_label IN ('6 Qs · 3/3 papers', '4 Qs · 3/3 papers')
         AND COALESCE(is_customized, 0) = 0 AND COALESCE(is_custom, 0) = 0;`,
    );
  });
}

export function deleteStudyBlocksBatch(blockIds: string[]): void {
  if (blockIds.length === 0) return;
  const db = getDatabase();
  db.withTransactionSync(() => {
    for (const id of blockIds) {
      db.runSync('DELETE FROM study_blocks WHERE id = ?;', [id]);
    }
  });
}

export function resetWorkspaceProgressInDb(workspaceId: string, topicIds: string[]): void {
  runResetWorkspaceProgressQueries(getDatabase(), workspaceId, topicIds);
}

export function eraseAllUserDataInDb(safetyBackupJson: string): void {
  runEraseAllUserDataQueries(getDatabase(), safetyBackupJson);
}
