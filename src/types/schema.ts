import type { Card } from 'ts-fsrs';

export type StudyDate = `${number}-${string}-${string}`; // Local logical date 'YYYY-MM-DD'
export type WorkspaceMode = 'EXAM_TARGET' | 'OPEN_MASTERY';
export type ThemePreference = 'LIGHT' | 'DARK';
export type SubjectTier = 'T1' | 'T2' | 'T3';
export type CourseFilterTag = 'KEEP' | 'SKIP' | 'SUPPLEMENT';
export type TopicStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'FIRST_PASS_DONE' | 'MASTERED';
export type RecallGrade = 'FRAGILE' | 'FUNCTIONAL' | 'SOLID';

export type FeatureModuleId =
  | 'TYPING_SKILL'
  | 'MOCK_ANALYTICS'
  | 'MISTAKE_NOTEBOOK'
  | 'VOCAB_COUNTER'
  | 'SPACED_137'
  | 'EXAM_TIMER_80M'
  | 'MAINTENANCE_MODE';

export interface CuratedResourceLink {
  title: string;
  url: string;
  kind: 'PYQ' | 'NOTES' | 'PRACTICE' | 'VIDEO' | 'TOOL';
}

export interface CanonicalTopic {
  id: string;
  canonicalKey: string;
  subjectCategory: 'COMP' | 'MATH' | 'REAS' | 'ENG' | 'GK';
  tier: SubjectTier;
  title: string;
  subtopics: string[];
  completedSubtopics?: string[];
  status: TopicStatus;
  confidence: 1 | 2 | 3;
  totalLoggedMinutes: number;
  lastStudiedDate?: StudyDate;
}

export interface ExamTopicBinding {
  id: string;
  profileId: string;
  canonicalTopicId: string;
  sectionId: string;
  unitTitle: string;
  courseFilter: CourseFilterTag;
  tier: SubjectTier;
  estimatedMinutes: number;
  pyqStats?: {
    totalQuestions: number;
    papersAppeared: number;
    totalPapers: number;
    trendNote?: string;
  };
  trend2026?: boolean;
  resources: CuratedResourceLink[];
}

export interface SubjectSection {
  id: string;
  profileId: string;
  name: string;
  shortName: string;
  accentHex: string;
  maxMarks?: number;
  targetMarks?: number;
  floorDailyMinutes: number;
  peakDailyMinutes: number;
  weeklyTargetMinutes?: number;
  primaryResource?: string;
  order: number;
}

export interface MockInventoryBank {
  platformCounts: Record<string, number>; // e.g., { Testbook: 8, Anno: 3, Adda247: 6 }
  reserveFloor: number;
}

export interface WorkspaceProfile {
  id: string;
  name: string;
  shortLabel: string;
  mode: WorkspaceMode;
  templateId:
    | 'JKSSB_JA'
    | 'JK_BANK_BA'
    | 'JKSSB_NT'
    | 'SSC_CGL'
    | 'JKP_SI'
    | 'OPEN_MASTERY'
    | 'CUSTOM';
  createdAtMs: number;
  dayRolloverHour: number;
  startDate: StudyDate;
  targetDate?: StudyDate;
  horizonDays?: number;
  isMaintenanceMode: boolean;
  peakStartDate?: StudyDate;
  dailyMinutes: {
    floor: number;
    peak: number;
    maintenance: number;
    maxCatchUpExtra: number;
  };
  activeTiers: Record<'COMP' | 'MATH' | 'REAS' | 'ENG' | 'GK', SubjectTier[]>;
  mockInventory?: MockInventoryBank;
  examSpec?: {
    totalSelectionMarks: number;
    writtenMaxMarks: number;
    totalQuestions: number;
    durationMinutes: number;
    marksPerCorrect: number;
    negativePerWrong: number;
    wrongAnswerCap: number;
    discardedQuestionRule: 'PRO_RATA' | 'BONUS_ALL';
    categoryCutoffs: Record<string, number>;
    selectedCategory: string;
    attemptOrder: Array<{ sectionId: string; minutes: number; label: string }>;
    mockPlatforms: string[];
  };
  skillSpec?: {
    name: string;
    maxMarks: number;
    durationMinutes: number;
    minQualifyingNetWpm: number;
    minQualifyingAccuracyPct: number;
    formula: 'RELATIVE_TO_TOPPER' | 'QUALIFYING_ONLY';
    referenceTopperWpm: number;
    targetNetWpmRange: [number, number];
  };
  enabledModules: Record<FeatureModuleId, boolean>;
}

