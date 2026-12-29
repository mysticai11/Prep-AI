// Pure TypeScript backup validator & single-transaction restore engine (zero RN / Expo imports).
import { z } from 'zod';

export const USER_PREF_KEYS = [
  'theme',
  'active_workspace',
  'selected_day',
  'if_then_cue',
  'reduced_motion',
  'sfx_enabled',
  'sakuga_enabled',
  'onboarding_completed',
  'timer_instrument',
  'user_profile_json',
  'tri_exam_expanded_json',
  'tri_exam_pst_pet_json',
  'plan_dismissed_carry_week',
  'study_reminders_enabled',
  'mastery_thresholds_json',
  'locked_study_days_json',
  'drill_topic_links_json',
  'haptics_enabled',
  'personal_role',
  'her_favorite_note_indices',
  'live_sync_pack_json',
  'live_sync_notes_json',
  'live_sync_public_url',
  'live_sync_private_notes_url',
  'live_sync_last_at',
  'live_sync_seen_note_ids_json',
] as const;

export type UserPrefKey = (typeof USER_PREF_KEYS)[number];

export const INTERNAL_PREF_KEYS = [
  'v4_progressive_compiled',
  'v42_maths_hero_seeded',
  'v43_clean_block_titles',
] as const;

const USER_PREF_SET = new Set<string>(USER_PREF_KEYS);

const NullableString = z.string().nullable().optional().transform((v) => v ?? null);
const NullableNumber = z.number().finite().nullable().optional().transform((v) => v ?? null);

const WorkspaceSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  is_dated: z.number().int().min(0).max(1),
  start_date: NullableString,
  exam_date: NullableString,
  pace_weeks: z.number().int().min(1),
  emergency_mode: z.number().int().min(0).max(1).optional().default(0),
  taper_days: z.number().int().min(0).optional().default(10),
  total_questions: z.number().int().min(0).optional().default(80),
  max_marks: z.number().finite().min(0).optional().default(80),
  pos_mark: z.number().finite().min(0).optional().default(1),
  neg_mark: z.number().finite().min(0).optional().default(0.25),
  target_cutoff: z.number().finite().min(0).optional().default(68),
  typing_benchmark_wpm: z.number().finite().min(0).optional().default(35),
  subjects_json: z.string().min(2),
  ncc_bonus: z.number().finite().min(0).optional().default(0),
  sectional_locks_json: NullableString,
  section_weights_json: NullableString,
  urdu_paper2_enabled: z.number().int().min(0).max(1).optional().default(0),
  is_custom: z.number().int().min(0).max(1).optional().default(0),
  is_customized: z.number().int().min(0).max(1).optional().default(0),
  source_filename: NullableString,
  imported_at: NullableNumber,
  verified_at: NullableNumber,
  verified_source: NullableString,
  revision_days_json: z.string().optional().default('[3,7]'),
  profile_json: z.string().optional().default('{}'),
});

const CanonicalTopicSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  subject: z.string().min(1),
  yield_marks: z.number().finite(),
  est_hours: z.number().finite().min(0),
  mastery_status: z.enum(['TODO', 'OKAY', 'SOLID']).optional().default('TODO'),
  skipped: z.number().int().min(0).max(1).optional().default(0),
  pdf_uri: NullableString,
  pdf_page: NullableNumber,
  diagnostic_band: z
    .enum(['STRENGTH', 'SPEED_GAP', 'SHAKY', 'WEAKNESS'])
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  subtopics_json: z.string().optional().default('[]'),
  subtopics_done_json: z.string().optional().default('[]'),
  pyq_frequency_label: NullableString,
  trap_2026_note: NullableString,
  course_guidance: NullableString,
  is_custom: z.number().int().min(0).max(1).optional().default(0),
  is_customized: z.number().int().min(0).max(1).optional().default(0),
  is_high_yield: z.number().int().min(0).max(1).optional().default(0),
  priority_order: z.number().int().optional().default(100),
});

const WorkspaceTopicSchema = z.object({
  workspace_id: z.string().min(1),
  topic_id: z.string().min(1),
  is_delta: z.number().int().min(0).max(1).optional().default(0),
  exam_weight: z.number().finite().optional().default(1),
});

const StudyBlockSchema = z.object({
  id: z.string().min(1),
  workspace_id: z.string().min(1),
  day_index: z.number().int().min(1),
  topic_id: NullableString,
  title: z.string().min(1),
  subject: z.string().min(1),
  mins: z.number().int().min(1),
  status: z.enum(['PENDING', 'DONE']).optional().default('PENDING'),
  completed_at: NullableNumber,
  pushed_from_day: NullableNumber,
  class_number: NullableNumber,
  is_custom: z.number().int().min(0).max(1).optional().default(0),
  block_kind: z.enum(['STUDY', 'REVISION', 'CUSTOM']).optional().default('STUDY'),
  revision_step: NullableNumber,
  track_kind: z.enum(['PRIMARY', 'SIDE']).optional().default('PRIMARY'),
  target_subtopics_json: z.string().nullable().optional().default(null),
  points_json: z.string().nullable().optional().default(null),
  plan_id: z.string().nullable().optional().default(null),
  sort_order: NullableNumber,
  subtopic_id: NullableString,
  concept_id: NullableString,
  task_type: z
    .enum([
      'CONCEPT_LEARNING',
      'EXAMPLE_SOLVING',
      'QUESTION_PRACTICE',
      'REVISION',
      'ASSESSMENT',
      'CUSTOM_STUDY',
    ])
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  actual_mins: NullableNumber,
  is_locked: z.number().int().min(0).max(1).optional().default(0),
  is_manual_edit: z.number().int().min(0).max(1).optional().default(0),
});

