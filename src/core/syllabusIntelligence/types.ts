// Pure TypeScript types for Syllabus Intelligence & Adaptive Learning System (zero RN / Expo imports).

export type SourceType = 'IMPORTED' | 'GENERATED' | 'MANUAL' | 'MODIFIED';

export type LearningStatus =
  | 'NOT_STARTED'
  | 'LEARNING'
  | 'NEEDS_PRACTICE'
  | 'MASTERED';

export type MasteryBand =
  | 'UNASSESSED'
  | 'NEEDS_PRACTICE'
  | 'DEVELOPING'
  | 'STRONG'
  | 'HIGH_CONFIDENCE';

export type DifficultyLevel = 'EASY' | 'MEDIUM' | 'HARD';
export type PriorityLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export type LearningTaskType =
  | 'CONCEPT_LEARNING'
  | 'EXAMPLE_SOLVING'
  | 'QUESTION_PRACTICE'
  | 'REVISION'
  | 'ASSESSMENT'
  | 'CUSTOM_STUDY';

export type PracticeSourceKind = 'DRILL' | 'MOCK' | 'MANUAL' | 'PRACTICE_TASK';

export type SyllabusFilterMode =
  | 'ALL'
  | 'NOT_STARTED'
  | 'LEARNING'
  | 'NEEDS_PRACTICE'
  | 'MASTERED'
  | 'REVISION_DUE';

export type ImportParseMode = 'STRUCTURED' | 'EXPAND_BROAD';

export interface MasteryThresholds {
  needsPracticeMax: number; // < needsPracticeMax -> Needs Practice (default 70)
  developingMax: number; // needsPracticeMax..developingMax-1 -> Developing (default 85)
  strongMax: number; // developingMax..strongMax-1 -> Strong (default 90), >= strongMax -> High Confidence
  masteryMinAttempts: number; // minimum practiced questions required before Mastered is allowed (default 5)
  masteryAccuracyMin: number; // minimum accuracy % for Mastered (default 85)
}

export const DEFAULT_MASTERY_THRESHOLDS: MasteryThresholds = {
  needsPracticeMax: 70,
  developingMax: 85,
  strongMax: 90,
  masteryMinAttempts: 5,
  masteryAccuracyMin: 85,
};

export interface DbLearningSubtopicRow {
  id: string;
  workspace_id: string;
  syllabus_point_id: string;
  title: string;
  description: string;
  difficulty: DifficultyLevel;
  priority: PriorityLevel;
  est_mins: number;
  order_index: number;
  source_type: SourceType;
  original_title: string | null;
  learning_status: LearningStatus;
  completion_pct: number;
  mastery_pct: number | null;
  practice_target: number;
  last_studied_at: number | null;
  notes: string;
  created_at: number;
  updated_at: number;
}

export interface DbLearningConceptRow {
  id: string;
  workspace_id: string;
  subtopic_id: string;
  title: string;
  description: string;
  est_mins: number;
  order_index: number;
  source_type: SourceType;
  original_title: string | null;
  is_done: number;
  practice_target: number;
  accuracy_pct: number | null;
  notes: string;
  created_at: number;
  updated_at: number;
}

export interface DbPracticeRecordRow {
  id: string;
  workspace_id: string;
  syllabus_point_id: string | null;
  subtopic_id: string | null;
  concept_id: string | null;
  source_kind: PracticeSourceKind;
  deck_id: string | null;
  questions_attempted: number;
  correct_answers: number;
  incorrect_answers: number;
  time_spent_sec: number;
  attempted_at: number;
}

export interface BreakdownConceptDraft {
  id: string;
  title: string;
  originalTitle: string | null;
  estMins: number;
  sourceType: SourceType;
}

export interface BreakdownSubtopicDraft {
  id: string;
  title: string;
  originalTitle: string | null;
  estMins: number;
  difficulty: DifficultyLevel;
  priority: PriorityLevel;
  sourceType: SourceType;
  concepts: BreakdownConceptDraft[];
}

export interface DuplicateIssue {
  kind: 'SUBJECT' | 'TOPIC';
  subjectName: string;
  title: string;
  count: number;
}

export interface AmbiguousIssue {
  subjectName: string;
  title: string;
  reason: string;
}

export interface ImportSummaryStats {
  subjectsCount: number;
  syllabusPointsCount: number;
  detectedSubtopicsCount: number;
  generatedSubtopicsCount: number;
  generatedConceptsCount: number;
  duplicatesCount: number;
  ambiguousCount: number;
}