export type DaySlotKind =
  | 'PRE_START'
  | 'STUDY_DAY'
  | 'SATURDAY_RETEST'
  | 'SUNDAY_MOCK'
  | 'CONSOLIDATION_SUNDAY'
  | 'TAPER_DAY'
  | 'MAINTENANCE_DAY';

export interface PlanDaySlot {
  date: StudyDate;
  profileId: string;
  weekNumber: number;
  slotKind: DaySlotKind;
  targetMinutes: number;
  wpmTargetRange?: [number, number];
  isGateCheckDay?: boolean;
  notes?: string;
}

export type TaskKind =
  | 'STUDY_TOPIC'
  | 'PC_COMBO_BLOCK'
  | 'CHAPTER_QUIZ'
  | 'SPEED_SECTIONAL'
  | 'FULL_MOCK'
  | 'MOCK_REVIEW'
  | 'BLIND_RETEST'
  | 'TYPING_DRILL'
  | 'REVISION_137'
  | 'VOCAB_IDIOM'
  | 'CATCH_UP_BLOCK';

export type TaskLifecycle = 'PENDING' | 'PARTIAL' | 'COMPLETED' | 'RESCHEDULED' | 'SKIPPED';

export interface DailyTask {
  id: string;
  profileId: string;
  scheduledDate: StudyDate;
  sectionId?: string;
  topicIds: string[];
  kind: TaskKind;
  title: string;
  detail?: string;
  resourceLabel?: string;
  resourceUrl?: string;
  plannedMinutes: number;
  loggedMinutes: number;
  status: TaskLifecycle;
  isAnchored: boolean;
  isCatchUp: boolean;
  originTaskId?: string;
  rescheduleBatchId?: string;
  completedAtMs?: number;
}

export interface RevisionCheckpoint {
  id: string;
  profileId: string;
  canonicalTopicId: string;
  sectionId: string;
  stageIndex: number;
  dueDate: StudyDate;
  intervalDays: number;
  status: 'PENDING' | 'DONE' | 'MERGED';
  completedDate?: StudyDate;
}

export type MistakeReason =
  | 'NEVER_STUDIED'
  | 'CONCEPT_GAP'
  | 'SILLY_MISREAD'
  | 'ELIMINATION_50_50'
  | 'RISKY_3_OPT_OR_BLIND'
  | 'MULTI_STATEMENT_TRAP'
  | 'TIME_PRESSURE';

export interface MistakeEntry {
  id: string;
  profileId: string;
  createdDate: StudyDate;
  sectionId: string;
  canonicalTopicId?: string;
  sourceMockId?: string;
  reason: MistakeReason;
  promptSummary: string;
  correctRuleOrFix: string;
  imageUri?: string;
  inlineWebpBase64?: string;
  saturdayStreak: 0 | 1 | 2;
  status: 'ACTIVE' | 'CLEARED';
  lastRetestedDate?: StudyDate;
  fsrsCard: Card;
}

export interface VocabCard {
  id: string;
  profileId: string;
  kind: 'WORD' | 'IDIOM';
  term: string;
  meaning: string;
  example?: string;
  createdDate: StudyDate;
  fsrsCard: Card;
}

export interface StudySessionLog {
  id: string;
  profileId: string;
  studyDate: StudyDate;
  sectionId?: string;
  taskId?: string;
  canonicalTopicId?: string;
  startedAtMs: number;
  endedAtMs: number;
  durationSeconds: number;
  wasCappedByGuard?: boolean;
}

export interface MockSectionScore {
  sectionId: string;
  totalQuestions: number;
  correct: number;
  wrong: number;
  unattempted: number;
  guessed5050Wrong?: number;
  blindOr3OptWrong?: number;
  misreadWrong?: number;
}

export interface MockAttemptLog {
  id: string;
  profileId: string;
  studyDate: StudyDate;
  kind: 'DIAGNOSTIC' | 'FULL_OMR' | 'SECTIONAL' | 'CHAPTER_QUIZ';
  platform: string;
  title: string;
  durationMinutesUsed: number;
  discardedQuestions: number;
  sections: MockSectionScore[];
  totalCorrect: number;
  totalWrong: number;
  negativeLoss: number;
  rawNetScore: number;
  scaledNetScore: number;
  accuracyPct: number;
  breachedWrongCap: boolean;
  evCleanSimulatedScore: number;
}

export interface TypingRunLog {
  id: string;
  profileId: string;
  studyDate: StudyDate;
  durationMinutes: number;
  grossWpm: number;
  netWpm: number;
  accuracyPct: number;
  keyboardType: 'USB_MEMBRANE_PC' | 'LAPTOP_OTHER';
  qualified: boolean;
  projectedMarksOutOf20: number;
}

export interface DailyVocabCounter {
  words: number;
  idioms: number;
}