const StudyPlanSchema = z.object({
  id: z.string().min(1),
  workspace_id: z.string().min(1),
  name: z.string().min(1),
  start_date: NullableString,
  target_date: z.string().min(1),
  study_weekdays: z.string().optional().default('[1,2,3,4,5,6,0]'),
  created_at: z.number().finite(),
});

const DailyNoteSchema = z.object({
  id: z.string().min(1),
  workspace_id: z.string().min(1),
  day_index: z.number().int().min(1),
  date_iso: z.string().min(1),
  body: z.string(),
  applied_summary: NullableString,
  updated_at: z.number().finite(),
});

const VocabDailySchema = z.object({
  date_iso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  words_count: z.number().int().min(0).optional().default(0),
  idioms_count: z.number().int().min(0).optional().default(0),
});

const CheatSheetSchema = z.object({
  subject_id: z.string().min(1),
  markdown_content: z.string(),
  updated_at: z.number().finite(),
});

const FsrsCardSchema = z.object({
  id: z.string().min(1),
  subject: z.string().min(1),
  bucket: z.string().min(1),
  prompt: z.string(),
  answer: z.string(),
  photo_uri: NullableString,
  stability: z.number().finite(),
  difficulty: z.number().finite(),
  due_at: z.number().finite(),
  reps: z.number().int().min(0),
  lapses: z.number().int().min(0),
  state: z.number().int().min(0),
  canonical_topic_id: NullableString,
  is_hypercorrection: z.number().int().min(0).max(1).optional().default(0),
  trap_tag: NullableString,
});

const MockAttemptSchema = z.object({
  id: z.string().min(1),
  workspace_id: z.string().min(1),
  taken_at: z.number().finite(),
  score: z.number().finite(),
  max_marks: z.number().finite().min(0),
  pass1_sec: z.number().int().min(0),
  pass2_sec: z.number().int().min(0),
  sure_correct: z.number().int().min(0),
  sure_total: z.number().int().min(0),
  fifty_correct: z.number().int().min(0),
  fifty_total: z.number().int().min(0),
  guess_correct: z.number().int().min(0),
  guess_total: z.number().int().min(0),
  autopsy_json: z.string(),
  sectional_json: z.string(),
  shift_difficulty: z.enum(['EASY', 'MODERATE', 'HARD']).optional().default('MODERATE'),
  platform_percentile: NullableNumber,
  unseen_easy_tail_count: z.number().int().min(0).optional().default(0),
  ckt_score: NullableNumber,
});

const TypingSessionSchema = z.object({
  id: z.string().min(1),
  taken_at: z.number().finite(),
  mode: z.enum(['1M', '10M']),
  strict_no_backspace: z.number().int().min(0).max(1),
  net_wpm: z.number().finite().min(0),
  accuracy: z.number().finite().min(0).max(100),
  weak_keys_json: z.string(),
  eval_profile: z.enum(['JKSSB_JA', 'SSC_DEST', 'CHSL_LDC']).optional().default('JKSSB_JA'),
  full_mistakes: z.number().int().min(0).optional().default(0),
  half_mistakes: z.number().int().min(0).optional().default(0),
  error_pct: z.number().finite().min(0).optional().default(0),
  key_depressions: z.number().int().min(0).optional().default(0),
  source_site: NullableString,
  screenshot_uri: NullableString,
  note: NullableString,
});

const TelemetrySessionSchema = z.object({
  id: z.string().min(1),
  started_at: z.number().finite(),
  ended_at: z.number().finite(),
  block_id: NullableString,
  completion_hour: z.number().int().min(0).max(23),
  completed: z.number().int().min(0).max(1),
});

const SubjectConfigSchema = z.object({
  workspace_id: z.string().min(1),
  subject_id: z.string().min(1),
  tracking_mode: z.enum(['topic_based', 'class_based']).optional().default('topic_based'),
  course_name: z.string().optional().default(''),
  total_classes: z.number().int().min(1).optional().default(90),
  classes_per_day: z.number().int().min(1).optional().default(1),
});

const CourseClassSchema = z.object({
  id: z.string().min(1),
  workspace_id: z.string().min(1),
  subject_id: z.string().min(1),
  class_number: z.number().int().min(1),
  title: z.string().optional().default(''),
  notes: z.string().optional().default(''),
  status: z.enum(['PENDING', 'DONE']).optional().default('PENDING'),
  revised: z.number().int().min(0).max(1).optional().default(0),
  linked_topic_ids_json: z.string().optional().default('[]'),
  pdf_uri: NullableString,
  pdf_page: NullableNumber,
  completed_at: NullableNumber,
});

const PyqPackSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  workspace_id: z.string().min(1),
  source_note: NullableString,
  imported_at: z.number().finite(),
});

const PyqPassageSchema = z.object({
  id: z.string().min(1),
  pack_id: z.string().min(1),
  subject: z.string().min(1),
  format: z.enum(['RC_PASSAGE', 'CLOZE', 'PUZZLE_SET', 'DI_TABLE']),
  title: z.string().min(1),
  body_markdown: z.string(),
});

const PyqQuestionSchema = z.object({
  id: z.string().min(1),
  pack_id: z.string().min(1),
  workspace_ids_json: z.string(),
  subject: z.string().min(1),
  canonical_topic_id: z.string().min(1),
  pyq_exam: z.string(),
  pyq_year: z.number().int(),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']),
  stem: z.string().min(1),
  options_json: z.string(),
  correct_index: z.number().int().min(0).max(3),
  explanation: z.string(),
  shortcut_tip: z.string(),
  question_format: z
    .enum(['SINGLE', 'MULTI_STATEMENT', 'ASSERTION_REASON', 'MATCH_LIST', 'PASSAGE_GROUP'])
    .optional()
    .default('SINGLE'),
  passage_id: NullableString,
  trap_clue: NullableString,
});

const PyqAttemptItemSchema = z.object({
  id: z.string().min(1),
  attempt_id: z.string().min(1),
  question_id: z.string().min(1),
  canonical_topic_id: z.string().min(1),
  selected_index: NullableNumber,
  is_correct: z.number().int().min(0).max(1),
  time_spent_sec: z.number().int().min(0),
  confidence: z.enum(['SURE', 'FIFTY_FIFTY', 'GUESS']),
  pass_num: z.number().int().min(1),
  autopsy_bucket: NullableString,
});

const DrillSessionSchema = z.object({
  id: z.string().min(1),
  date_iso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  deck_id: z.string().min(1),
  taken_at: z.number().finite(),
  correct_count: z.number().int().min(0),
  total_count: z.number().int().min(0),
  elapsed_sec: z.number().int().min(0),
  avg_sec: z.number().finite().min(0),
  input_mode: z.enum(['MCQ', 'KEYPAD']).optional().default('MCQ'),
  syllabus_point_id: NullableString,
  subtopic_id: NullableString,
});

const LearningSubtopicSchema = z.object({
  id: z.string().min(1),
  workspace_id: z.string().min(1),
  syllabus_point_id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional().default(''),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).optional().default('MEDIUM'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional().default('MEDIUM'),
  est_mins: z.number().int().min(1).optional().default(30),
  order_index: z.number().int().min(0).optional().default(0),
  source_type: z.enum(['IMPORTED', 'GENERATED', 'MANUAL', 'MODIFIED']).optional().default('MANUAL'),
  original_title: NullableString,
  learning_status: z
    .enum(['NOT_STARTED', 'LEARNING', 'NEEDS_PRACTICE', 'MASTERED'])
    .optional()
    .default('NOT_STARTED'),
  completion_pct: z.number().int().min(0).max(100).optional().default(0),
  mastery_pct: NullableNumber,
  practice_target: z.number().int().min(0).optional().default(0),
  last_studied_at: NullableNumber,
  notes: z.string().optional().default(''),
  created_at: z.number().finite(),
  updated_at: z.number().finite(),
});

const LearningConceptSchema = z.object({
  id: z.string().min(1),
  workspace_id: z.string().min(1),
  subtopic_id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional().default(''),
  est_mins: z.number().int().min(1).optional().default(15),
  order_index: z.number().int().min(0).optional().default(0),
  source_type: z.enum(['IMPORTED', 'GENERATED', 'MANUAL', 'MODIFIED']).optional().default('MANUAL'),
  original_title: NullableString,
  is_done: z.number().int().min(0).max(1).optional().default(0),
  practice_target: z.number().int().min(0).optional().default(0),
  accuracy_pct: NullableNumber,
  notes: z.string().optional().default(''),
  created_at: z.number().finite(),
  updated_at: z.number().finite(),
});

const PracticeRecordSchema = z.object({
  id: z.string().min(1),
  workspace_id: z.string().min(1),
  syllabus_point_id: NullableString,
  subtopic_id: NullableString,
  concept_id: NullableString,
  source_kind: z.enum(['DRILL', 'MOCK', 'MANUAL', 'PRACTICE_TASK']).optional().default('MANUAL'),
  deck_id: NullableString,
  questions_attempted: z.number().int().min(0),
  correct_answers: z.number().int().min(0),
  incorrect_answers: z.number().int().min(0),
  time_spent_sec: z.number().int().min(0).optional().default(0),
  attempted_at: z.number().finite(),
});

const BlackbookProgressSchema = z.object({
  id: z.string().min(1),
  pass_level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  reviewed_count: z.number().int().min(0),
  last_reviewed_at: NullableNumber,
});

export type BlackbookProgressRow = z.infer<typeof BlackbookProgressSchema>;

const ExamMilestoneSchema = z.object({
  id: z.string().min(1),
  workspace_id: z.string().min(1),
  semester: z.number().int().min(1).max(8).optional().default(1),
  title: z.string().min(1),
  kind: z.enum(['CLASS_TEST', 'SESSIONAL_1', 'SESSIONAL_2', 'PRE_SEM', 'END_SEM']).optional().default('CLASS_TEST'),
  exam_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  unit_topic_ids_json: z.string().optional().default('[]'),
  daily_mins: z.number().int().min(15).optional().default(120),
  status: z.enum(['ACTIVE', 'DONE']).optional().default('ACTIVE'),
  created_at: z.number().finite(),
});

const NursingInternalSchema = z.object({
  id: z.string().min(1),
  workspace_id: z.string().min(1),
  semester: z.number().int().min(1).max(8),
  course_code: z.string().min(1),
  subject_name: z.string().min(1),
  attendance_pct: z.number().finite().min(0).max(100).optional().default(85),
  assignments_score: z.number().finite().min(0).max(10).optional().default(0),
  seminars_score: z.number().finite().min(0).max(12).optional().default(0),
  project_score: z.number().finite().min(0).max(6).optional().default(0),
  mandatory_module_score: z.number().finite().min(0).max(10).optional().default(0),
  sessional1_score: z.number().finite().min(0).max(30).optional().default(0),
  sessional2_score: z.number().finite().min(0).max(30).optional().default(0),
  external_score: NullableNumber,
  updated_at: z.number().finite(),
});

const NursingClinicalLogSchema = z.object({
  id: z.string().min(1),
  workspace_id: z.string().min(1),
  semester: z.number().int().min(1).max(8),
  procedure_id: z.string().min(1),
  category: z.string().min(1),
  title: z.string().min(1),
  skill_lab_done: z.number().int().min(0).max(1).optional().default(0),
  clinical_done: z.number().int().min(0).max(1).optional().default(0),
  status: z.enum(['PENDING', 'ASSISTED', 'INDEPENDENT']).optional().default('PENDING'),
  notes: z.string().optional().default(''),
  updated_at: z.number().finite(),
});

const WeeklyDayCardSchema = z.object({
  id: z.string().min(1),
  workspace_id: z.string().min(1),
  date_iso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  position: z.number().int().min(0),
  subject: z.string().min(1),
  title: z.string().min(1),
  mins: z.number().int().min(1).optional().default(45),
  note: NullableString,
  topic_id: NullableString,
  state: z.enum(['PENDING', 'DONE', 'STUDIED', 'SKIPPED']).optional().default('PENDING'),
  pinned: z.number().int().min(0).max(1).optional().default(0),
  log_block_id: NullableString,
  created_at: z.number().finite(),
  updated_at: z.number().finite(),
});

const ClassLogStateSchema = z.object({
  workspace_id: z.string().min(1),
  log_kind: z.enum(['MATHS_HERO', 'REASONING_YT']),
  payload_json: z.string(),
  updated_at: z.number().finite(),
});

const BackupSnapshotSchema = z.object({
  workspaces: z.array(WorkspaceSchema).min(1),
  canonicalTopics: z.array(CanonicalTopicSchema),
  workspaceTopics: z.array(WorkspaceTopicSchema),
  studyBlocks: z.array(StudyBlockSchema),
  vocabDaily: z.array(VocabDailySchema).optional().default([]),
  cheatSheets: z.array(CheatSheetSchema).optional().default([]),
  fsrsCards: z.array(FsrsCardSchema).optional().default([]),
  mockAttempts: z.array(MockAttemptSchema).optional().default([]),
  typingSessions: z.array(TypingSessionSchema).optional().default([]),
  telemetrySessions: z.array(TelemetrySessionSchema).optional().default([]),
  subjectConfigs: z.array(SubjectConfigSchema).optional().default([]),
  courseClasses: z.array(CourseClassSchema).optional().default([]),
  drillSessions: z.array(DrillSessionSchema).optional().default([]),
  examMilestones: z.array(ExamMilestoneSchema).optional().default([]),
  nursingInternals: z.array(NursingInternalSchema).optional().default([]),
  nursingClinicalLogs: z.array(NursingClinicalLogSchema).optional().default([]),
  studyPlans: z.array(StudyPlanSchema).optional().default([]),
  dailyNotes: z.array(DailyNoteSchema).optional().default([]),
  learningSubtopics: z.array(LearningSubtopicSchema).optional().default([]),
  learningConcepts: z.array(LearningConceptSchema).optional().default([]),
  practiceRecords: z.array(PracticeRecordSchema).optional().default([]),
  weeklyDayCards: z.array(WeeklyDayCardSchema).optional().default([]),
  classLogStates: z.array(ClassLogStateSchema).optional().default([]),
  pyqPacks: z.array(PyqPackSchema).optional(),
  pyqPassages: z.array(PyqPassageSchema).optional(),
  pyqQuestions: z.array(PyqQuestionSchema).optional(),
  pyqAttemptItems: z.array(PyqAttemptItemSchema).optional(),
  blackbookProgress: z.array(BlackbookProgressSchema).optional(),
  userPrefs: z.record(z.string(), z.string()).optional(),
});

const BackupEnvelopeSchema = z.object({
  version: z
    .union([
      z.literal(2),
      z.literal(3),
      z.literal(4),
      z.literal(5),
      z.literal(6),
      z.literal(7),
    ])
    .optional()
    .default(2),
  appName: z.string().optional(),
  exportedAt: z.number().finite().optional(),
  snapshot: BackupSnapshotSchema,
});

export interface NormalizedBackupData {
  sourceVersion: 2 | 3 | 4 | 5 | 6 | 7;
  workspaces: Array<z.infer<typeof WorkspaceSchema>>;
  canonicalTopics: Array<z.infer<typeof CanonicalTopicSchema>>;
  workspaceTopics: Array<z.infer<typeof WorkspaceTopicSchema>>;
  studyBlocks: Array<z.infer<typeof StudyBlockSchema>>;
  vocabDaily: Array<z.infer<typeof VocabDailySchema>>;
  cheatSheets: Array<z.infer<typeof CheatSheetSchema>>;
  fsrsCards: Array<z.infer<typeof FsrsCardSchema>>;
  mockAttempts: Array<z.infer<typeof MockAttemptSchema>>;
  typingSessions: Array<z.infer<typeof TypingSessionSchema>>;
  telemetrySessions: Array<z.infer<typeof TelemetrySessionSchema>>;
  subjectConfigs: Array<z.infer<typeof SubjectConfigSchema>>;
  courseClasses: Array<z.infer<typeof CourseClassSchema>>;
  drillSessions: Array<z.infer<typeof DrillSessionSchema>>;
  examMilestones: Array<z.infer<typeof ExamMilestoneSchema>>;
  nursingInternals: Array<z.infer<typeof NursingInternalSchema>>;
  nursingClinicalLogs: Array<z.infer<typeof NursingClinicalLogSchema>>;
  studyPlans: Array<z.infer<typeof StudyPlanSchema>>;
  dailyNotes: Array<z.infer<typeof DailyNoteSchema>>;
  learningSubtopics: Array<z.infer<typeof LearningSubtopicSchema>>;
  learningConcepts: Array<z.infer<typeof LearningConceptSchema>>;
  practiceRecords: Array<z.infer<typeof PracticeRecordSchema>>;
  weeklyDayCards: Array<z.infer<typeof WeeklyDayCardSchema>>;
  classLogStates: Array<z.infer<typeof ClassLogStateSchema>>;
  hasPyqTables: boolean;
  pyqPacks: Array<z.infer<typeof PyqPackSchema>>;
  pyqPassages: Array<z.infer<typeof PyqPassageSchema>>;
  pyqQuestions: Array<z.infer<typeof PyqQuestionSchema>>;
  pyqAttemptItems: Array<z.infer<typeof PyqAttemptItemSchema>>;
  hasBlackbookProgress: boolean;
  blackbookProgress: BlackbookProgressRow[];
  userPrefs: Partial<Record<UserPrefKey, string>>;
}

export function filterUserPrefs(raw: Record<string, string> | undefined): Partial<Record<UserPrefKey, string>> {
  const out: Partial<Record<UserPrefKey, string>> = {};
  if (!raw) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (USER_PREF_SET.has(k) && typeof v === 'string') {
      out[k as UserPrefKey] = v;
    }
  }
  return out;
}

export function buildSqliteBackupJson(snapshot: {
  workspaces: NormalizedBackupData['workspaces'];
  canonicalTopics: NormalizedBackupData['canonicalTopics'];
  workspaceTopics: NormalizedBackupData['workspaceTopics'];
  studyBlocks: NormalizedBackupData['studyBlocks'];
  vocabDaily: NormalizedBackupData['vocabDaily'];
  cheatSheets: NormalizedBackupData['cheatSheets'];
  fsrsCards: NormalizedBackupData['fsrsCards'];
  mockAttempts: NormalizedBackupData['mockAttempts'];
  typingSessions: NormalizedBackupData['typingSessions'];
  telemetrySessions: NormalizedBackupData['telemetrySessions'];
  subjectConfigs: NormalizedBackupData['subjectConfigs'];
  courseClasses: NormalizedBackupData['courseClasses'];
  drillSessions?: NormalizedBackupData['drillSessions'];
  examMilestones?: NormalizedBackupData['examMilestones'];
  nursingInternals?: NormalizedBackupData['nursingInternals'];
  nursingClinicalLogs?: NormalizedBackupData['nursingClinicalLogs'];
  studyPlans?: NormalizedBackupData['studyPlans'];
  dailyNotes?: NormalizedBackupData['dailyNotes'];
  learningSubtopics?: NormalizedBackupData['learningSubtopics'];
  learningConcepts?: NormalizedBackupData['learningConcepts'];
  practiceRecords?: NormalizedBackupData['practiceRecords'];
  weeklyDayCards?: NormalizedBackupData['weeklyDayCards'];
  classLogStates?: NormalizedBackupData['classLogStates'];
  pyqPacks: NormalizedBackupData['pyqPacks'];
  pyqPassages: NormalizedBackupData['pyqPassages'];
  pyqQuestions: NormalizedBackupData['pyqQuestions'];
  pyqAttemptItems: NormalizedBackupData['pyqAttemptItems'];
  blackbookProgress: BlackbookProgressRow[];
  userPrefs: Record<string, string>;
}): string {
  return JSON.stringify(
    {
      version: 7,
      appName: 'Kuon',
      exportedAt: Date.now(),
      snapshot: {
        ...snapshot,
        drillSessions: snapshot.drillSessions ?? [],
        examMilestones: snapshot.examMilestones ?? [],
        nursingInternals: snapshot.nursingInternals ?? [],
        nursingClinicalLogs: snapshot.nursingClinicalLogs ?? [],
        studyPlans: snapshot.studyPlans ?? [],
        dailyNotes: snapshot.dailyNotes ?? [],
        learningSubtopics: snapshot.learningSubtopics ?? [],
        learningConcepts: snapshot.learningConcepts ?? [],
        practiceRecords: snapshot.practiceRecords ?? [],
        weeklyDayCards: snapshot.weeklyDayCards ?? [],
        classLogStates: snapshot.classLogStates ?? [],
        userPrefs: filterUserPrefs(snapshot.userPrefs),
      },
    },
    null,
    2,
  );
}

export function parseSqliteBackupJson(raw: string):
  | { ok: true; data: NormalizedBackupData }
  | { ok: false; message: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      ok: false,
      message: 'Backup is not valid JSON. Existing data was not changed.',
    };
  }

  const check = BackupEnvelopeSchema.safeParse(parsed);
  if (!check.success) {
    const first = check.error.issues[0];
    const pathLabel = first?.path?.join('.') || 'backup';
    return {
      ok: false,
      message: `Invalid Kuon backup (${pathLabel}). Existing data was not changed.`,
    };
  }

  const { version, snapshot } = check.data;
  const hasPyqTables =
    snapshot.pyqPacks !== undefined ||
    snapshot.pyqPassages !== undefined ||
    snapshot.pyqQuestions !== undefined ||
    snapshot.pyqAttemptItems !== undefined;

  return {
    ok: true,
    data: {
      sourceVersion: version,
      workspaces: snapshot.workspaces,
      canonicalTopics: snapshot.canonicalTopics,
      workspaceTopics: snapshot.workspaceTopics,
      studyBlocks: snapshot.studyBlocks,
      vocabDaily: snapshot.vocabDaily,
      cheatSheets: snapshot.cheatSheets,
      fsrsCards: snapshot.fsrsCards,
      mockAttempts: snapshot.mockAttempts,
      typingSessions: snapshot.typingSessions,
      telemetrySessions: snapshot.telemetrySessions,
      subjectConfigs: snapshot.subjectConfigs,
      courseClasses: snapshot.courseClasses,
      drillSessions: snapshot.drillSessions,
      examMilestones: snapshot.examMilestones,
      nursingInternals: snapshot.nursingInternals,
      nursingClinicalLogs: snapshot.nursingClinicalLogs,
      studyPlans: snapshot.studyPlans,
      dailyNotes: snapshot.dailyNotes,
      learningSubtopics: snapshot.learningSubtopics,
      learningConcepts: snapshot.learningConcepts,
      practiceRecords: snapshot.practiceRecords,
      weeklyDayCards: snapshot.weeklyDayCards,
      classLogStates: snapshot.classLogStates,
      hasPyqTables,
      pyqPacks: snapshot.pyqPacks ?? [],
      pyqPassages: snapshot.pyqPassages ?? [],
      pyqQuestions: snapshot.pyqQuestions ?? [],
      pyqAttemptItems: snapshot.pyqAttemptItems ?? [],
      hasBlackbookProgress: snapshot.blackbookProgress !== undefined,
      blackbookProgress: snapshot.blackbookProgress ?? [],
      userPrefs: filterUserPrefs(snapshot.userPrefs),
    },
  };
}

export interface SqliteRestoreDriver {
  execSync: (sql: string) => void;
  runSync: (sql: string, params: Array<string | number | null>) => unknown;
  withTransactionSync: (fn: () => void) => void;
}

/**
 * Single-transaction atomic restore across all user tables & all v1-v4 columns.
 * Throws on any SQL error so SQLite rolls back the entire restore cleanly.
 * Never touches atlas_chapters, search_documents, search_index_fts, schema_migrations,
 * or internal seed/migration keys in app_prefs.
 */
export function executeAtomicRestore(
  db: SqliteRestoreDriver,
  data: NormalizedBackupData,
): void {
  db.withTransactionSync(() => {
    db.execSync(`
      DELETE FROM workspaces;
      DELETE FROM canonical_topics;
      DELETE FROM workspace_topics;
      DELETE FROM study_blocks;
      DELETE FROM vocab_daily;
      DELETE FROM cheat_sheets;
      DELETE FROM fsrs_cards;
      DELETE FROM mock_attempts;
      DELETE FROM typing_sessions;
      DELETE FROM telemetry_sessions;
      DELETE FROM subject_configs;
      DELETE FROM course_classes;
      DELETE FROM drill_sessions;
      DELETE FROM exam_milestones;
      DELETE FROM nursing_internals;
      DELETE FROM nursing_clinical_logs;
      DELETE FROM study_plans;
      DELETE FROM daily_notes;
      DELETE FROM practice_records;
      DELETE FROM learning_concepts;
      DELETE FROM learning_subtopics;
      DELETE FROM weekly_day_cards;
      DELETE FROM class_log_state;
      DELETE FROM app_prefs WHERE key IN (
        'v16_master_syllabus_sync_v1',
        'v16_master_syllabus_sync_v2',
        'v16_her_clean_sem3_v1',
        'v16_her_clean_sem3_v2',
        'v16_her_atomic_upgrade_v1',
        'v72_inc_verbatim_synced'
      );
    `);

    if (data.hasPyqTables) {
      db.execSync(`
        DELETE FROM pyq_attempt_items;
        DELETE FROM pyq_questions;
        DELETE FROM pyq_passages;
        DELETE FROM pyq_packs;
      `);
    }

    for (const w of data.workspaces) {
      db.runSync(
        `INSERT INTO workspaces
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
          w.ncc_bonus,
          w.sectional_locks_json,
          w.section_weights_json,
          w.urdu_paper2_enabled,
          w.is_custom,
          w.is_customized,
          w.source_filename,
          w.imported_at,
          w.verified_at,
          w.verified_source,
          w.revision_days_json,
          w.profile_json,
        ],
      );
    }

    for (const t of data.canonicalTopics) {
      db.runSync(
        `INSERT INTO canonical_topics
         (id, title, subject, yield_marks, est_hours, mastery_status, skipped, pdf_uri, pdf_page,
          diagnostic_band, subtopics_json, subtopics_done_json, pyq_frequency_label, trap_2026_note,
          course_guidance, is_custom, is_customized, is_high_yield, priority_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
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
          t.diagnostic_band,
          t.subtopics_json,
          t.subtopics_done_json,
          t.pyq_frequency_label,
          t.trap_2026_note,
          t.course_guidance,
          t.is_custom,
          t.is_customized,
          t.is_high_yield,
          t.priority_order,
        ],
      );
    }

    for (const wt of data.workspaceTopics) {
      db.runSync(
        `INSERT INTO workspace_topics (workspace_id, topic_id, is_delta, exam_weight)
         VALUES (?, ?, ?, ?);`,
        [wt.workspace_id, wt.topic_id, wt.is_delta, wt.exam_weight],
      );
    }

    for (const b of data.studyBlocks) {
      db.runSync(
        `INSERT INTO study_blocks
         (id, workspace_id, day_index, topic_id, title, subject, mins, status, completed_at, pushed_from_day,
          class_number, is_custom, block_kind, revision_step, track_kind, target_subtopics_json, points_json, plan_id, sort_order,
          subtopic_id, concept_id, task_type, actual_mins, is_locked, is_manual_edit)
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
          b.class_number,
          b.is_custom,
          b.block_kind,
          b.revision_step,
          b.track_kind,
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

    for (const v of data.vocabDaily) {
      db.runSync(
        `INSERT INTO vocab_daily (date_iso, words_count, idioms_count) VALUES (?, ?, ?);`,
        [v.date_iso, v.words_count, v.idioms_count],
      );
    }

    for (const c of data.cheatSheets) {
      db.runSync(
        `INSERT INTO cheat_sheets (subject_id, markdown_content, updated_at) VALUES (?, ?, ?);`,
        [c.subject_id, c.markdown_content, c.updated_at],
      );
    }

    for (const card of data.fsrsCards) {
      db.runSync(
        `INSERT INTO fsrs_cards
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
          card.canonical_topic_id,
          card.is_hypercorrection,
          card.trap_tag,
        ],
      );
    }

    for (const m of data.mockAttempts) {
      db.runSync(
        `INSERT INTO mock_attempts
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
          m.shift_difficulty,
          m.platform_percentile,
          m.unseen_easy_tail_count,
          m.ckt_score,
        ],
      );
    }

    for (const ts of data.typingSessions) {
      db.runSync(
        `INSERT INTO typing_sessions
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
          ts.eval_profile,
          ts.full_mistakes,
          ts.half_mistakes,
          ts.error_pct,
          ts.key_depressions,
          ts.source_site,
          ts.screenshot_uri,
          ts.note,
        ],
      );
    }

    for (const tl of data.telemetrySessions) {
      db.runSync(
        `INSERT INTO telemetry_sessions (id, started_at, ended_at, block_id, completion_hour, completed)
         VALUES (?, ?, ?, ?, ?, ?);`,
        [tl.id, tl.started_at, tl.ended_at, tl.block_id, tl.completion_hour, tl.completed],
      );
    }

    for (const sc of data.subjectConfigs) {
      db.runSync(
        `INSERT INTO subject_configs
         (workspace_id, subject_id, tracking_mode, course_name, total_classes, classes_per_day)
         VALUES (?, ?, ?, ?, ?, ?);`,
        [
          sc.workspace_id,
          sc.subject_id,
          sc.tracking_mode,
          sc.course_name,
          sc.total_classes,
          sc.classes_per_day,
        ],
      );
    }

    for (const cc of data.courseClasses) {
      db.runSync(
        `INSERT INTO course_classes
         (id, workspace_id, subject_id, class_number, title, notes, status, revised, linked_topic_ids_json,
          pdf_uri, pdf_page, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          cc.id,
          cc.workspace_id,
          cc.subject_id,
          cc.class_number,
          cc.title,
          cc.notes,
          cc.status,
          cc.revised,
          cc.linked_topic_ids_json,
          cc.pdf_uri,
          cc.pdf_page,
          cc.completed_at,
        ],
      );
    }

    for (const ds of data.drillSessions) {
      db.runSync(
        `INSERT INTO drill_sessions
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

    if (data.hasPyqTables) {
      for (const p of data.pyqPacks) {
        db.runSync(
          `INSERT INTO pyq_packs (id, name, workspace_id, source_note, imported_at)
           VALUES (?, ?, ?, ?, ?);`,
          [p.id, p.name, p.workspace_id, p.source_note, p.imported_at],
        );
      }
      for (const psg of data.pyqPassages) {
        db.runSync(
          `INSERT INTO pyq_passages (id, pack_id, subject, format, title, body_markdown)
           VALUES (?, ?, ?, ?, ?, ?);`,
          [psg.id, psg.pack_id, psg.subject, psg.format, psg.title, psg.body_markdown],
        );
      }
      for (const q of data.pyqQuestions) {
        db.runSync(
          `INSERT INTO pyq_questions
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
            q.question_format,
            q.passage_id,
            q.trap_clue,
          ],
        );
      }
      for (const it of data.pyqAttemptItems) {
        db.runSync(
          `INSERT INTO pyq_attempt_items
           (id, attempt_id, question_id, canonical_topic_id, selected_index, is_correct, time_spent_sec,
            confidence, pass_num, autopsy_bucket)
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
    }

    if (data.hasBlackbookProgress) {
      for (const bp of data.blackbookProgress) {
        db.runSync(
          `UPDATE blackbook_items
           SET pass_level = ?, reviewed_count = ?, last_reviewed_at = ?
           WHERE id = ?;`,
          [bp.pass_level, bp.reviewed_count, bp.last_reviewed_at, bp.id],
        );
      }
    }

    for (const m of data.examMilestones) {
      db.runSync(
        `INSERT INTO exam_milestones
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
    for (const sp of data.studyPlans ?? []) {
      db.runSync(
        `INSERT INTO study_plans
         (id, workspace_id, name, start_date, target_date, study_weekdays, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?);`,
        [sp.id, sp.workspace_id, sp.name, sp.start_date ?? null, sp.target_date, sp.study_weekdays, sp.created_at],
      );
    }

    for (const dn of data.dailyNotes ?? []) {
      db.runSync(
        `INSERT INTO daily_notes
         (id, workspace_id, day_index, date_iso, body, applied_summary, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?);`,
        [dn.id, dn.workspace_id, dn.day_index, dn.date_iso, dn.body, dn.applied_summary ?? null, dn.updated_at],
      );
    }

    for (const ls of data.learningSubtopics ?? []) {
      db.runSync(
        `INSERT INTO learning_subtopics
         (id, workspace_id, syllabus_point_id, title, description, difficulty, priority, est_mins,
          order_index, source_type, original_title, learning_status, completion_pct, mastery_pct,
          practice_target, last_studied_at, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          ls.id,
          ls.workspace_id,
          ls.syllabus_point_id,
          ls.title,
          ls.description,
          ls.difficulty,
          ls.priority,
          ls.est_mins,
          ls.order_index,
          ls.source_type,
          ls.original_title ?? null,
          ls.learning_status,
          ls.completion_pct,
          ls.mastery_pct ?? null,
          ls.practice_target,
          ls.last_studied_at ?? null,
          ls.notes,
          ls.created_at,
          ls.updated_at,
        ],
      );
    }

    for (const lc of data.learningConcepts ?? []) {
      db.runSync(
        `INSERT INTO learning_concepts
         (id, workspace_id, subtopic_id, title, description, est_mins, order_index,
          source_type, original_title, is_done, practice_target, accuracy_pct, notes,
          created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          lc.id,
          lc.workspace_id,
          lc.subtopic_id,
          lc.title,
          lc.description,
          lc.est_mins,
          lc.order_index,
          lc.source_type,
          lc.original_title ?? null,
          lc.is_done,
          lc.practice_target,
          lc.accuracy_pct ?? null,
          lc.notes,
          lc.created_at,
          lc.updated_at,
        ],
      );
    }

    for (const pr of data.practiceRecords ?? []) {
      db.runSync(
        `INSERT INTO practice_records
         (id, workspace_id, syllabus_point_id, subtopic_id, concept_id, source_kind, deck_id,
          questions_attempted, correct_answers, incorrect_answers, time_spent_sec, attempted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          pr.id,
          pr.workspace_id,
          pr.syllabus_point_id ?? null,
          pr.subtopic_id ?? null,
          pr.concept_id ?? null,
          pr.source_kind,
          pr.deck_id ?? null,
          pr.questions_attempted,
          pr.correct_answers,
          pr.incorrect_answers,
          pr.time_spent_sec,
          pr.attempted_at,
        ],
      );
    }

    for (const wc of data.weeklyDayCards ?? []) {
      db.runSync(
        `INSERT INTO weekly_day_cards
         (id, workspace_id, date_iso, position, subject, title, mins, note, topic_id,
          state, pinned, log_block_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          wc.id,
          wc.workspace_id,
          wc.date_iso,
          wc.position,
          wc.subject,
          wc.title,
          wc.mins,
          wc.note ?? null,
          wc.topic_id ?? null,
          wc.state,
          wc.pinned,
          wc.log_block_id ?? null,
          wc.created_at,
          wc.updated_at,
        ],
      );
    }

    for (const cl of data.classLogStates ?? []) {
      db.runSync(
        `INSERT INTO class_log_state (workspace_id, log_kind, payload_json, updated_at)
         VALUES (?, ?, ?, ?);`,
        [cl.workspace_id, cl.log_kind, cl.payload_json, cl.updated_at],
      );
    }

    for (const n of data.nursingInternals) {
      db.runSync(
        `INSERT INTO nursing_internals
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

    for (const cl of data.nursingClinicalLogs) {
      db.runSync(
        `INSERT INTO nursing_clinical_logs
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

    for (const [k, v] of Object.entries(data.userPrefs)) {
      if (USER_PREF_SET.has(k) && typeof v === 'string') {
        db.runSync('INSERT OR REPLACE INTO app_prefs (key, value) VALUES (?, ?);', [k, v]);
      }
    }
  });
}

export interface BackupPreviewSummary {
  exportedAtIso: string;
  schemaVersion: number;
  workspaceCount: number;
  topicCount: number;
  completedBlocksCount: number;
  totalBlocksCount: number;
  drillSessionsCount: number;
  typingSessionsCount: number;
  telemetrySessionsCount: number;
}

/**
 * Pure read-only backup validator returning summary counts for user confirmation
 * before any destructive restore runs.
 */
export function previewBackupPayload(
  rawJson: string,
): { ok: true; preview: BackupPreviewSummary } | { ok: false; error: string } {
  const parsed = parseSqliteBackupJson(rawJson);
  if (!parsed.ok) {
    return { ok: false, error: parsed.message };
  }
  let exportedAtIso = 'Unknown';
  let schemaVersion = 5;
  try {
    const rawObj = JSON.parse(rawJson) as { exportedAt?: unknown; version?: unknown };
    if (typeof rawObj.exportedAt === 'string' && rawObj.exportedAt.length > 0) {
      exportedAtIso = rawObj.exportedAt;
    } else if (typeof rawObj.exportedAt === 'number' && Number.isFinite(rawObj.exportedAt)) {
      exportedAtIso = new Date(rawObj.exportedAt).toISOString();
    }
    if (typeof rawObj.version === 'number' && Number.isFinite(rawObj.version)) {
      schemaVersion = rawObj.version;
    }
  } catch {
    // Already validated by parseSqliteBackupJson
  }
  const d = parsed.data;
  const completedBlocksCount = d.studyBlocks.filter((b) => b.status === 'DONE').length;
  return {
    ok: true,
    preview: {
      exportedAtIso,
      schemaVersion,
      workspaceCount: d.workspaces.length,
      topicCount: d.canonicalTopics.length,
      completedBlocksCount,
      totalBlocksCount: d.studyBlocks.length,
      drillSessionsCount: d.drillSessions.length,
      typingSessionsCount: d.typingSessions.length,
      telemetrySessionsCount: d.telemetrySessions.length,
    },
  };
}
