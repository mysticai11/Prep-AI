import { create } from 'zustand';
import { showKuonAlert } from './useDialogStore';
import {
  registerLearningToCanonicalSync,
  useLearningStore,
} from './useLearningStore';
import { useWeeklyStore } from './useWeeklyStore';
import {
  findMatchingCanonicalTitle,
  isMultiPartLectureBlockTitle,
} from '../core/syllabusIntelligence/subtopicSync';
import { buildMaintenanceLoopWeek } from '../core/maintenanceLoop';
import { buildMultiSubjectSchedule } from '../core/syllabusImport/spreadScheduler';
import {
  applyTopicWrapChoice,
  detectWrapDayConflict,
  type TopicWrapChoice,
} from '../core/topicContinuity';
import {
  compileHybridTriExamPlan,
  compileIntelligentPlan,
  type SpreaderTopicInput,
} from '../core/onboarding/intelligentSpreader';
import {
  buildClassTestPlanBlocks,
  isClassTestBlock,
  resumeMainPlanAfterClassTest,
} from '../core/nursing/classTestMode';
import {
  isNursingWorkspaceProfile,
  parseWorkspaceProfile,
  shouldLaunchOnboardingOnStartup,
  type ActiveClassTestMode,
  type ClassTestMainPlanBehavior,
  type ManualDayItem,
  type PersonalRole,
  type TopicLivingState,
  type TopicSizeTier,
  type TriExamEnabledModules,
  type TriExamId,
  type WeeklyStudyMode,
  type WorkspaceProfileConfig,
} from '../core/onboarding/onboardingGuard';
import {
  computeNextRevisionDate,
  normalizeClassTestTitle,
  resolveTopicLivingState,
  type PersonalPlanCard,
} from '../core/planner/personalPlanner';
import {
  DEFAULT_MATHS_HERO_WEEKDAYS,
  MATHS_HERO_TOTAL_CLASSES,
} from '../core/onboarding/hybridPriority';
import {
  getIncTopicsForCleanChapter,
  SEM3_CLEAN_CHAPTERS,
  SEM3_EXAM_STAKES,
} from '../seeds/nursing/sem3CleanChapters';
import {
  LEGACY_TRI_TOPIC_MAP,
  TRI_EXAM_BLUEPRINTS,
  TRI_EXAM_SUBJECTS,
  TRI_EXAM_TOPICS,
} from '../seeds/triExam/triExamSeed';
import {
  applyOverdueRecovery,
  buildRevisionBlocksForTopic,
  computeTodayDayIndex,
  computeTopicProgress,
  parseRevisionOffsets,
  parseStringList,
  type OverdueRecoveryMode,
} from '../core/trustAudit';
import type { StudyDate } from '../types/schema';
import { addDays, diffDays, getCurrentCalendarDate, getLogicalStudyDate } from '../core/time/studyDate';
import {
  buildPartialBlockSplit,
  shiftPendingBlocksByDays,
} from '../core/partialCompletion';
import { EXTRA_TOPIC_MARKER } from '../core/logStudied';
import type { NoteProposalAction } from '../core/dailyNotesEngine';
import { findAffectedWorkspacesForTopicReset } from '../core/resetSafety';
import type { ActiveTimerSnapshot } from '../core/timerEngine';
import {
  computePendingRevisionIdsToDelete,
  parseTickSnapshots,
  popTickSnapshot,
  pushTickSnapshot,
  serializeTickSnapshots,
  TICK_UNDO_PREF_KEY,
} from '../core/tickUndo';
import { computeLiveSyllabusMerge, type LiveSyllabusUpdate } from '../core/liveSync/liveSyncEngine';
import {
  deleteCustomTopicById,
  deleteCustomWorkspaceCascade,
  deleteDailyNoteRow,
  deleteExamMilestoneRow,
  deleteStudyBlockRow,
  deleteStudyBlocksBatch,
  deleteStudyPlanRow,
  eraseAllUserDataInDb,
  insertStudyPlanRow,
  updateStudyPlanRow,
  getPref,
  getThemePref,
  insertDrillSessionRow,
  insertMockAttemptRow,
  insertPyqAttemptItems,
  insertStudyBlockRow,
  insertTelemetryRow,
  insertTypingSessionRow,
  deleteTypingSessionRow,
  insertWorkspaceRow,
  isDatabaseSeeded,
  linkTopicToWorkspace,
  loadFullBackupData,
  loadFullSnapshot,
  applyPhase2HonestySync,
  renameSubjectInDb,
  resetWorkspaceProgressInDb,
  restoreFullSnapshot,
  seedInitialDatabase,
  setPref,
  setWorkspaceVerificationRow,
  syncReferenceCatalog,
  syncReferenceCatalogV4,
  trimPendingCourseClassesAbove,
  unlinkSubjectTopicsFromWorkspace,
  unlinkWorkspaceTopic,
  updateBlackbookItemRow,
  updateCanonicalTopicDetails,
  updateCanonicalTopicDiagnosticBand,
  updateCanonicalTopicRow,
  updateCanonicalTopicSubtopicsDone,
  updateStudyBlockRow,
  updateTopicPriorityOrderRow,
  updateTopicsPriorityOrderBatch,
  updateWorkspaceMetadataRow,
  updateWorkspaceNccAndUrdu,
  updateWorkspaceProfileRow,
  updateWorkspaceRow,
  updateWorkspaceTopicDelta,
  upsertCheatSheetRow,
  upsertCourseClassBatch,
  upsertCourseClassRow,
  upsertCustomCanonicalTopic,
  upsertDailyNoteRow,
  upsertExamMilestoneRow,
  upsertFsrsCardRow,
  upsertNursingClinicalLogBatch,
  upsertNursingClinicalLogRow,
  upsertNursingInternalRow,
  upsertPyqPackAndQuestions,
  upsertStudyBlocksForWorkspace,
  upsertSubjectConfigRow,
  upsertVocabRow,
  type DbAtlasChapterRow,
  type DbBlackbookItemRow,
  type DbCanonicalTopicRow,
  type DbCheatSheetRow,
  type DbCourseClassRow,
  type DbDailyNoteRow,
  type DbDrillSessionRow,
  type DbExamMilestoneRow,
  type DbFsrsCardRow,
  type DbMockAttemptRow,
  type DbNursingClinicalLogRow,
  type DbNursingInternalRow,
  type DbPyqAttemptItemRow,
  type DbPyqPackRow,
  type DbPyqPassageRow,
  type DbPyqQuestionRow,
  type DbStudyBlockRow,
  type DbStudyPlanRow,
  type DbSubjectConfigRow,
  type DbTelemetrySessionRow,
  type DbTypingSessionRow,
  type DbVocabDailyRow,
  type DbWorkspaceRow,
  type DbWorkspaceTopicRow,
  type FullSqliteSnapshot,
} from '../db/repository';
import {
  defaultUserProfile,
  parseUserProfile,
  USER_PROFILE_PREF_KEY,
  type UserProfileData,
} from '../core/profile';
import {
  applyScopedSubtopicsCompletion,
  buildMicroTargetBlocks,
  type SyllabusSearchHit,
} from '../core/syllabusSearchTarget';
import {
  computeTickSessionSync,
  computeUntickSessionSync,
  getBlockPoints,
  inferLegacyBlockPoints,
  reconcilePendingSessionsOnManualPointTick,
} from '../core/pointSync';
import {
  buildPointStudyPlan,
  type PlanPointItem,
} from '../core/studyPlanEngine';
import {
  buildMilestoneStudyPlan,
  removePendingMilestoneBlocks,
  replacePendingMilestoneBlocks,
  type ExamMilestoneKind,
} from '../core/nursing/examSlicer';
import {
  buildNursingAtomicTopicId,
  buildNursingUnitTopicId,
  cleanNursingTopicTitle,
  cleanNursingUnitTitle,
  getNursingSemesterSeed,
  type NursingSemesterNumber,
} from '../seeds/nursing/incBscNursingCurriculum';
import {
  findIncAtomicSeedById,
  findLegacyS3cUnitContext,
  getAtomicIdsForCleanChapterId,
  upgradeLegacyS3cMilestoneIds,
} from '../seeds/nursing/nursingIdBridge';
import { getDatabase } from '../db/database';
import {
  loadWeeklyCardsForWorkspace,
  upsertWeeklyCard,
} from '../db/weeklyPlannerRepository';
import { getClinicalProceduresForSemester } from '../seeds/nursing/incClinicalLogbook';
import { rebuildOfflineSearchIndex, type SearchDocInput } from '../db/searchRepository';
import {
  absorbMissedThisWeek,
  applySevenDayEmergencyPrune,
  buildCourseClassId,
  buildInitialCourseClasses,
  compressDayToTwoHours,
  createBoostTomorrowBlock,
  formatCourseClassTitle,
  getWorkspaceMaxDay,
  reconcileFutureClassBlocks,
  reorderTopicPriorityList,
  rippleBlocksForward,
  scheduleSubjectTopicsDayWise,
  type ManualDayPlanEntry,
} from '../core/schedule';
import {
  cycleMasteryStatus,
  getTop60HighYieldTopicIds,
  projectWorkspaceTopics,
} from '../core/knowledgeGraph';
import { createFsrsMistakeRow, gradeFsrsCard, type RecallGradeKey } from '../core/fsrs';
import {
  buildAutoRebalanceBlocks,
  type CbtAnalysisReport,
  type TopicDiagnosticResult,
} from '../core/diagnosticEngine';
import { buildStarterPyqData, validateImportedPyqPackJson } from '../seeds/pyqPacks/starterPyqPacks';
import { buildV2SeedSnapshot } from '../seeds/v2AcademicSeeds';
import { buildCanonicalGraphV4 } from '../seeds/v4/canonicalGraphV4';
import { compileProgressiveCurriculum } from '../seeds/v4/curriculumCompiler';
import { ATLAS_CHAPTERS_V4 } from '../seeds/v4/atlasSeedV4';
import { BLACKBOOK_ITEMS_V4 } from '../seeds/v4/blackbookSeedV4';
import { buildV4PyqBundle } from '../seeds/v4/pyqBankV4';
import { buildSqliteBackupJson, parseSqliteBackupJson } from '../core/backup/sqliteBackup';
import { useSakugaStore } from './useSakugaStore';
import type { SwissThemeMode } from '../theme/tokens';

interface ExamStoreState {
  hydrated: boolean;
  theme: SwissThemeMode;
  activeWorkspaceId: string;
  selectedDayIndex: number;
  todayDayIndex: number;
  startsInDays: number;
  subjectsViewMode: 'PROGRESS' | 'FULL_SYLLABUS';
  subjectsSegment: 'SYLLABUS' | 'ATLAS' | 'BLACKBOOK' | 'PYQ';
  isTwoHourDay: boolean;
  preTwoHourMins: Record<string, number>;
  lastUndoPush: { blockId: string; prevDay: number } | null;
  toastUndo:
    | { kind: 'PUSH'; blockId: string; prevDay: number }
    | { kind: 'TICK_BLOCK'; blockId: string }
    | { kind: 'TICK_TOPIC'; topicId: string }
    | { kind: 'DELETE_BLOCK'; block: DbStudyBlockRow }
    | { kind: 'REMOVE_PLAN'; plan: DbStudyPlanRow; removedBlocks: DbStudyBlockRow[] }
    | { kind: 'RESPREAD_PLAN'; workspaceId: string; prevBlocks: DbStudyBlockRow[] }
    | { kind: 'CLEAR_UPCOMING'; workspaceId: string; removedBlocks: DbStudyBlockRow[] }
    | {
        kind: 'UNDO_DAILY_NOTE';
        backupJson: string;
        noteId: string;
      }
    | { kind: 'CUSTOM_FN'; undo: () => void }
    | null;
  toastMessage: string | null;

  workspaces: DbWorkspaceRow[];
  canonicalTopics: DbCanonicalTopicRow[];
  workspaceTopics: DbWorkspaceTopicRow[];
  studyBlocks: DbStudyBlockRow[];
  subjectConfigs: DbSubjectConfigRow[];
  courseClasses: DbCourseClassRow[];
  drillSessions: DbDrillSessionRow[];
  examMilestones: DbExamMilestoneRow[];
  nursingInternals: DbNursingInternalRow[];
  nursingClinicalLogs: DbNursingClinicalLogRow[];
  studyPlans: DbStudyPlanRow[];
  dailyNotes: DbDailyNoteRow[];
  vocabDaily: DbVocabDailyRow[];
  cheatSheets: DbCheatSheetRow[];
  fsrsCards: DbFsrsCardRow[];
  mockAttempts: DbMockAttemptRow[];
  typingSessions: DbTypingSessionRow[];
  telemetrySessions: DbTelemetrySessionRow[];
  pyqPacks: DbPyqPackRow[];
  pyqPassages: DbPyqPassageRow[];
  pyqQuestions: DbPyqQuestionRow[];
  pyqAttemptItems: DbPyqAttemptItemRow[];
  atlasChapters: DbAtlasChapterRow[];
  blackbookItems: DbBlackbookItemRow[];
  ifThenCue: string;
  userProfile: UserProfileData;
  activeTimerBanner: ActiveTimerSnapshot | null;
  onboardingCompleted: boolean;
  showSetupWizard: boolean;
  pendingLegacyPointsPromptBlockId: string | null;
  setupWizardCanDismiss: boolean;

  hydrate: () => void;
  refreshActiveTimerBanner: () => void;
  openSetupWizard: () => void;
  dismissSetupWizard: () => void;
  updateWorkspaceProfile: (patch: Partial<WorkspaceProfileConfig>) => void;
  updateUserProfile: (patch: Partial<UserProfileData>) => void;
  createMicroTargetFromSearch: (payload: {
    selections: SyllabusSearchHit[];
    spreadDays: number;
    minsPerItem: number;
    startDayIndex?: number;
  }) => number;
  scheduleUnitMicroPlan: (payload: {
    topicId: string;
    selectedSubtopics: string[] | null;
    spreadDays: number;
    minsPerDay: number;
    startDayIndex?: number;
  }) => number;
  createStudyPlan: (payload: {
    name: string;
    startDateIso?: string;
    targetDateIso: string;
    studyWeekdays: number[];
    minsPerPoint: number;
    points: PlanPointItem[];
    subjectOrder?: 'MIX' | 'SEQUENTIAL';
  }) => { plan: DbStudyPlanRow; blockCount: number };
  changeStudyPlanDate: (
    planId: string,
    newTargetDateIso: string,
    studyWeekdays?: number[],
  ) => void;
  changeStudyPlanDates: (
    planId: string,
    newStartDateIso: string,
    newTargetDateIso: string,
    studyWeekdays?: number[],
  ) => void;
  completePartialBlock: (payload: {
    blockId: string;
    finishedPoints: string[];
    stoppedAtNote?: string | null;
    doneMinsOverride?: number | null;
    targetDayIndex: number;
  }) => { doneBlock: DbStudyBlockRow; continuationBlock: DbStudyBlockRow | null } | null;
  makeBlockNext: (blockId: string) => void;
  takeRestDay: (fromDayIndex?: number) => number;
  saveAndApplyDailyNote: (payload: {
    dayIndex: number;
    dateIso: string;
    body: string;
    actions: NoteProposalAction[];
  }) => { summary: string; note: DbDailyNoteRow };
  carryForwardWeekBlocks: (fromWeek: number, toDayIndex: number) => number;
  removeStudyPlan: (planId: string) => void;
  clearUpcomingAutoSessionsWithBackup: () => number;
  clearUpcomingPlan: () => number;
  removePendingSessionGroup: (blockIds: string[], label: string) => number;
  resetWorkspaceProgress: () => void;
  eraseAllUserData: () => void;
  activateNursingWorkspace: (
    initialSemester?: NursingSemesterNumber,
    toggles?: Partial<
      Pick<
        WorkspaceProfileConfig,
        | 'enableNursingTestSlicer'
        | 'enableNursingPyqVault'
        | 'enableNursingInternals'
        | 'enableNursingClinicalLogbook'
      >
    >,
  ) => void;
  switchNursingSemester: (semester: NursingSemesterNumber) => void;
  createExamMilestone: (payload: {
    title: string;
    kind: ExamMilestoneKind;
    examDate: string;
    unitTopicIds: string[];
    dailyMins: number;
    semester: NursingSemesterNumber;
  }) => DbExamMilestoneRow;
  deleteExamMilestone: (id: string) => void;
  updateExamMilestone: (payload: {
    id: string;
    title: string;
    examDate: string;
    unitTopicIds: string[];
  }) => void;
  archiveExamMilestone: (id: string, done?: boolean) => void;
  spreadMilestoneToPlan: (milestoneId: string) => {
    addedBlocks: number;
    daysRemaining: number;
    paceStatus: 'ON_TRACK' | 'TIGHT' | 'BEHIND';
  };
  startNursingClassTestMode: (payload: {
    milestoneId: string;
    title: string;
    kind: ActiveClassTestMode['kind'];
    testDate: string;
    topicIds: string[];
    dailyMinutes: number;
    switchFromActive?: boolean;
    mainPlanBehavior?: ClassTestMainPlanBehavior;
  }) => { addedBlocks: number; warning: string | null };
  finishNursingClassTestMode: (payload: {
    convertDoneToRevision: boolean;
    cancelNoShift?: boolean;
    lockedDays?: number[];
    testScoreLabel?: string;
  }) => {
    pausedDays: number;
    shiftedMainBlocks: number;
    convertedToRevision: number;
    skippedDone: number;
  };
  upsertNursingInternal: (payload: Omit<DbNursingInternalRow, 'id' | 'workspace_id' | 'updated_at'>) => void;
  updateNursingClinicalLog: (
    procedureId: string,
    patch: Partial<Pick<DbNursingClinicalLogRow, 'skill_lab_done' | 'clinical_done' | 'status' | 'notes'>>,
  ) => void;
  completeOnboardingWizard: (payload: {
    workspaceName: string;
    existingWorkspaceId?: string | null;
    profile: WorkspaceProfileConfig;
    totalDays: number;
    examDateIso?: string | null;
    sourceFilename?: string | null;
    subjects: Array<{
      name: string;
      trackKind: 'PRIMARY' | 'SIDE';
      classMode?: boolean;
      classCount?: number;
      topics: Array<{
        title: string;
        subtopics: string[];
        estHours?: number;
        yieldMarks?: number;
      }>;
    }>;
  }) => { workspaceId: string; totalTopics: number; totalBlocks: number };
  respreadRemainingPlan: (opts: {
    totalDays: number;
    dailyMinutes?: number;
    includeMocks?: boolean;
  }) => { endDay: number; totalBlocks: number };
  activateTriExamHybridWorkspace: (payload: {
    lockedExamIds: TriExamId[];
    examDates: Record<string, string | null>;
    manualExamOrder: TriExamId[];
    mathsHeroEnabled: boolean;
    mathsHeroWeekdays: number[];
    mathsHeroStartClass: number;
    enabledModules: TriExamEnabledModules;
    dailyMinutes: number;
    studyDaysPerWeek: 5 | 6 | 7;
    totalDays: number;
    startDateIso?: string | null;
    selectedTopicIds?: string[] | null;
    weeklyStudyMode?: WeeklyStudyMode;
    subjectWeekdays?: Record<string, number[]>;
    sequentialSubjectOrder?: string[];
    revisionWeekday?: number;
    enableDailyRecap?: boolean;
  }) => {
    workspaceId: string;
    totalTopics: number;
    totalBlocks: number;
    suppressedMathsHeroCount: number;
    preservedDoneCount: number;
  };
  updateWeeklyTimetable: (schedule: {
    weeklyStudyMode: WeeklyStudyMode;
    subjectWeekdays: Record<string, number[]>;
    sequentialSubjectOrder: string[];
    revisionWeekday: number;
    enableDailyRecap: boolean;
    lockedDays?: number[];
  }) => void;
  activatePersonalHisProfile: (payload: {
    displayName?: string;
    examDates: Record<string, string | null>;
    subjectWeekdays: Record<string, number[]>;
    revisionWeekday: number;
  }) => void;
  activatePersonalHerProfile: (payload: {
    displayName?: string;
    nursingSemester: NursingSemesterNumber;
    semesterExamDate: string | null;
  }) => void;
  switchPersonalWorkspace: (targetRole: 'his_competitive' | 'her_nursing') => boolean;
  updatePersonalScheduleConfig: (patch: {
    displayName?: string;
    dailyMinutes?: number;
    examDates?: Record<string, string | null>;
    subjectWeekdays?: Record<string, number[]>;
    revisionWeekday?: number;
    semesterExamDate?: string | null;
    nursingSemester?: NursingSemesterNumber;
    nursingSubjectExamDates?: Record<string, string | null>;
  }) => void;
  setActiveClassTestMode: (mode: ActiveClassTestMode | null) => void;
  setClassesOnlyToday: (enabled: boolean) => void;
  logTopicSessionKeepGoing: (payload: {
    topicId: string;
    mins: number;
    dateIso: string;
    title: string;
    subject: string;
    manualItemId?: string;
    recordCardId?: string;
    skipStudyBlock?: boolean;
  }) => void;
  finishLivingTopic: (payload: {
    topicId: string;
    mins: number;
    isWeak?: boolean;
    dateIso: string;
    title: string;
    subject: string;
    manualItemId?: string;
    recordCardId?: string;
    skipStudyBlock?: boolean;
  }) => void;
  logHabitPracticeSet: (payload: {
    topicId: string;
    mins: number;
    dateIso: string;
    title: string;
    subject: string;
    recordCardId?: string;
    manualItemId?: string;
  }) => void;
  completeSpacedRevision: (payload: {
    topicId: string;
    mins: number;
    clearWeak?: boolean;
    dateIso: string;
    title: string;
    subject: string;
    recordCardId?: string;
  }) => void;
  updateTopicLivingMeta: (payload: {
    topicId: string;
    sizeTier?: TopicSizeTier;
    isWeak?: boolean;
    pinnedUpNext?: boolean;
  }) => void;
  setManualDayOverride: (payload: { dateIso: string; items: ManualDayItem[] }) => void;
  clearManualDayOverride: (dateIso: string) => void;
  toggleLightDay: (dateIso: string) => void;
  swapTodayTopic: (payload: { dateIso: string; topicId: string }) => void;
  setHisActiveBatch: (payload: { topicIds: string[]; targetDays: number }) => void;
  clearHisActiveBatch: () => void;
  toggleTopicInHisBatch: (topicId: string) => void;
  setHerVacationPaused: (paused: boolean) => void;
  togglePersonalCardDone: (payload: { card: PersonalPlanCard; todayIso: string }) => {
    becameDone: boolean;
  };
  logExternalStudyBlock: (payload: {
    id: string;
    title: string;
    subject: string;
    mins: number;
    topicId?: string | null;
    kind?: 'STUDY' | 'REVISION' | 'CUSTOM';
    markTopicDone?: boolean;
    completedAtDateIso?: string | null;
  }) => void;
  removeExternalStudyBlock: (blockId: string) => void;
  reconcileTopicMasteryOnUndo: (topicId: string, hasOtherDoneCardsForTopic: boolean) => void;
  markTopicDoneByIdOrTitle: (topicId: string, titleFallback?: string) => void;
  toggleTopicLearned: (topicId: string) => void;
  saveInlineCustomTopic: (payload: {
    id?: string;
    subject: string;
    unitOrModuleLabel: string;
    title: string;
    note?: string;
    mins?: number;
    courseGuidance?: string;
  }) => DbCanonicalTopicRow | null;
  deleteInlineCustomTopic: (topicId: string) => boolean;
  applyLiveSyllabusUpdates: (updates: readonly LiveSyllabusUpdate[]) => { added: number; refreshed: number };
  showToastWithUndo: (message: string, undoFn?: () => void) => void;
  logRevisionOrMockEntry: (payload: {
    title: string;
    subject: string;
    mins: number;
    dateIso: string;
  }) => void;
  saveSimpleDailyNote: (payload: { id?: string; dateIso: string; body: string; tag?: string | null }) => void;
  deleteSimpleDailyNote: (noteId: string) => void;
  switchPersonalUser: () => void;
  clearToast: () => void;
  setTheme: (mode: SwissThemeMode) => void;
  setIfThenCue: (cue: string) => void;
  setActiveWorkspace: (workspaceId: string) => void;
  setSelectedDayIndex: (dayIndex: number) => void;
  syncTodayDay: (nowMs?: number, resetViewed?: boolean) => void;
  setSubjectsViewMode: (mode: 'PROGRESS' | 'FULL_SYLLABUS') => void;
  setSubjectsSegment: (seg: 'SYLLABUS' | 'ATLAS' | 'BLACKBOOK' | 'PYQ') => void;
  configureSubjectMode: (params: {
    subjectId: string;
    trackingMode: 'topic_based' | 'class_based';
    courseName: string;
    totalClasses: number;
    classesPerDay: number;
  }) => void;
  updateCourseClass: (params: {
    classId: string;
    title?: string;
    notes?: string;
    status?: 'PENDING' | 'DONE';
    revised?: number;
    linkedTopicIds?: string[];
    pdfUri?: string | null;
    pdfPage?: number | null;
  }) => void;
  addCustomTopic: (params: {
    title: string;
    subject: string;
    yieldMarks: number;
    estHours: number;
    subtopics?: string[];
    courseGuidance?: string | null;
    isHighYield?: boolean;
    isDelta?: boolean;
  }) => void;
  updateTopicDetails: (params: {
    topicId: string;
    title: string;
    subject: string;
    yieldMarks: number;
    estHours: number;
    subtopics?: string[];
    courseGuidance?: string | null;
    isHighYield?: boolean;
    isDelta?: boolean;
    skipped?: number;
  }) => void;
  moveTopicPriority: (topicId: string, direction: 'UP' | 'DOWN') => void;
  deleteCustomTopic: (topicId: string) => void;
  addCustomStudyBlock: (params: {
    dayIndex: number;
    subject: string;
    title: string;
    mins: number;
  }) => void;
  updateStudyBlock: (params: {
    blockId: string;
    title: string;
    subject: string;
    mins: number;
    dayIndex: number;
  }) => void;
  deleteStudyBlock: (blockId: string) => void;
  applySubjectDayWisePlan: (params: {
    subject: string;
    entries: ManualDayPlanEntry[];
    startDay: number;
    topicsPerDay: number;
    minsPerBlock: number;
    includeWeekends: boolean;
    replacePendingForSubject: boolean;
  }) => { startDay: number; endDay: number; count: number };
  rebuildSearchIndex: () => void;
  toggleTwoHourDay: () => void;
  toggleBlockDone: (
    blockId: string,
    explicitCoveredPoints?: string[],
  ) => { allDayDone: boolean; dayIndex: number; needsPointsPrompt?: boolean };
  confirmLegacyBlockPoints: (blockId: string, coveredPoints: string[]) => void;
  dismissLegacyPointsPrompt: () => void;
  pushBlockToTomorrow: (blockId: string) => void;
  moveBlockToDay: (blockId: string, targetDayIndex: number, label?: string) => void;
  undoLastPush: () => void;
  undoLastToastAction: () => void;
  absorbWeek: (currentDay: number) => void;
  rippleDates: (currentDay: number) => void;
  rebuildProgressivePlan: () => void;
  stepVocab: (field: 'words' | 'idioms', delta: number) => void;
  setPaceWeeks: (weeks: number) => void;
  setWorkspaceExamDate: (examDate: string | null) => void;
  appendMaintenanceLoopWeek: () => void;
  toggleEmergencyMode: () => void;
  setWorkspaceStartDate: (startDate: string) => void;
  cycleTopicMastery: (topicId: string) => void;
  toggleTopicSubtopicDone: (topicId: string, subtopic: string) => void;
  toggleTopicSkipped: (topicId: string) => void;
  attachTopicPdf: (topicId: string, pdfUri: string, pdfPage: number | null) => void;
  saveCheatSheet: (subjectId: string, markdown: string) => void;
  cycleBlackbookPass: (itemId: string, markReviewed?: boolean) => void;
  addMistakeCard: (params: {
    subject: string;
    bucket: string;
    prompt: string;
    answer: string;
    photoUri?: string | null;
    canonicalTopicId?: string | null;
    isHypercorrection?: boolean;
    trapTag?: string | null;
  }) => void;
  gradeRecallCard: (cardId: string, grade: RecallGradeKey) => void;
  logMockAttempt: (row: DbMockAttemptRow) => void;
  logTypingSession: (row: DbTypingSessionRow) => void;
  deleteTypingSession: (id: string) => void;
  logDrillSession: (row: DbDrillSessionRow) => void;
  logTelemetry: (startedAt: number, endedAt: number, blockId: string | null, completed: boolean) => void;
  createCustomWorkspace: (name: string, subjects?: string[]) => string;
  renameWorkspace: (workspaceId: string, name: string) => void;
  deleteCustomWorkspace: (workspaceId: string) => void;
  addSubjectToWorkspace: (subjectName: string) => void;
  renameSubjectInWorkspace: (oldName: string, newName: string) => void;
  removeSubjectFromWorkspace: (subjectName: string) => void;
  addTopicToDay: (params: { dayIndex: number; topicId: string; mins?: number }) => void;
  logStudiedTopic: (params: {
    dayIndex?: number;
    existingTopicId?: string | null;
    title: string;
    subject: string;
    mins: number;
    selectedSubtopics?: string[];
    queueRevisions?: boolean;
  }) => { topicId: string; isExtra: boolean; revisionsAdded: number };
  addSubtopicToTopic: (topicId: string, subtopic: string) => void;
  removeSubtopicFromTopic: (topicId: string, subtopic: string) => void;
  importCustomSyllabus: (params: {
    mode: 'NEW' | 'APPEND';
    workspaceName: string;
    sourceFilename?: string | null;
    subjects: Array<{
      name: string;
      classMode?: boolean;
      classCount?: number;
      topics: Array<{ title: string; subtopics: string[]; estHours?: number }>;
    }>;
    spreadPlan?: {
      enabled: boolean;
      startDay: number;
      topicsPerDay: number;
      minsPerTopic: number;
      includeWeekends: boolean;
    };
  }) => { workspaceId: string; topicCount: number; subjectCount: number; topicIdBySubjectAndTitle?: Map<string, string> };
  replaceWorkspaceStudyBlocks: (workspaceId: string, nextBlocks: DbStudyBlockRow[]) => void;
  applyTopicWrap: (blockId: string, choice: TopicWrapChoice) => void;
  realignPlanOneTopicPerSubject: (subjectsPerDay?: number) => {
    keptDone: number;
    keptLocked: number;
    keptRevisions: number;
    scheduled: number;
    endDay: number;
  };
  scheduleSyllabusAcrossDays: (params: {
    startDay: number;
    topicsPerDay: number;
    minsPerTopic: number;
    includeWeekends: boolean;
    subjectFilter?: string | null;
  }) => { startDay: number; endDay: number; count: number };
  verifyAndLockWorkspace: (sourceNote?: string | null) => void;
  unlockWorkspaceDraft: () => void;
  recoverOverdueBlocks: (mode: OverdueRecoveryMode) => { movedCount: number };
  scheduleUnscheduledTopics: () => { addedCount: number };
  reorderTopicPriority: (topicId: string, direction: 'UP' | 'DOWN') => void;
  rebuildPendingInSyllabusOrder: (opts?: {
    startDay?: number;
    topicsPerDay?: number;
    minsPerTopic?: number;
    includeWeekends?: boolean;
  }) => { startDay: number; endDay: number; count: number };
  boostTomorrow: (subject: string, title: string, currentDay: number) => void;
  completeCbtDiagnosticAttempt: (attemptId: string, report: CbtAnalysisReport) => void;
  applyDiagnosticAutoRebalance: (topicDiagnostics: TopicDiagnosticResult[]) => void;
  importPyqPackJson: (raw: string) => { ok: boolean; message: string };
  setWorkspaceNccBonus: (bonus: number) => void;
  toggleUrduPaper2: () => void;
  exportBackupJson: () => string;
  importBackupJson: (raw: string) => { ok: boolean; message: string };
}

/**
 * Idempotently seeds or refreshes official INC B.Sc. Nursing units for a semester.
 * Always preserves user-ticked subtopics, mastery status, and customized rows.
 */
function syncNursingSemesterToDb(
  wsId: string,
  semester: NursingSemesterNumber,
  existingTopics: readonly DbCanonicalTopicRow[],
): void {
  const semSeed = getNursingSemesterSeed(semester);
  const byId = new Map(existingTopics.map((t) => [t.id, t]));
  let priority = semester * 100;

  for (const course of semSeed.courses) {
    for (const unit of course.units) {
      // Backwards-compatibility: hide legacy monolithic unit row & inherit completed state
      const legacyUnitId = buildNursingUnitTopicId(semester, course.courseCode, unit.unitNumber);
      const legacyPrev = byId.get(legacyUnitId);
      const legacyDoneSet = new Set(
        legacyPrev ? parseStringList(legacyPrev.subtopics_done_json) : [],
      );
      const legacyWholeDone = legacyPrev?.mastery_status === 'SOLID';
      if (legacyPrev && legacyPrev.skipped === 0) {
        updateCanonicalTopicDetails({
          ...legacyPrev,
          skipped: 1,
        });
      }

      const rawTopics = unit.topics.length > 0 ? unit.topics : [unit.title];
      const minsPerTopic = Math.max(
        30,
        Math.min(60, Math.round(((unit.hours * 60) / 4) / rawTopics.length)),
      );
      const estHoursPerTopic = Math.round((minsPerTopic / 60) * 100) / 100;
      const unitHeaderLabel = `Unit ${unit.unitNumber} · ${cleanNursingUnitTitle(unit.title)}`;

      for (let tIdx = 0; tIdx < rawTopics.length; tIdx++) {
        const rawName = rawTopics[tIdx].trim();
        const topicId = buildNursingAtomicTopicId(
          semester,
          course.courseCode,
          unit.unitNumber,
          tIdx + 1,
        );
        const prev = byId.get(topicId);
        const nextTitle = cleanNursingTopicTitle(rawName);
        const nextTrap = course.mandatoryModule ? `Mandatory: ${course.mandatoryModule}` : null;
        const nextGuidance = course.paperBlueprintLabel;
        const inheritedDone = legacyWholeDone || legacyDoneSet.has(rawName);

        if (!prev) {
          upsertCustomCanonicalTopic(
            {
              id: topicId,
              title: nextTitle,
              subject: course.shortLabel,
              yield_marks: Math.max(1, Math.round(unit.hours / rawTopics.length)),
              est_hours: estHoursPerTopic,
              mastery_status: inheritedDone ? 'SOLID' : 'TODO',
              skipped: 0,
              pdf_uri: null,
              pdf_page: null,
              subtopics_json: '[]',
              subtopics_done_json: '[]',
              pyq_frequency_label: unitHeaderLabel,
              trap_2026_note: nextTrap,
              course_guidance: nextGuidance,
              is_custom: 1,
              is_customized: 0,
              is_high_yield: unit.hours >= 10 ? 1 : 0,
              priority_order: priority,
            },
            wsId,
            0,
            1,
          );
        } else {
          linkTopicToWorkspace(wsId, topicId, 0, 1);
          if (prev.is_customized !== 1) {
            updateCanonicalTopicDetails({
              ...prev,
              title: nextTitle,
              subject: course.shortLabel,
              est_hours: estHoursPerTopic,
              pyq_frequency_label: unitHeaderLabel,
              trap_2026_note: nextTrap,
              course_guidance: nextGuidance,
              is_high_yield: unit.hours >= 10 ? 1 : 0,
              priority_order: priority,
              mastery_status:
                prev.mastery_status === 'SOLID' || inheritedDone
                  ? 'SOLID'
                  : prev.mastery_status,
            });
          }
        }
        priority += 1;
      }
    }
  }
}

function syncV16CurriculaIfNeeded(): void {
  // Idempotent v16 Master Syllabus (120 un-mashed atomic topics) in-place sync for competitive installs.
  if (getPref('v16_master_syllabus_sync_v2', '0') !== '1') {
    const preSnapV16 = loadFullSnapshot();
    const curatedIds = new Set(TRI_EXAM_TOPICS.map((tp) => tp.id));
    const curatedByNormTitle = new Map(
      TRI_EXAM_TOPICS.map((tp) => [tp.title.trim().toLowerCase(), tp.id]),
    );
    const topicById = new Map(preSnapV16.canonicalTopics.map((ct) => [ct.id, ct]));

    for (const ws of preSnapV16.workspaces) {
      const prof = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
      if (prof.personalRole !== 'his_competitive' && ws.id !== 'tri_exam_hybrid') {
        continue;
      }
      const wsLinks = preSnapV16.workspaceTopics.filter((wt) => wt.workspace_id === ws.id);
      const carriedSolidIds = new Set<string>();
      for (const wt of wsLinks) {
        const ct = topicById.get(wt.topic_id);
        if (!ct || ct.mastery_status !== 'SOLID') continue;
        if (curatedIds.has(ct.id)) {
          carriedSolidIds.add(ct.id);
        }
        const mapped = LEGACY_TRI_TOPIC_MAP[ct.id];
        if (mapped) {
          for (const mId of mapped) carriedSolidIds.add(mId);
        }
        const byTitle = curatedByNormTitle.get(ct.title.trim().toLowerCase());
        if (byTitle) carriedSolidIds.add(byTitle);
      }

      let order = 1;
      for (const tp of TRI_EXAM_TOPICS) {
        const existing = topicById.get(tp.id);
        if (!existing) {
          const carriedDone = carriedSolidIds.has(tp.id);
          const row: DbCanonicalTopicRow = {
            id: tp.id,
            title: tp.title,
            subject: tp.subject,
            yield_marks: tp.yieldMarks,
            est_hours: tp.estHours,
            mastery_status: carriedDone ? 'SOLID' : 'TODO',
            skipped: 0,
            pdf_uri: null,
            pdf_page: null,
            subtopics_json: JSON.stringify(tp.subtopics),
            subtopics_done_json: carriedDone ? JSON.stringify(tp.subtopics) : '[]',
            pyq_frequency_label: tp.moduleLabel,
            trap_2026_note: tp.beyondSyllabusNote,
            course_guidance: tp.sourceLabel,
            is_custom: 0,
            is_customized: 0,
            is_high_yield: tp.tier === 1 ? 1 : 0,
            priority_order: order,
          };
          upsertCustomCanonicalTopic(row, ws.id, 0, tp.tier === 1 ? 2 : 1);
          topicById.set(row.id, row);
        } else {
          if (existing.is_customized !== 1) {
            updateCanonicalTopicDetails({
              ...existing,
              title: tp.title,
              pyq_frequency_label: tp.moduleLabel,
              trap_2026_note: tp.beyondSyllabusNote,
            });
          }
          linkTopicToWorkspace(ws.id, tp.id, 0, tp.tier === 1 ? 2 : 1);
        }
        order += 1;
      }

      for (const wt of wsLinks) {
        if (wt.topic_id.startsWith('tri_') && !curatedIds.has(wt.topic_id)) {
          const ct = topicById.get(wt.topic_id);
          if (ct?.is_custom !== 1) {
            unlinkWorkspaceTopic(ws.id, wt.topic_id);
          }
        }
      }
    }
    setPref('v16_master_syllabus_sync_v1', '1');
    setPref('v16_master_syllabus_sync_v2', '1');
  }

  // Idempotent v16 clean Sem 3 Nursing chapters sync (all 37 official INC units mapped 1:1)
  // AND ensure all official verbatim INC atomic topic rows exist in canonical_topics for Her's full one-page syllabus.
  if (getPref('v16_her_clean_sem3_v2', '0') !== '1') {
    const preSnapHer = loadFullSnapshot();
    const herWs = preSnapHer.workspaces.find((w) => w.id === 'bsc_nursing_inc');
    if (herWs) {
      const prof = parseWorkspaceProfile(herWs.profile_json, herWs.typing_benchmark_wpm);
      syncNursingSemesterToDb(herWs.id, (prof.nursingSemester ?? 3) as NursingSemesterNumber, preSnapHer.canonicalTopics);
      const stakeByCode = new Map(SEM3_EXAM_STAKES.map((st) => [st.courseCode, st]));
      const topicById = new Map(preSnapHer.canonicalTopics.map((ct) => [ct.id, ct]));
      let order = 1;
      for (const ch of SEM3_CLEAN_CHAPTERS) {
        const stake = stakeByCode.get(ch.courseCode);
        const incTopics = getIncTopicsForCleanChapter(ch);
        const existing = topicById.get(ch.id);
        if (!existing) {
          const row: DbCanonicalTopicRow = {
            id: ch.id,
            title: ch.title,
            subject: ch.subjectShort,
            yield_marks: 1,
            est_hours: ch.defaultMins / 60,
            mastery_status: 'TODO',
            skipped: 0,
            pdf_uri: null,
            pdf_page: null,
            subtopics_json: JSON.stringify(incTopics),
            subtopics_done_json: '[]',
            pyq_frequency_label: ch.unitLabel,
            trap_2026_note: stake?.stakeDetail ?? null,
            course_guidance: ch.courseCode,
            is_custom: 0,
            is_customized: 0,
            is_high_yield: stake?.stakePill === '75M Univ' ? 1 : 0,
            priority_order: order,
          };
          upsertCustomCanonicalTopic(row, herWs.id, 0, stake?.stakePill === '75M Univ' ? 2 : 1);
          topicById.set(row.id, row);
        } else {
          if (existing.is_customized !== 1) {
            updateCanonicalTopicDetails({
              ...existing,
              title: ch.title,
              pyq_frequency_label: ch.unitLabel,
              trap_2026_note: stake?.stakeDetail ?? null,
              subtopics_json: JSON.stringify(incTopics),
            });
          }
          linkTopicToWorkspace(herWs.id, ch.id, 0, stake?.stakePill === '75M Univ' ? 2 : 1);
        }
        order += 1;
      }
    }
    setPref('v16_her_clean_sem3_v1', '1');
    setPref('v16_her_clean_sem3_v2', '1');
  }

  // Idempotent v16 upgrade: migrate legacy s3c_* Class Tests & SOLID checkmarks onto official inc_s3_* atomic IDs
  // and enrich existing s3c_* weekly card notes with `Unit X · Clean Title` context (zero history loss).
  if (getPref('v16_her_atomic_upgrade_v1', '0') !== '1') {
    const snapUp = loadFullSnapshot();
    const herWs = snapUp.workspaces.find((w) => w.id === 'bsc_nursing_inc');
    if (herWs) {
      const topicById = new Map(snapUp.canonicalTopics.map((ct) => [ct.id, ct]));
      // 1. Propagate SOLID mastery from any ticked s3c_* chapter to its mapped official inc_s3_* atomic points.
      for (const ct of snapUp.canonicalTopics) {
        if (!ct.id.startsWith('s3c_') || ct.mastery_status !== 'SOLID') continue;
        const atomics = getAtomicIdsForCleanChapterId(ct.id);
        for (const aId of atomics) {
          const existing = topicById.get(aId);
          if (existing && existing.mastery_status !== 'SOLID') {
            const subs = parseStringList(existing.subtopics_json);
            const updated: DbCanonicalTopicRow = {
              ...existing,
              mastery_status: 'SOLID',
              subtopics_done_json: JSON.stringify(subs),
            };
            updateCanonicalTopicRow(updated);
            updateCanonicalTopicSubtopicsDone(updated.id, subs);
            topicById.set(updated.id, updated);
          }
        }
      }
      // 2. Expand legacy s3c_* exam_milestones (Class Tests) to official inc_s3_* atomic IDs.
      for (const ms of snapUp.examMilestones ?? []) {
        if (ms.workspace_id !== herWs.id) continue;
        let ids: string[] = [];
        try {
          const parsed = JSON.parse(ms.unit_topic_ids_json);
          if (Array.isArray(parsed)) ids = parsed.filter((x): x is string => typeof x === 'string');
        } catch {
          ids = [];
        }
        const up = upgradeLegacyS3cMilestoneIds(ids);
        if (up.changed) {
          upsertExamMilestoneRow({
            ...ms,
            unit_topic_ids_json: JSON.stringify(up.nextIds),
          });
        }
      }
      // 3. Enrich existing weekly_day_cards missing unit note context (preserves state & log_block_id).
      const db = getDatabase();
      const wsCards = loadWeeklyCardsForWorkspace(db, herWs.id);
      for (const card of wsCards) {
        if (card.note && card.note.trim().length > 0) continue;
        if (!card.topicId) continue;
        const ctx = findLegacyS3cUnitContext(card.topicId);
        if (ctx) {
          upsertWeeklyCard(db, { ...card, note: ctx });
        }
      }
    }
    setPref('v16_her_atomic_upgrade_v1', '1');
  }
}

export const useExamStore = create<ExamStoreState>((set, get) => ({
  hydrated: false,
  theme: 'LIGHT',
  activeWorkspaceId: 'jkssb',
  selectedDayIndex: 1,
  todayDayIndex: 1,
  startsInDays: 0,
  subjectsViewMode: 'PROGRESS',
  subjectsSegment: 'SYLLABUS',
  isTwoHourDay: false,
  preTwoHourMins: {},
  lastUndoPush: null,
  toastUndo: null,
  toastMessage: null,
  activeTimerBanner: null,

  workspaces: [],
  canonicalTopics: [],
  workspaceTopics: [],
  studyBlocks: [],
  subjectConfigs: [],
  courseClasses: [],
  drillSessions: [],
  examMilestones: [],
  nursingInternals: [],
  nursingClinicalLogs: [],
  studyPlans: [],
  dailyNotes: [],
  vocabDaily: [],
  cheatSheets: [],
  fsrsCards: [],
  mockAttempts: [],
  typingSessions: [],
  telemetrySessions: [],
  pyqPacks: [],
  pyqPassages: [],
  pyqQuestions: [],
  pyqAttemptItems: [],
  atlasChapters: [],
  blackbookItems: [],
  ifThenCue: 'Start with 5 minutes as soon as you sit down.',
  userProfile: defaultUserProfile(),
  onboardingCompleted: false,
  showSetupWizard: false,
  pendingLegacyPointsPromptBlockId: null,
  setupWizardCanDismiss: true,

  hydrate: () => {
    if (get().hydrated) return;
    registerLearningToCanonicalSync((wsId, topicId, subTitle, isDone) => {
      const state = get();
      if (state.activeWorkspaceId !== wsId) return;
      const topic = state.canonicalTopics.find((ct) => ct.id === topicId);
      if (!topic) return;
      const canonicalSubs = parseStringList(topic.subtopics_json);
      const matched = findMatchingCanonicalTitle(subTitle, canonicalSubs);
      if (!matched) return;
      const alreadyDone = parseStringList(topic.subtopics_done_json).includes(matched);
      if (alreadyDone !== isDone) {
        state.toggleTopicSubtopicDone(topicId, matched);
      }
    });
    const seed = buildV2SeedSnapshot();
    const pyqStarter = buildStarterPyqData();
    const v4Graph = buildCanonicalGraphV4();
    const v4Pyq = buildV4PyqBundle();

    if (!isDatabaseSeeded()) {
      seedInitialDatabase({ ...seed, pyqPacks: pyqStarter.packs, pyqQuestions: pyqStarter.questions });
    } else {
      syncReferenceCatalog(seed, pyqStarter.packs, pyqStarter.questions);
    }

    // Sync v4 monumental vault idempotently (preserves user mastery, PDFs, DONE blocks & Blackbook passes)
    syncReferenceCatalogV4({
      canonicalTopics: v4Graph.canonicalTopics,
      workspaceTopics: v4Graph.workspaceTopics,
      pyqPacks: v4Pyq.packs,
      pyqPassages: v4Pyq.passages,
      pyqQuestions: v4Pyq.questions,
      atlasChapters: ATLAS_CHAPTERS_V4,
      blackbookItems: BLACKBOOK_ITEMS_V4,
    });

    // One-time Phase 2 content honesty sync for existing installs (preserves user progress & customizations)
    if (getPref('phase2_honesty_sync_v1', '0') !== '1') {
      applyPhase2HonestySync();
      setPref('phase2_honesty_sync_v1', '1');
    }

    // Non-destructive 3-level clean titles + moduleLabel refresh (preserves 100% of progress)
    if (getPref('polish_3level_titles_v1', '0') !== '1') {
      const preCleanSnap = loadFullSnapshot();
      const triById = new Map(TRI_EXAM_TOPICS.map((tp) => [tp.id, tp]));
      for (const ct of preCleanSnap.canonicalTopics) {
        if (ct.is_customized === 1) continue;
        const tri = triById.get(ct.id);
        if (tri) {
          if (ct.title !== tri.title || ct.pyq_frequency_label !== tri.moduleLabel) {
            updateCanonicalTopicDetails({
              ...ct,
              title: tri.title,
              pyq_frequency_label: tri.moduleLabel,
            });
          }
        } else if (/^inc_s\d+_.*_t\d+$/.test(ct.id)) {
          const nextTitle = cleanNursingTopicTitle(ct.title);
          const nextUnit = ct.pyq_frequency_label
            ? ct.pyq_frequency_label
                .replace(/^Unit\s*(\d+)\s*—\s*/i, 'Unit $1 · ')
                .replace(/\(\s*\+\s*[^)]*module[^)]*\)/gi, '')
                .replace(/\s{2,}/g, ' ')
                .trim()
            : ct.pyq_frequency_label;
          if (nextTitle !== ct.title || nextUnit !== ct.pyq_frequency_label) {
            updateCanonicalTopicDetails({
              ...ct,
              title: nextTitle,
              pyq_frequency_label: nextUnit,
            });
          }
        }
      }
      setPref('polish_3level_titles_v1', '1');
    }

    // One-time Smart Merge upgrade to Progressive 60–120d Curriculum (keeps every DONE block!)
    const compiledFlag = getPref('v4_progressive_compiled', '0');
    if (compiledFlag !== '1') {
      const preSnap = loadFullSnapshot();
      for (const ws of preSnap.workspaces) {
        const merged = compileProgressiveCurriculum({
          workspace: ws,
          canonicalTopics: preSnap.canonicalTopics,
          workspaceTopics: preSnap.workspaceTopics,
          existingBlocks: preSnap.studyBlocks,
          preserveDone: true,
          startFromDay: 1,
        });
        upsertStudyBlocksForWorkspace(ws.id, merged);
      }
      setPref('v4_progressive_compiled', '1');
    }

    // One-time Kuon v4.2 Maths Hero Class-Based default seeding (blank titles, 0 fake completions)
    const mathsHeroFlag = getPref('v42_maths_hero_seeded', '0');
    if (mathsHeroFlag !== '1') {
      const preSnap = loadFullSnapshot();
      const existingCfgMap = new Set(
        (preSnap.subjectConfigs ?? []).map((c) => `${c.workspace_id}::${c.subject_id}`),
      );
      for (const ws of preSnap.workspaces) {
        let subs: string[] = [];
        try {
          subs = JSON.parse(ws.subjects_json);
        } catch {
          subs = [];
        }
        const mathsSub = subs.find((s) => s === 'Maths');
        if (!mathsSub) continue;
        const key = `${ws.id}::${mathsSub}`;
        if (!existingCfgMap.has(key)) {
          const cfg: DbSubjectConfigRow = {
            workspace_id: ws.id,
            subject_id: mathsSub,
            tracking_mode: 'class_based',
            course_name: 'Maths Hero',
            total_classes: 90,
            classes_per_day: 1,
          };
          upsertSubjectConfigRow(cfg);
          const clsRows = buildInitialCourseClasses(cfg, preSnap.courseClasses ?? []);
          upsertCourseClassBatch(clsRows);
          const wsBlocks = preSnap.studyBlocks.filter((b) => b.workspace_id === ws.id);
          const totalDays = getWorkspaceMaxDay(wsBlocks, ws);
          const nextBlocks = reconcileFutureClassBlocks({
            allBlocks: wsBlocks,
            config: cfg,
            classes: clsRows,
            startFromDay: 1,
            totalDays,
            isDated: ws.is_dated === 1,
            taperDays: ws.taper_days ?? 10,
          });
          upsertStudyBlocksForWorkspace(ws.id, nextBlocks);
        }
      }
      setPref('v42_maths_hero_seeded', '1');
    }

    // One-time Kuon v4.3 clean plain-English block title refresh (preserves DONE & custom blocks!)
    const cleanTitlesFlag = getPref('v43_clean_block_titles', '0');
    if (cleanTitlesFlag !== '1') {
      const preSnap = loadFullSnapshot();
      for (const ws of preSnap.workspaces) {
        const merged = compileProgressiveCurriculum({
          workspace: ws,
          canonicalTopics: preSnap.canonicalTopics,
          workspaceTopics: preSnap.workspaceTopics,
          existingBlocks: preSnap.studyBlocks,
          preserveDone: true,
          startFromDay: 1,
          subjectConfigs: preSnap.subjectConfigs ?? [],
          courseClasses: preSnap.courseClasses ?? [],
        });
        upsertStudyBlocksForWorkspace(ws.id, merged);
      }
      setPref('v43_clean_block_titles', '1');
    }

    // One-time Kuon v7.2 verbatim INC Gazette B.Sc. Nursing refresh (preserves all ticked subtopics & mastery!)
    if (getPref('v72_inc_verbatim_synced', '0') !== '1') {
      const preSnapN = loadFullSnapshot();
      const nWs = preSnapN.workspaces.find((w) => w.id === 'bsc_nursing_inc');
      if (nWs) {
        const nProf = parseWorkspaceProfile(nWs.profile_json, nWs.typing_benchmark_wpm);
        const nSem = (nProf.nursingSemester ?? 3) as NursingSemesterNumber;
        syncNursingSemesterToDb(nWs.id, nSem, preSnapN.canonicalTopics);
      }
      setPref('v72_inc_verbatim_synced', '1');
    }

    // Idempotent v16 Master Syllabus (100 curated topics) + Her clean Sem 3 (all 37 official INC units) sync.
    syncV16CurriculaIfNeeded();

    const snap = loadFullSnapshot();

    const theme = getThemePref();
    const activeWorkspaceId = getPref('active_workspace', snap.workspaces[0]?.id ?? 'jkssb');
    const activeWs = snap.workspaces.find((w) => w.id === activeWorkspaceId) ?? snap.workspaces[0];
    const todayInfo = computeTodayDayIndex(activeWs?.start_date, getLogicalStudyDate(Date.now()));
    const selectedDayIndex = todayInfo.todayDay;
    setPref('selected_day', String(selectedDayIndex));
    const ifThenCue = getPref('if_then_cue', 'Start with 5 minutes as soon as you sit down.');
    const userProfile = parseUserProfile(getPref(USER_PROFILE_PREF_KEY, ''));
    let activeTimerBanner: ActiveTimerSnapshot | null = null;
    try {
      const rawTimer = getPref('active_timer_json', '');
      if (rawTimer) {
        const parsed = JSON.parse(rawTimer) as ActiveTimerSnapshot;
        if (parsed && (parsed.running || parsed.accumulatedSec > 0)) {
          activeTimerBanner = parsed;
        }
      }
    } catch {
      activeTimerBanner = null;
    }
    const onboardingPref = getPref('onboarding_completed', '0');
    const shouldLaunch = shouldLaunchOnboardingOnStartup({
      onboardingCompletedPref: onboardingPref,
      studyBlocks: snap.studyBlocks,
      telemetrySessions: snap.telemetrySessions,
      drillSessions: snap.drillSessions ?? [],
      typingSessions: snap.typingSessions,
      mockAttempts: snap.mockAttempts,
      workspaces: snap.workspaces,
    });
    if (!shouldLaunch && onboardingPref !== '1') {
      setPref('onboarding_completed', '1');
    }

    set({
      hydrated: true,
      theme,
      activeWorkspaceId,
      selectedDayIndex,
      todayDayIndex: todayInfo.todayDay,
      startsInDays: todayInfo.startsInDays,
      ifThenCue,
      userProfile,
      activeTimerBanner,
      onboardingCompleted: !shouldLaunch,
      showSetupWizard: shouldLaunch,
      setupWizardCanDismiss: true,
      ...snap,
      pyqPacks: snap.pyqPacks ?? [],
      pyqPassages: snap.pyqPassages ?? [],
      pyqQuestions: snap.pyqQuestions ?? [],
      pyqAttemptItems: snap.pyqAttemptItems ?? [],
      atlasChapters: snap.atlasChapters ?? [],
      blackbookItems: snap.blackbookItems ?? [],
      subjectConfigs: snap.subjectConfigs ?? [],
      courseClasses: snap.courseClasses ?? [],
      drillSessions: snap.drillSessions ?? [],
      examMilestones: snap.examMilestones ?? [],
      nursingInternals: snap.nursingInternals ?? [],
      nursingClinicalLogs: snap.nursingClinicalLogs ?? [],
      dailyNotes: snap.dailyNotes ?? [],
    });
  },

  openSetupWizard: () => set({ showSetupWizard: true, setupWizardCanDismiss: true }),

  dismissSetupWizard: () => {
    setPref('onboarding_completed', '1');
    set({ showSetupWizard: false, onboardingCompleted: true });
  },

  updateUserProfile: (patch) => {
    const next: UserProfileData = { ...get().userProfile, ...patch };
    setPref(USER_PROFILE_PREF_KEY, JSON.stringify(next));
    set({ userProfile: next });
  },

  createMicroTargetFromSearch: (payload) => {
    const s = get();
    const startDay = payload.startDayIndex ?? s.todayDayIndex;
    const drafts = buildMicroTargetBlocks({
      selections: payload.selections,
      startDayIndex: startDay,
      spreadDays: payload.spreadDays,
      minsPerItem: payload.minsPerItem,
    });
    if (drafts.length === 0) return 0;
    const now = Date.now();
    const rows: DbStudyBlockRow[] = drafts.map((d, i) => ({
      id: `tgt_${now}_${i}_${Math.random().toString(36).slice(2, 5)}`,
      workspace_id: s.activeWorkspaceId,
      day_index: d.dayIndex,
      topic_id: d.topicId,
      title: d.title,
      subject: d.subject,
      mins: d.mins,
      status: 'PENDING',
      completed_at: null,
      pushed_from_day: null,
      block_kind: d.blockKind,
      track_kind: 'PRIMARY',
      is_custom: 1,
      target_subtopics_json:
        d.targetSubtopics && d.targetSubtopics.length > 0
          ? JSON.stringify(d.targetSubtopics)
          : null,
      points_json:
        d.targetSubtopics && d.targetSubtopics.length > 0
          ? JSON.stringify(d.targetSubtopics)
          : null,
    }));
    for (const r of rows) insertStudyBlockRow(r);
    set({
      studyBlocks: [...s.studyBlocks, ...rows],
      toastMessage:
        payload.spreadDays <= 1
          ? `Added ${rows.length} target item${rows.length === 1 ? '' : 's'} to Today.`
          : `Spread ${rows.length} target blocks across ${payload.spreadDays} days.`,
    });
    return rows.length;
  },

  scheduleUnitMicroPlan: (payload) => {
    const s = get();
    const topic = s.canonicalTopics.find((ct) => ct.id === payload.topicId);
    if (!topic) return 0;
    const allSubs = parseStringList(topic.subtopics_json);
    const doneSubs = new Set(parseStringList(topic.subtopics_done_json));
    const remaining = allSubs.filter((sub) => !doneSubs.has(sub));

    let selections: SyllabusSearchHit[];
    if (payload.selectedSubtopics && payload.selectedSubtopics.length > 0) {
      selections = payload.selectedSubtopics.map((sub, idx) => ({
        key: `s_${topic.id}_${idx}`,
        kind: 'SUBTOPIC' as const,
        topicId: topic.id,
        subject: topic.subject,
        topicTitle: topic.title,
        subtopic: sub,
        isDone: doneSubs.has(sub),
        estHours: Math.max(0.5, topic.est_hours / Math.max(1, allSubs.length)),
      }));
    } else {
      selections = [
        {
          key: `t_${topic.id}`,
          kind: 'TOPIC' as const,
          topicId: topic.id,
          subject: topic.subject,
          topicTitle: topic.title,
          remainingSubtopics: remaining.length > 0 ? remaining : allSubs,
          isDone: remaining.length === 0 && allSubs.length > 0,
          estHours: topic.est_hours,
        },
      ];
    }

    return get().createMicroTargetFromSearch({
      selections,
      spreadDays: payload.spreadDays,
      minsPerItem: payload.minsPerDay,
      startDayIndex: payload.startDayIndex ?? s.todayDayIndex,
    });
  },

  updateWorkspaceProfile: (patch) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const current = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const nextProfile: WorkspaceProfileConfig = { ...current, ...patch };
    const nextJson = JSON.stringify(nextProfile);
    updateWorkspaceProfileRow(ws.id, nextJson);
    set({
      workspaces: s.workspaces.map((w) =>
        w.id === ws.id ? { ...w, profile_json: nextJson } : w,
      ),
    });
  },

  completeOnboardingWizard: (payload) => {
    const s = get();
    const todayIso = getLogicalStudyDate(Date.now());
    const now = Date.now();

    if (payload.existingWorkspaceId) {
      const existing = s.workspaces.find((w) => w.id === payload.existingWorkspaceId);
      if (existing) {
        const nextJson = JSON.stringify(payload.profile);
        updateWorkspaceProfileRow(existing.id, nextJson);
        setPref('onboarding_completed', '1');
        setPref('active_workspace', existing.id);
        setPref('selected_day', '1');
        set({
          workspaces: s.workspaces.map((w) =>
            w.id === existing.id ? { ...w, profile_json: nextJson } : w,
          ),
          activeWorkspaceId: existing.id,
          selectedDayIndex: 1,
          onboardingCompleted: true,
          showSetupWizard: false,
          toastMessage: `Switched to ${existing.name}.`,
        });
        return { workspaceId: existing.id, totalTopics: 0, totalBlocks: 0 };
      }
    }

    const slug =
      payload.workspaceName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 28) || 'plan';
    const workspaceId = `ws_${slug}_${now}`;
    const subjectNames = payload.subjects.map((sub) => sub.name.trim()).filter(Boolean);
    const safeSubjects = subjectNames.length > 0 ? subjectNames : ['General'];
    const safeDays = Math.max(1, Math.min(365, Math.round(payload.totalDays)));
    const examDate =
      payload.examDateIso && /^\d{4}-\d{2}-\d{2}$/.test(payload.examDateIso)
        ? payload.examDateIso
        : addDays(todayIso, safeDays - 1);

    const newWs: DbWorkspaceRow = {
      id: workspaceId,
      name: payload.workspaceName.trim() || 'My Study Plan',
      is_dated: 1,
      start_date: todayIso,
      exam_date: examDate,
      pace_weeks: Math.max(1, Math.ceil(safeDays / 7)),
      emergency_mode: 0,
      taper_days: payload.profile.phases?.taperDays ?? Math.max(2, Math.round(safeDays * 0.08)),
      total_questions: payload.profile.enableMocks ? 100 : 0,
      max_marks: payload.profile.enableMocks ? 100 : 0,
      pos_mark: 1,
      neg_mark: payload.profile.goalCategory === 'COMPETITIVE' ? 0.25 : 0,
      target_cutoff: payload.profile.enableMocks ? 65 : 0,
      typing_benchmark_wpm: payload.profile.enableTyping ? 35 : 0,
      subjects_json: JSON.stringify(safeSubjects),
      ncc_bonus: 0,
      urdu_paper2_enabled: 0,
      is_custom: 1,
      is_customized: 1,
      source_filename: payload.sourceFilename ?? null,
      imported_at: now,
      verified_at: now,
      verified_source: payload.sourceFilename ?? 'Setup Wizard',
      revision_days_json: '[3,7]',
      profile_json: JSON.stringify(payload.profile),
    };
    insertWorkspaceRow(newWs);

    const createdTopics: DbCanonicalTopicRow[] = [];
    const createdLinks: DbWorkspaceTopicRow[] = [];
    const createdConfigs: DbSubjectConfigRow[] = [];
    const createdClasses: DbCourseClassRow[] = [];
    const spreaderTopics: SpreaderTopicInput[] = [];
    let order = 1;

    for (const sub of payload.subjects) {
      const subName = sub.name.trim() || 'General';
      if (sub.classMode && (sub.classCount ?? 0) > 0) {
        const totalClasses = Math.max(1, Math.min(300, Math.floor(sub.classCount ?? 1)));
        const cfg: DbSubjectConfigRow = {
          workspace_id: workspaceId,
          subject_id: subName,
          tracking_mode: 'class_based',
          course_name: subName,
          total_classes: totalClasses,
          classes_per_day: 1,
        };
        upsertSubjectConfigRow(cfg);
        createdConfigs.push(cfg);
        const clsRows = buildInitialCourseClasses(cfg, []);
        upsertCourseClassBatch(clsRows);
        createdClasses.push(...clsRows);
        for (const cls of clsRows) {
          spreaderTopics.push({
            id: cls.id,
            title: `${subName} — Class ${String(cls.class_number).padStart(2, '0')}`,
            subject: subName,
            estHours: 1.25,
            classNumber: cls.class_number,
            trackKind: sub.trackKind,
          });
        }
        continue;
      }

      for (const t of sub.topics) {
        const title = t.title.trim();
        if (!title) continue;
        const topicId = `ct_${workspaceId}_${order}_${now}`;
        const row: DbCanonicalTopicRow = {
          id: topicId,
          title,
          subject: subName,
          yield_marks: t.yieldMarks ?? 1,
          est_hours: t.estHours && t.estHours > 0 ? t.estHours : 1.5,
          mastery_status: 'TODO',
          skipped: 0,
          pdf_uri: null,
          pdf_page: null,
          subtopics_json: JSON.stringify(t.subtopics ?? []),
          subtopics_done_json: '[]',
          is_custom: 1,
          is_customized: 1,
          is_high_yield: 0,
          priority_order: order,
        };
        upsertCustomCanonicalTopic(row, workspaceId, 0, 1);
        createdTopics.push(row);
        createdLinks.push({
          workspace_id: workspaceId,
          topic_id: topicId,
          is_delta: 0,
          exam_weight: 1,
        });
        spreaderTopics.push({
          id: topicId,
          title,
          subject: subName,
          estHours: row.est_hours,
          trackKind: sub.trackKind,
        });
        order += 1;
      }
    }

    const compiled = compileIntelligentPlan({
      workspaceId,
      topics: spreaderTopics,
      startDay: 1,
      totalDays: safeDays,
      dailyMinutes: payload.profile.dailyMinutes,
      sideTrackDailyMinutes: payload.profile.sideTrackDailyMinutes,
      studyDaysPerWeek: payload.profile.studyDaysPerWeek,
      includeMocks: payload.profile.enableMocks,
      nowStamp: now,
    });
    upsertStudyBlocksForWorkspace(workspaceId, compiled.blocks);

    setPref('onboarding_completed', '1');
    setPref('active_workspace', workspaceId);
    setPref('selected_day', '1');

    set({
      workspaces: [...s.workspaces, newWs],
      canonicalTopics: [...s.canonicalTopics, ...createdTopics],
      workspaceTopics: [...s.workspaceTopics, ...createdLinks],
      subjectConfigs: [...s.subjectConfigs, ...createdConfigs],
      courseClasses: [...s.courseClasses, ...createdClasses],
      studyBlocks: [...s.studyBlocks, ...compiled.blocks],
      activeWorkspaceId: workspaceId,
      selectedDayIndex: 1,
      todayDayIndex: 1,
      startsInDays: 0,
      onboardingCompleted: true,
      showSetupWizard: false,
      toastMessage: `Built ${safeDays}-day plan · ${spreaderTopics.length} topics across ${compiled.totalBlocks} blocks.`,
    });
    get().rebuildSearchIndex();
    return {
      workspaceId,
      totalTopics: spreaderTopics.length,
      totalBlocks: compiled.totalBlocks,
    };
  },

  respreadRemainingPlan: ({ totalDays, dailyMinutes, includeMocks }) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return { endDay: 1, totalBlocks: 0 };
    const profile = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const sideSet = new Set(profile.sideTrackSubjects);
    const wsLinks = new Set(
      s.workspaceTopics.filter((wt) => wt.workspace_id === ws.id).map((wt) => wt.topic_id),
    );
    const activeTopics = s.canonicalTopics
      .filter((ct) => wsLinks.has(ct.id) && ct.skipped !== 1 && ct.mastery_status !== 'SOLID')
      .sort((a, b) => (a.priority_order ?? 100) - (b.priority_order ?? 100))
      .map((ct) => ({
        id: ct.id,
        title: ct.title,
        subject: ct.subject,
        estHours: ct.est_hours,
        trackKind: (sideSet.has(ct.subject) ? 'SIDE' : 'PRIMARY') as 'PRIMARY' | 'SIDE',
      }));

    const existingWsBlocks = s.studyBlocks.filter((b) => b.workspace_id === ws.id);
    const startDay = Math.max(1, s.todayDayIndex);
    const safeDays = Math.max(1, Math.min(365, Math.round(totalDays)));
    const compiled = compileIntelligentPlan({
      workspaceId: ws.id,
      topics: activeTopics,
      existingBlocks: existingWsBlocks,
      startDay,
      totalDays: safeDays,
      dailyMinutes: dailyMinutes ?? profile.dailyMinutes,
      sideTrackDailyMinutes: profile.sideTrackDailyMinutes,
      studyDaysPerWeek: profile.studyDaysPerWeek,
      includeMocks: includeMocks ?? profile.enableMocks,
    });
    upsertStudyBlocksForWorkspace(ws.id, compiled.blocks);

    const nextProfile: WorkspaceProfileConfig = {
      ...profile,
      dailyMinutes: dailyMinutes ?? profile.dailyMinutes,
      enableMocks: includeMocks ?? profile.enableMocks,
      totalPlannedDays: safeDays,
      phases: compiled.phases,
    };
    const nextProfileJson = JSON.stringify(nextProfile);
    updateWorkspaceProfileRow(ws.id, nextProfileJson);

    set({
      studyBlocks: [...s.studyBlocks.filter((b) => b.workspace_id !== ws.id), ...compiled.blocks],
      workspaces: s.workspaces.map((w) =>
        w.id === ws.id ? { ...w, profile_json: nextProfileJson } : w,
      ),
      toastUndo: {
        kind: 'RESPREAD_PLAN',
        workspaceId: ws.id,
        prevBlocks: existingWsBlocks,
      },
      toastMessage: `Re-spread remaining topics over ${safeDays} days (done and manual kept).`,
    });
    return { endDay: compiled.endDay, totalBlocks: compiled.totalBlocks };
  },

  activateTriExamHybridWorkspace: (payload) => {
    const s = get();
    const workspaceId = 'tri_exam_hybrid';
    const todayIso = getLogicalStudyDate(Date.now());
    const now = Date.now();
    const lockedExamIds = Array.from(new Set(payload.lockedExamIds));
    const safeDays = Math.max(1, Math.min(365, Math.round(payload.totalDays)));
    const existingWs = s.workspaces.find((w) => w.id === workspaceId);
    const examSet = new Set(lockedExamIds);

    const activeSubjects = TRI_EXAM_SUBJECTS.filter((sub) =>
      TRI_EXAM_TOPICS.some((tp) => tp.subject === sub && tp.exams.some((e) => examSet.has(e))),
    );
    const subjectList = payload.mathsHeroEnabled
      ? ['Maths Hero', ...activeSubjects]
      : [...activeSubjects];

    const workspaceName =
      lockedExamIds.length === 1
        ? TRI_EXAM_BLUEPRINTS[lockedExamIds[0]].shortName
        : lockedExamIds.map((id) => TRI_EXAM_BLUEPRINTS[id].shortCode).join(' + ') + ' Hybrid';

    // Pick earliest upcoming exam date for workspace metadata, fallback to today + safeDays - 1
    const upcomingDates = lockedExamIds
      .map((id) => payload.examDates[id] ?? null)
      .filter((d): d is string => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= todayIso))
      .sort();
    const examDate = upcomingDates[0] ?? addDays(todayIso, safeDays - 1);

    const profile: WorkspaceProfileConfig = {
      goalCategory: 'COMPETITIVE',
      enableMocks: payload.enabledModules.pyqMocks,
      enableSpeedDrills: payload.enabledModules.speedDrills,
      enableTyping: payload.enabledModules.typingLab,
      dailyMinutes: Math.max(60, Math.min(720, Math.round(payload.dailyMinutes))),
      sideTrackDailyMinutes: 0,
      studyDaysPerWeek: payload.studyDaysPerWeek,
      sideTrackSubjects: [],
      totalPlannedDays: safeDays,
      depth: 'STANDARD',
      profileLocked: true,
      lockedExamIds,
      examDates: payload.examDates,
      manualExamOrder: payload.manualExamOrder,
      mathsHeroEnabled: payload.mathsHeroEnabled,
      mathsHeroWeekdays:
        payload.mathsHeroWeekdays.length > 0
          ? payload.mathsHeroWeekdays
          : [...DEFAULT_MATHS_HERO_WEEKDAYS],
      mathsHeroStartClass: Math.max(
        1,
        Math.min(MATHS_HERO_TOTAL_CLASSES, Math.floor(payload.mathsHeroStartClass || 1)),
      ),
      enabledModules: payload.enabledModules,
      weeklyStudyMode: payload.weeklyStudyMode ?? 'WEEKLY_TIMETABLE',
      ...(payload.subjectWeekdays ? { subjectWeekdays: payload.subjectWeekdays } : {}),
      ...(payload.sequentialSubjectOrder && payload.sequentialSubjectOrder.length > 0
        ? { sequentialSubjectOrder: payload.sequentialSubjectOrder }
        : {}),
      revisionWeekday: payload.revisionWeekday ?? 0,
      enableDailyRecap: payload.enableDailyRecap ?? true,
    };

    const chosenStartIso =
      payload.startDateIso && /^\d{4}-\d{2}-\d{2}$/.test(payload.startDateIso)
        ? payload.startDateIso
        : existingWs?.start_date ?? todayIso;
    const primaryBp = TRI_EXAM_BLUEPRINTS[lockedExamIds[0] ?? 'jkbank_ba'];
    const nextWs: DbWorkspaceRow = {
      id: workspaceId,
      name: workspaceName,
      is_dated: 1,
      start_date: chosenStartIso,
      exam_date: examDate,
      pace_weeks: Math.max(1, Math.ceil(safeDays / 7)),
      emergency_mode: 0,
      taper_days: Math.max(3, Math.min(14, Math.round(safeDays * 0.1))),
      total_questions: primaryBp.totalQuestions,
      max_marks: primaryBp.maxMarks,
      pos_mark: primaryBp.id === 'jkpsi' ? 2 : 1,
      neg_mark: primaryBp.id === 'jkpsi' ? 0.5 : 0.25,
      target_cutoff: existingWs?.target_cutoff ?? Math.round(primaryBp.maxMarks * 0.7),
      typing_benchmark_wpm: payload.enabledModules.typingLab ? 35 : 0,
      subjects_json: JSON.stringify(subjectList),
      ncc_bonus: existingWs?.ncc_bonus ?? 0,
      urdu_paper2_enabled: 0,
      is_custom: 1,
      is_customized: 1,
      source_filename: 'Verified 2026 Official Syllabi',
      imported_at: existingWs?.imported_at ?? now,
      verified_at: now,
      verified_source: 'Official JKSSB / J&K Bank 2026 Syllabi',
      revision_days_json: '[1,3,7,14]',
      profile_json: JSON.stringify(profile),
    };
    insertWorkspaceRow(nextWs);

    // Reuse existing canonical_topics IDs and carry over strictly-DONE legacy topics via LEGACY_TRI_TOPIC_MAP
    const existingTopicById = new Map(s.canonicalTopics.map((ct) => [ct.id, ct]));
    const legacyDoneAtomicIds = new Set<string>();
    const existingWsBlocks = s.studyBlocks.filter((b) => b.workspace_id === workspaceId);
    for (const blk of existingWsBlocks) {
      if (blk.status === 'DONE' && blk.topic_id && LEGACY_TRI_TOPIC_MAP[blk.topic_id]) {
        for (const mappedId of LEGACY_TRI_TOPIC_MAP[blk.topic_id]) {
          legacyDoneAtomicIds.add(mappedId);
        }
      }
    }
    const existingLinkKeys = new Set(
      s.workspaceTopics.map((wt) => `${wt.workspace_id}::${wt.topic_id}`),
    );
    const addedTopics: DbCanonicalTopicRow[] = [];
    const addedLinks: DbWorkspaceTopicRow[] = [];
    let order = 1;

    for (const tp of TRI_EXAM_TOPICS) {
      if (!tp.exams.some((e) => examSet.has(e))) continue;
      if (!existingTopicById.has(tp.id)) {
        const carriedDone = legacyDoneAtomicIds.has(tp.id);
        const row: DbCanonicalTopicRow = {
          id: tp.id,
          title: tp.title,
          subject: tp.subject,
          yield_marks: tp.yieldMarks,
          est_hours: tp.estHours,
          mastery_status: carriedDone ? 'SOLID' : 'TODO',
          skipped: 0,
          pdf_uri: null,
          pdf_page: null,
          subtopics_json: JSON.stringify(tp.subtopics),
          subtopics_done_json: carriedDone ? JSON.stringify(tp.subtopics) : '[]',
          pyq_frequency_label: tp.moduleLabel,
          trap_2026_note: tp.beyondSyllabusNote,
          course_guidance: tp.sourceLabel,
          is_custom: 0,
          is_customized: 0,
          is_high_yield: tp.tier === 1 ? 1 : 0,
          priority_order: order,
        };
        upsertCustomCanonicalTopic(row, workspaceId, 0, tp.tier === 1 ? 2 : 1);
        addedTopics.push(row);
        addedLinks.push({
          workspace_id: workspaceId,
          topic_id: tp.id,
          is_delta: 0,
          exam_weight: tp.tier === 1 ? 2 : 1,
        });
      } else {
        const existingRow = existingTopicById.get(tp.id)!;
        if (
          existingRow.is_customized !== 1 &&
          (existingRow.title !== tp.title || existingRow.pyq_frequency_label !== tp.moduleLabel)
        ) {
          updateCanonicalTopicDetails({
            ...existingRow,
            title: tp.title,
            pyq_frequency_label: tp.moduleLabel,
          });
        }
        const key = `${workspaceId}::${tp.id}`;
        if (!existingLinkKeys.has(key)) {
          linkTopicToWorkspace(workspaceId, tp.id, 0, tp.tier === 1 ? 2 : 1);
          addedLinks.push({
            workspace_id: workspaceId,
            topic_id: tp.id,
            is_delta: 0,
            exam_weight: tp.tier === 1 ? 2 : 1,
          });
        }
      }
      order += 1;
    }

    // Maths Hero 83-class tracker (preserves any completed classes)
    let nextSubjectConfigs = s.subjectConfigs;
    let nextCourseClasses = s.courseClasses;
    if (payload.mathsHeroEnabled) {
      const cfg: DbSubjectConfigRow = {
        workspace_id: workspaceId,
        subject_id: 'Maths Hero',
        tracking_mode: 'class_based',
        course_name: 'Maths Hero',
        total_classes: MATHS_HERO_TOTAL_CLASSES,
        classes_per_day: 1,
      };
      upsertSubjectConfigRow(cfg);
      const existingWsClasses = s.courseClasses.filter(
        (c) => c.workspace_id === workspaceId && c.subject_id === 'Maths Hero',
      );
      const clsRows = buildInitialCourseClasses(cfg, existingWsClasses);
      upsertCourseClassBatch(clsRows);
      nextSubjectConfigs = [
        ...s.subjectConfigs.filter(
          (c) => !(c.workspace_id === workspaceId && c.subject_id === 'Maths Hero'),
        ),
        cfg,
      ];
      nextCourseClasses = [
        ...s.courseClasses.filter(
          (c) => !(c.workspace_id === workspaceId && c.subject_id === 'Maths Hero'),
        ),
        ...clsRows,
      ];
    }

    // Preserve ALL existing DONE blocks on re-edit (Guardrail #1)
    const preservedDoneCount = existingWsBlocks.filter((b) => b.status === 'DONE').length;
    const computedDayInfo = computeTodayDayIndex(chosenStartIso, todayIso);
    const computedDayIdx = existingWs
      ? Math.max(1, computedDayInfo.todayDay)
      : 1;

    const compiled = compileHybridTriExamPlan({
      workspaceId,
      lockedExamIds,
      examDates: payload.examDates,
      manualExamOrder: payload.manualExamOrder,
      todayIso: chosenStartIso,
      topics: TRI_EXAM_TOPICS,
      selectedTopicIds: payload.selectedTopicIds ?? null,
      existingBlocks: existingWsBlocks,
      startDay: computedDayIdx,
      totalDays: safeDays,
      dailyMinutes: profile.dailyMinutes,
      studyDaysPerWeek: profile.studyDaysPerWeek,
      mathsHeroEnabled: payload.mathsHeroEnabled,
      mathsHeroWeekdays: profile.mathsHeroWeekdays,
      mathsHeroStartClass: profile.mathsHeroStartClass,
      includeMocks: payload.enabledModules.pyqMocks,
      startDateIso: chosenStartIso,
      weeklyStudyMode: profile.weeklyStudyMode,
      subjectWeekdays: profile.subjectWeekdays,
      sequentialSubjectOrder: profile.sequentialSubjectOrder,
      revisionWeekday: profile.revisionWeekday,
      enableDailyRecap: profile.enableDailyRecap,
      nowStamp: now,
    });
    upsertStudyBlocksForWorkspace(workspaceId, compiled.blocks);

    setPref('onboarding_completed', '1');
    setPref('active_workspace', workspaceId);
    setPref('selected_day', String(computedDayIdx));

    const nextWorkspaces = existingWs
      ? s.workspaces.map((w) => (w.id === workspaceId ? nextWs : w))
      : [...s.workspaces, nextWs];

    set({
      workspaces: nextWorkspaces,
      canonicalTopics: [...s.canonicalTopics, ...addedTopics],
      workspaceTopics: [...s.workspaceTopics, ...addedLinks],
      subjectConfigs: nextSubjectConfigs,
      courseClasses: nextCourseClasses,
      studyBlocks: [
        ...s.studyBlocks.filter((b) => b.workspace_id !== workspaceId),
        ...compiled.blocks,
      ],
      activeWorkspaceId: workspaceId,
      selectedDayIndex: computedDayIdx,
      todayDayIndex: computedDayIdx,
      startsInDays: 0,
      onboardingCompleted: true,
      showSetupWizard: false,
      toastMessage: existingWs
        ? `Updated ${workspaceName} (${preservedDoneCount} done kept).`
        : `Started ${workspaceName} · ${compiled.scheduledTopicIds.length} chapters.`,
    });
    get().rebuildSearchIndex();
    return {
      workspaceId,
      totalTopics: compiled.scheduledTopicIds.length,
      totalBlocks: compiled.blocks.length,
      suppressedMathsHeroCount: compiled.suppressedMathsHeroCount,
      preservedDoneCount,
    };
  },

  updateWeeklyTimetable: (schedule) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const prevProfile = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const nextProfile: WorkspaceProfileConfig = {
      ...prevProfile,
      weeklyStudyMode: schedule.weeklyStudyMode,
      subjectWeekdays: schedule.subjectWeekdays,
      sequentialSubjectOrder: schedule.sequentialSubjectOrder,
      revisionWeekday: schedule.revisionWeekday,
      enableDailyRecap: schedule.enableDailyRecap,
    };
    const nextWs: DbWorkspaceRow = {
      ...ws,
      profile_json: JSON.stringify(nextProfile),
    };
    insertWorkspaceRow(nextWs);

    const existingWsBlocks = s.studyBlocks.filter((b) => b.workspace_id === ws.id);
    const startDay = Math.max(1, s.todayDayIndex);

    if (nextProfile.lockedExamIds && nextProfile.lockedExamIds.length > 0) {
      const compiled = compileHybridTriExamPlan({
        workspaceId: ws.id,
        lockedExamIds: nextProfile.lockedExamIds,
        examDates: nextProfile.examDates,
        manualExamOrder: nextProfile.manualExamOrder,
        todayIso: ws.start_date ?? getLogicalStudyDate(Date.now()),
        startDateIso: ws.start_date ?? getLogicalStudyDate(Date.now()),
        topics: TRI_EXAM_TOPICS,
        existingBlocks: existingWsBlocks,
        startDay,
        totalDays: nextProfile.totalPlannedDays,
        dailyMinutes: nextProfile.dailyMinutes,
        studyDaysPerWeek: nextProfile.studyDaysPerWeek,
        mathsHeroEnabled: Boolean(nextProfile.mathsHeroEnabled),
        mathsHeroWeekdays: schedule.subjectWeekdays['Maths Hero'] ?? nextProfile.mathsHeroWeekdays,
        mathsHeroStartClass: nextProfile.mathsHeroStartClass,
        includeMocks: nextProfile.enabledModules?.pyqMocks ?? nextProfile.enableMocks,
        weeklyStudyMode: schedule.weeklyStudyMode,
        subjectWeekdays: schedule.subjectWeekdays,
        sequentialSubjectOrder: schedule.sequentialSubjectOrder,
        revisionWeekday: schedule.revisionWeekday,
        enableDailyRecap: schedule.enableDailyRecap,
        lockedDays: schedule.lockedDays,
        nowStamp: Date.now(),
      });
      upsertStudyBlocksForWorkspace(ws.id, compiled.blocks);
      set({
        workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
        studyBlocks: [
          ...s.studyBlocks.filter((b) => b.workspace_id !== ws.id),
          ...compiled.blocks,
        ],
        toastMessage: 'Week updated (done and locked kept).',
      });
      return;
    }

    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
      toastMessage: 'Week saved.',
    });
  },

  activatePersonalHisProfile: (payload) => {
    const s = get();
    const workspaceId = 'tri_exam_hybrid';
    const todayIso = getLogicalStudyDate(Date.now());
    const now = Date.now();
    const existingWs = s.workspaces.find((w) => w.id === workspaceId);
    const prevProf = existingWs
      ? parseWorkspaceProfile(existingWs.profile_json, existingWs.typing_benchmark_wpm)
      : null;
    const lockedExamIds: TriExamId[] = ['jkbank_ba', 'jkssb_ja', 'jkpsi', 'jkp_constable'];
    const mergedExamDates: Record<string, string | null> = {
      ...(prevProf?.examDates ?? {}),
    };
    for (const [k, v] of Object.entries(payload.examDates)) {
      if (v) mergedExamDates[k] = v;
      else if (!(k in mergedExamDates)) mergedExamDates[k] = null;
    }
    const profile: WorkspaceProfileConfig = {
      ...(prevProf ?? {}),
      goalCategory: 'COMPETITIVE',
      personalRole: 'his_competitive',
      displayName: payload.displayName?.trim() || prevProf?.displayName || 'My Prep',
      enableMocks: true,
      enableSpeedDrills: false,
      enableTyping: true,
      dailyMinutes: prevProf?.dailyMinutes ?? 240,
      sideTrackDailyMinutes: 0,
      studyDaysPerWeek: prevProf?.studyDaysPerWeek ?? 6,
      sideTrackSubjects: [],
      totalPlannedDays: prevProf?.totalPlannedDays ?? 90,
      depth: prevProf?.depth ?? 'STANDARD',
      profileLocked: true,
      lockedExamIds,
      examDates: mergedExamDates,
      manualExamOrder: lockedExamIds,
      lectureSubjects: ['Maths', 'Reasoning'],
      mathsHeroLabel: 'Maths Hero',
      reasoningCourseLabel: 'Reasoning',
      mathsHeroEnabled: true,
      mathsHeroWeekdays: payload.subjectWeekdays.Maths ?? prevProf?.mathsHeroWeekdays ?? [1, 2, 4, 5],
      subjectWeekdays: payload.subjectWeekdays,
      revisionWeekday: payload.revisionWeekday,
      weeklyStudyMode: 'WEEKLY_TIMETABLE',
      enableDailyRecap: false,
      activeBatchTopicIds: prevProf?.activeBatchTopicIds ?? null,
      activeBatchTargetDays: prevProf?.activeBatchTargetDays ?? null,
      activeBatchStartedAt: prevProf?.activeBatchStartedAt ?? null,
    };

    const nextWs: DbWorkspaceRow = {
      id: workspaceId,
      name: 'My Prep (4 Exams)',
      is_dated: 1,
      start_date: existingWs?.start_date ?? todayIso,
      exam_date: existingWs?.exam_date ?? null,
      pace_weeks: 13,
      emergency_mode: 0,
      taper_days: 7,
      total_questions: 100,
      max_marks: 100,
      pos_mark: 1,
      neg_mark: 0.25,
      target_cutoff: 70,
      typing_benchmark_wpm: 35,
      subjects_json: JSON.stringify([
        'Quant & Maths',
        'Reasoning',
        'English',
        'GA & J&K UT',
        'Computers',
      ]),
      ncc_bonus: existingWs?.ncc_bonus ?? 0,
      urdu_paper2_enabled: 0,
      is_custom: 1,
      is_customized: 1,
      source_filename: 'Kuon Personal 4-Exam Taxonomy',
      imported_at: existingWs?.imported_at ?? now,
      verified_at: now,
      verified_source: 'Official JKSSB / J&K Bank Syllabi',
      revision_days_json: '[1,3,7,14]',
      profile_json: JSON.stringify(profile),
    };
    insertWorkspaceRow(nextWs);

    // Seed all 98 atomic topics idempotently without overwriting existing user progress
    const existingTopicById = new Map(s.canonicalTopics.map((ct) => [ct.id, ct]));
    const existingLinkKeys = new Set(
      s.workspaceTopics.map((wt) => `${wt.workspace_id}::${wt.topic_id}`),
    );
    const addedTopics: DbCanonicalTopicRow[] = [];
    const addedLinks: DbWorkspaceTopicRow[] = [];
    let order = 1;
    for (const tp of TRI_EXAM_TOPICS) {
      if (!existingTopicById.has(tp.id)) {
        const row: DbCanonicalTopicRow = {
          id: tp.id,
          title: tp.title,
          subject: tp.subject,
          yield_marks: tp.yieldMarks,
          est_hours: tp.estHours,
          mastery_status: 'TODO',
          skipped: 0,
          pdf_uri: null,
          pdf_page: null,
          subtopics_json: JSON.stringify(tp.subtopics),
          subtopics_done_json: '[]',
          pyq_frequency_label: tp.moduleLabel,
          trap_2026_note: tp.beyondSyllabusNote,
          course_guidance: tp.sourceLabel,
          is_custom: 0,
          is_customized: 0,
          is_high_yield: tp.tier === 1 ? 1 : 0,
          priority_order: order,
        };
        upsertCustomCanonicalTopic(row, workspaceId, 0, tp.tier === 1 ? 2 : 1);
        addedTopics.push(row);
        addedLinks.push({
          workspace_id: workspaceId,
          topic_id: tp.id,
          is_delta: 0,
          exam_weight: tp.tier === 1 ? 2 : 1,
        });
      } else {
        const existingRow = existingTopicById.get(tp.id)!;
        if (
          existingRow.is_customized !== 1 &&
          (existingRow.title !== tp.title || existingRow.pyq_frequency_label !== tp.moduleLabel)
        ) {
          updateCanonicalTopicDetails({
            ...existingRow,
            title: tp.title,
            pyq_frequency_label: tp.moduleLabel,
          });
        }
        const key = `${workspaceId}::${tp.id}`;
        if (!existingLinkKeys.has(key)) {
          linkTopicToWorkspace(workspaceId, tp.id, 0, tp.tier === 1 ? 2 : 1);
          addedLinks.push({
            workspace_id: workspaceId,
            topic_id: tp.id,
            is_delta: 0,
            exam_weight: tp.tier === 1 ? 2 : 1,
          });
        }
      }
      order += 1;
    }

    setPref('onboarding_completed', '1');
    setPref('active_workspace', workspaceId);
    setPref('personal_role', 'his_competitive');
    const nextTheme = s.theme === 'SAKURA' ? 'SYSTEM' : s.theme;
    if (s.theme === 'SAKURA') setPref('theme', 'SYSTEM');
    const nextWorkspaces = existingWs
      ? s.workspaces.map((w) => (w.id === workspaceId ? nextWs : w))
      : [...s.workspaces, nextWs];

    set({
      workspaces: nextWorkspaces,
      canonicalTopics: [...s.canonicalTopics, ...addedTopics],
      workspaceTopics: [...s.workspaceTopics, ...addedLinks],
      activeWorkspaceId: workspaceId,
      onboardingCompleted: true,
      showSetupWizard: false,
      theme: nextTheme,
      toastMessage: 'My Prep ready.',
    });
    useWeeklyStore.getState().hydrateForWorkspace(workspaceId);
  },

  activatePersonalHerProfile: (payload) => {
    get().activateNursingWorkspace(payload.nursingSemester);
    const s = get();
    const ws = s.workspaces.find((w) => w.id === 'bsc_nursing_inc');
    if (!ws) return;
    const prev = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const nextExamDate =
      payload.semesterExamDate !== null ? payload.semesterExamDate : prev.semesterExamDate ?? null;
    const nextProfile: WorkspaceProfileConfig = {
      ...prev,
      personalRole: 'her_nursing',
      displayName: payload.displayName?.trim() || prev.displayName || 'Motu Panda',
      profileLocked: true,
      semesterExamDate: nextExamDate,
      vacationPaused: prev.vacationPaused ?? false,
      vacationPausedAt: prev.vacationPausedAt ?? null,
      revisionWeekday: prev.revisionWeekday ?? 0,
    };
    const nextWs: DbWorkspaceRow = {
      ...ws,
      exam_date: nextExamDate,
      profile_json: JSON.stringify(nextProfile),
    };
    insertWorkspaceRow(nextWs);
    // Ensure all Sem 3 clean chapters (all 37 official INC units) exist in canonical_topics
    if (payload.nursingSemester === 3) {
      const stakeByCode = new Map(SEM3_EXAM_STAKES.map((st) => [st.courseCode, st]));
      const existingById = new Map(s.canonicalTopics.map((ct) => [ct.id, ct]));
      const addedTopics: DbCanonicalTopicRow[] = [];
      const addedLinks: DbWorkspaceTopicRow[] = [];
      let order = 1;
      for (const ch of SEM3_CLEAN_CHAPTERS) {
        const stake = stakeByCode.get(ch.courseCode);
        const incTopics = getIncTopicsForCleanChapter(ch);
        if (!existingById.has(ch.id)) {
          const row: DbCanonicalTopicRow = {
            id: ch.id,
            title: ch.title,
            subject: ch.subjectShort,
            yield_marks: 1,
            est_hours: ch.defaultMins / 60,
            mastery_status: 'TODO',
            skipped: 0,
            pdf_uri: null,
            pdf_page: null,
            subtopics_json: JSON.stringify(incTopics),
            subtopics_done_json: '[]',
            pyq_frequency_label: ch.unitLabel,
            trap_2026_note: stake?.stakeDetail ?? null,
            course_guidance: ch.courseCode,
            is_custom: 0,
            is_customized: 0,
            is_high_yield: stake?.stakePill === '75M Univ' ? 1 : 0,
            priority_order: order,
          };
          upsertCustomCanonicalTopic(row, ws.id, 0, stake?.stakePill === '75M Univ' ? 2 : 1);
          addedTopics.push(row);
          addedLinks.push({
            workspace_id: ws.id,
            topic_id: ch.id,
            is_delta: 0,
            exam_weight: stake?.stakePill === '75M Univ' ? 2 : 1,
          });
        } else {
          const existingRow = existingById.get(ch.id)!;
          if (existingRow.is_customized !== 1) {
            updateCanonicalTopicDetails({
              ...existingRow,
              title: ch.title,
              pyq_frequency_label: ch.unitLabel,
              trap_2026_note: stake?.stakeDetail ?? null,
              subtopics_json: JSON.stringify(incTopics),
            });
          }
          linkTopicToWorkspace(ws.id, ch.id, 0, stake?.stakePill === '75M Univ' ? 2 : 1);
        }
        order += 1;
      }
      if (addedTopics.length > 0) {
        set({
          canonicalTopics: [...s.canonicalTopics, ...addedTopics],
          workspaceTopics: [...s.workspaceTopics, ...addedLinks],
        });
      }
    }
    // Preserve Her chosen dark theme (MIDNIGHT / AMOLED); default to SAKURA only from LIGHT/SYSTEM
    const nextTheme =
      s.theme === 'MIDNIGHT' || s.theme === 'AMOLED' ? s.theme : 'SAKURA';
    setPref('personal_role', 'her_nursing');
    setPref('theme', nextTheme);
    useWeeklyStore.getState().hydrateForWorkspace(ws.id);
    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
      onboardingCompleted: true,
      showSetupWizard: false,
      theme: nextTheme,
      toastMessage: `Sem ${payload.nursingSemester} ready.`,
    });
  },

  switchPersonalWorkspace: (targetRole) => {
    const s = get();
    const targetId = targetRole === 'her_nursing' ? 'bsc_nursing_inc' : 'tri_exam_hybrid';
    const targetWs = s.workspaces.find((w) => w.id === targetId);
    if (!targetWs) return false;
    const nextTheme =
      targetRole === 'his_competitive'
        ? s.theme === 'SAKURA'
          ? 'SYSTEM'
          : s.theme
        : s.theme === 'MIDNIGHT' || s.theme === 'AMOLED'
          ? s.theme
          : 'SAKURA';
    setPref('active_workspace', targetId);
    setPref('personal_role', targetRole);
    setPref('theme', nextTheme);
    useWeeklyStore.getState().hydrateForWorkspace(targetId);
    set({
      activeWorkspaceId: targetId,
      onboardingCompleted: true,
      showSetupWizard: false,
      theme: nextTheme,
      toastMessage:
        targetRole === 'her_nursing' ? 'Switched to Nursing profile.' : 'Switched to Competitive profile.',
    });
    return true;
  },

  updatePersonalScheduleConfig: (patch) => {
    const s = get();
    if (patch.nursingSemester) {
      const wsCur = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
      const profCur = wsCur ? parseWorkspaceProfile(wsCur.profile_json, wsCur.typing_benchmark_wpm) : null;
      if (profCur && profCur.nursingSemester !== patch.nursingSemester) {
        get().switchNursingSemester(patch.nursingSemester);
      }
    }
    const fresh = get();
    const ws = fresh.workspaces.find((w) => w.id === fresh.activeWorkspaceId);
    if (!ws) return;
    const prev = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const nextProfile: WorkspaceProfileConfig = {
      ...prev,
      ...(patch.displayName !== undefined ? { displayName: patch.displayName.trim() } : {}),
      ...(patch.dailyMinutes !== undefined
        ? { dailyMinutes: Math.max(60, Math.min(240, Math.round(patch.dailyMinutes))) }
        : {}),
      ...(patch.examDates !== undefined ? { examDates: patch.examDates } : {}),
      ...(patch.subjectWeekdays !== undefined
        ? {
            subjectWeekdays: patch.subjectWeekdays,
            mathsHeroWeekdays: patch.subjectWeekdays.Maths ?? prev.mathsHeroWeekdays,
          }
        : {}),
      ...(patch.revisionWeekday !== undefined ? { revisionWeekday: patch.revisionWeekday } : {}),
      ...(patch.semesterExamDate !== undefined ? { semesterExamDate: patch.semesterExamDate } : {}),
      ...(patch.nursingSemester !== undefined ? { nursingSemester: patch.nursingSemester } : {}),
      ...(patch.nursingSubjectExamDates !== undefined
        ? { nursingSubjectExamDates: patch.nursingSubjectExamDates }
        : {}),
    };
    const nextWs: DbWorkspaceRow = {
      ...ws,
      exam_date: patch.semesterExamDate !== undefined ? patch.semesterExamDate : ws.exam_date,
      profile_json: JSON.stringify(nextProfile),
    };
    insertWorkspaceRow(nextWs);
    const onlyNameChanged =
      patch.displayName !== undefined &&
      patch.dailyMinutes === undefined &&
      patch.examDates === undefined &&
      patch.subjectWeekdays === undefined &&
      patch.revisionWeekday === undefined &&
      patch.semesterExamDate === undefined &&
      patch.nursingSemester === undefined &&
      patch.nursingSubjectExamDates === undefined;
    set({
      workspaces: fresh.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
      toastMessage: onlyNameChanged ? 'Name saved.' : 'Schedule saved.',
    });
  },

  setActiveClassTestMode: (mode) => {
    const fresh = get();
    const ws = fresh.workspaces.find((w) => w.id === fresh.activeWorkspaceId);
    if (!ws) return;
    const prev = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const nextProfile: WorkspaceProfileConfig = {
      ...prev,
      activeClassTestMode: mode,
    };
    const nextWs: DbWorkspaceRow = {
      ...ws,
      profile_json: JSON.stringify(nextProfile),
    };
    insertWorkspaceRow(nextWs);
    set({
      workspaces: fresh.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
    });
  },

  setClassesOnlyToday: (enabled) => {
    const fresh = get();
    const ws = fresh.workspaces.find((w) => w.id === fresh.activeWorkspaceId);
    if (!ws) return;
    const prev = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const nextProfile: WorkspaceProfileConfig = {
      ...prev,
      classesOnlyToday: enabled,
    };
    const nextWs: DbWorkspaceRow = {
      ...ws,
      profile_json: JSON.stringify(nextProfile),
    };
    insertWorkspaceRow(nextWs);
    set({
      workspaces: fresh.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
    });
  },

  logTopicSessionKeepGoing: (payload) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const prev = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const isNursing = prev.personalRole === 'her_nursing' || isNursingWorkspaceProfile(prev);
    const ct = s.canonicalTopics.find((c) => c.id === payload.topicId);
    const baseState = resolveTopicLivingState(
      {
        id: payload.topicId,
        title: payload.title,
        subject: payload.subject,
        recommendedMins: ct ? Math.max(20, Math.round(ct.est_hours * 60)) : 45,
        isDone: ct?.mastery_status === 'SOLID',
      },
      prev.topicStates?.[payload.topicId],
      isNursing,
    );
    const safeMins = Math.max(5, Math.min(300, Math.round(payload.mins)));
    const nextTopicState: TopicLivingState = {
      ...baseState,
      stage: baseState.sizeTier === 'HABIT' ? 'HABIT_ACTIVE' : 'IN_PROGRESS',
      sessionsLogged: baseState.sessionsLogged + 1,
      minutesLogged: baseState.minutesLogged + safeMins,
      lastStudiedDate: payload.dateIso,
    };

    const nextOverrides = { ...(prev.manualDayOverrides ?? {}) };
    if (payload.manualItemId && nextOverrides[payload.dateIso]) {
      nextOverrides[payload.dateIso] = nextOverrides[payload.dateIso].map((it) =>
        it.id === payload.manualItemId ? { ...it, done: true, plannedMins: safeMins } : it,
      );
    }

    const nextProfile: WorkspaceProfileConfig = {
      ...prev,
      topicStates: { ...(prev.topicStates ?? {}), [payload.topicId]: nextTopicState },
      ...(payload.manualItemId ? { manualDayOverrides: nextOverrides } : {}),
    };
    const nextWs: DbWorkspaceRow = { ...ws, profile_json: JSON.stringify(nextProfile) };
    insertWorkspaceRow(nextWs);

    // Fix #7: LectureTopicTickSheet sets skipStudyBlock=true so lecture 60m is never double-counted
    if (payload.skipStudyBlock) {
      set({
        workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
        toastMessage: `Marked studied (${safeMins}m).`,
      });
      return;
    }

    // Record daily study_block entry so Today X/Y and 7-day average stay accurate
    const now = Date.now();
    const recordId = payload.recordCardId ?? `pcard_sess_${payload.topicId}_${payload.dateIso}_${now}`;
    const newBlk: DbStudyBlockRow = {
      id: recordId,
      workspace_id: ws.id,
      day_index: Math.max(1, s.todayDayIndex),
      topic_id: payload.topicId,
      title: payload.title,
      subject: payload.subject,
      mins: safeMins,
      status: 'DONE',
      completed_at: now,
      pushed_from_day: null,
      class_number: null,
      is_custom: payload.manualItemId ? 1 : 0,
      block_kind: 'STUDY',
      revision_step: null,
      track_kind: 'PRIMARY',
    };
    insertStudyBlockRow(newBlk);

    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
      studyBlocks: [...s.studyBlocks.filter((b) => b.id !== recordId), newBlk],
      toastMessage: `Logged ${safeMins}m — stays queued next.`,
    });
  },

  finishLivingTopic: (payload) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const prev = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const isNursing = prev.personalRole === 'her_nursing' || isNursingWorkspaceProfile(prev);
    const ct = s.canonicalTopics.find((c) => c.id === payload.topicId);
    const baseState = resolveTopicLivingState(
      {
        id: payload.topicId,
        title: payload.title,
        subject: payload.subject,
        recommendedMins: ct ? Math.max(20, Math.round(ct.est_hours * 60)) : 45,
        isDone: ct?.mastery_status === 'SOLID',
      },
      prev.topicStates?.[payload.topicId],
      isNursing,
    );
    const safeMins = Math.max(5, Math.min(300, Math.round(payload.mins)));
    const isWeak = payload.isWeak ?? Boolean(baseState.isWeak);
    const nextTopicState: TopicLivingState = {
      ...baseState,
      stage: 'LEARNED',
      sessionsLogged: baseState.sessionsLogged + 1,
      minutesLogged: baseState.minutesLogged + safeMins,
      lastStudiedDate: payload.dateIso,
      learnedDate: payload.dateIso,
      isWeak,
      pinnedUpNext: false,
      nextRevisionDate: computeNextRevisionDate(payload.dateIso, 0, isWeak),
    };

    const nextOverrides = { ...(prev.manualDayOverrides ?? {}) };
    if (payload.manualItemId && nextOverrides[payload.dateIso]) {
      nextOverrides[payload.dateIso] = nextOverrides[payload.dateIso].map((it) =>
        it.id === payload.manualItemId ? { ...it, done: true, plannedMins: safeMins } : it,
      );
    }

    const nextProfile: WorkspaceProfileConfig = {
      ...prev,
      topicStates: { ...(prev.topicStates ?? {}), [payload.topicId]: nextTopicState },
      ...(payload.manualItemId ? { manualDayOverrides: nextOverrides } : {}),
    };
    const nextWs: DbWorkspaceRow = { ...ws, profile_json: JSON.stringify(nextProfile) };
    insertWorkspaceRow(nextWs);

    // Sync canonical_topics row & subtopics
    let nextTopics = s.canonicalTopics;
    if (ct) {
      const allSubs = parseStringList(ct.subtopics_json);
      const updated: DbCanonicalTopicRow = {
        ...ct,
        mastery_status: 'SOLID',
        subtopics_done_json: JSON.stringify(allSubs),
      };
      updateCanonicalTopicRow(updated);
      updateCanonicalTopicSubtopicsDone(updated.id, allSubs);
      nextTopics = s.canonicalTopics.map((c) => (c.id === ct.id ? updated : c));
    }

    // Fix #7: LectureTopicTickSheet sets skipStudyBlock=true so lecture 60m is never double-counted
    if (payload.skipStudyBlock) {
      set({
        workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
        canonicalTopics: nextTopics,
        toastMessage: isWeak
          ? 'Chapter finished · Weak (rev D+1).'
          : 'Chapter finished (rev D+3).',
      });
      return;
    }

    const now = Date.now();
    const recordId = payload.recordCardId ?? `pcard_fin_${payload.topicId}_${payload.dateIso}_${now}`;
    const newBlk: DbStudyBlockRow = {
      id: recordId,
      workspace_id: ws.id,
      day_index: Math.max(1, s.todayDayIndex),
      topic_id: payload.topicId,
      title: payload.title,
      subject: payload.subject,
      mins: safeMins,
      status: 'DONE',
      completed_at: now,
      pushed_from_day: null,
      class_number: null,
      is_custom: payload.manualItemId ? 1 : 0,
      block_kind: 'STUDY',
      revision_step: null,
      track_kind: 'PRIMARY',
    };
    insertStudyBlockRow(newBlk);

    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
      canonicalTopics: nextTopics,
      studyBlocks: [...s.studyBlocks.filter((b) => b.id !== recordId), newBlk],
      toastMessage: isWeak
        ? 'Finished · flagged Weak (rev D+1).'
        : 'Chapter finished (rev D+3).',
    });
  },

  logHabitPracticeSet: (payload) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const prev = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const ct = s.canonicalTopics.find((c) => c.id === payload.topicId);
    const baseState = resolveTopicLivingState(
      {
        id: payload.topicId,
        title: payload.title,
        subject: payload.subject,
        recommendedMins: ct ? Math.max(15, Math.round(ct.est_hours * 60)) : 25,
        isDone: false,
      },
      prev.topicStates?.[payload.topicId],
      false,
    );
    const safeMins = Math.max(5, Math.min(180, Math.round(payload.mins)));
    const nextTopicState: TopicLivingState = {
      ...baseState,
      sizeTier: 'HABIT',
      stage: 'HABIT_ACTIVE',
      sessionsLogged: baseState.sessionsLogged + 1,
      practiceSetsDone: baseState.practiceSetsDone + 1,
      minutesLogged: baseState.minutesLogged + safeMins,
      lastStudiedDate: payload.dateIso,
    };

    const nextOverrides = { ...(prev.manualDayOverrides ?? {}) };
    if (payload.manualItemId && nextOverrides[payload.dateIso]) {
      nextOverrides[payload.dateIso] = nextOverrides[payload.dateIso].map((it) =>
        it.id === payload.manualItemId ? { ...it, done: true, plannedMins: safeMins } : it,
      );
    }

    const nextProfile: WorkspaceProfileConfig = {
      ...prev,
      topicStates: { ...(prev.topicStates ?? {}), [payload.topicId]: nextTopicState },
      ...(payload.manualItemId ? { manualDayOverrides: nextOverrides } : {}),
    };
    const nextWs: DbWorkspaceRow = { ...ws, profile_json: JSON.stringify(nextProfile) };
    insertWorkspaceRow(nextWs);

    const now = Date.now();
    const recordId = payload.recordCardId ?? `pcard_habit_${payload.topicId}_${payload.dateIso}`;
    const newBlk: DbStudyBlockRow = {
      id: recordId,
      workspace_id: ws.id,
      day_index: Math.max(1, s.todayDayIndex),
      topic_id: payload.topicId,
      title: payload.title,
      subject: payload.subject,
      mins: safeMins,
      status: 'DONE',
      completed_at: now,
      pushed_from_day: null,
      class_number: null,
      is_custom: payload.manualItemId ? 1 : 0,
      block_kind: 'STUDY',
      revision_step: null,
      track_kind: 'PRIMARY',
    };
    insertStudyBlockRow(newBlk);

    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
      studyBlocks: [...s.studyBlocks.filter((b) => b.id !== recordId), newBlk],
      toastMessage: `Practice set #${nextTopicState.practiceSetsDone} logged.`,
    });
  },

  completeSpacedRevision: (payload) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const prev = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const isNursing = prev.personalRole === 'her_nursing' || isNursingWorkspaceProfile(prev);
    const ct = s.canonicalTopics.find((c) => c.id === payload.topicId);
    const baseState = resolveTopicLivingState(
      {
        id: payload.topicId,
        title: payload.title,
        subject: payload.subject,
        recommendedMins: 20,
        isDone: true,
      },
      prev.topicStates?.[payload.topicId],
      isNursing,
    );
    const nextWeak = payload.clearWeak ? false : Boolean(baseState.isWeak);
    const nextRevCount = baseState.revisionCount + 1;
    const safeMins = Math.max(5, Math.min(120, Math.round(payload.mins)));
    const nextTopicState: TopicLivingState = {
      ...baseState,
      stage: 'LEARNED',
      isWeak: nextWeak,
      revisionCount: nextRevCount,
      minutesLogged: baseState.minutesLogged + safeMins,
      lastStudiedDate: payload.dateIso,
      nextRevisionDate: computeNextRevisionDate(payload.dateIso, nextRevCount, nextWeak),
    };
    const nextProfile: WorkspaceProfileConfig = {
      ...prev,
      topicStates: { ...(prev.topicStates ?? {}), [payload.topicId]: nextTopicState },
    };
    const nextWs: DbWorkspaceRow = { ...ws, profile_json: JSON.stringify(nextProfile) };
    insertWorkspaceRow(nextWs);

    const now = Date.now();
    const recordId = payload.recordCardId ?? `sprev_${payload.topicId}_${payload.dateIso}`;
    const newBlk: DbStudyBlockRow = {
      id: recordId,
      workspace_id: ws.id,
      day_index: Math.max(1, s.todayDayIndex),
      topic_id: payload.topicId,
      title: payload.title,
      subject: payload.subject,
      mins: safeMins,
      status: 'DONE',
      completed_at: now,
      pushed_from_day: null,
      class_number: null,
      is_custom: 0,
      block_kind: 'REVISION',
      revision_step: nextRevCount,
      track_kind: 'PRIMARY',
    };
    insertStudyBlockRow(newBlk);

    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
      studyBlocks: [...s.studyBlocks.filter((b) => b.id !== recordId), newBlk],
      toastMessage: `Revision #${nextRevCount} logged.`,
    });
  },

  updateTopicLivingMeta: (payload) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const prev = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const isNursing = prev.personalRole === 'her_nursing' || isNursingWorkspaceProfile(prev);
    const ct = s.canonicalTopics.find((c) => c.id === payload.topicId);
    if (!ct) return;
    const baseState = resolveTopicLivingState(
      {
        id: ct.id,
        title: ct.title,
        subject: ct.subject,
        recommendedMins: Math.max(20, Math.round(ct.est_hours * 60)),
        isDone: ct.mastery_status === 'SOLID',
      },
      prev.topicStates?.[ct.id],
      isNursing,
    );
    const nextSize = payload.sizeTier ?? baseState.sizeTier;
    const nextWeak = payload.isWeak ?? baseState.isWeak;
    const nextPin = payload.pinnedUpNext ?? baseState.pinnedUpNext;
    const nextStage =
      nextSize === 'HABIT'
        ? 'HABIT_ACTIVE'
        : baseState.stage === 'HABIT_ACTIVE'
          ? 'UNTOUCHED'
          : baseState.stage;
    const nextRevDate =
      nextStage === 'LEARNED' && payload.isWeak !== undefined
        ? computeNextRevisionDate(
            getLogicalStudyDate(Date.now()),
            baseState.revisionCount,
            Boolean(nextWeak),
          )
        : baseState.nextRevisionDate;

    const nextTopicState: TopicLivingState = {
      ...baseState,
      sizeTier: nextSize,
      stage: nextStage,
      isWeak: nextWeak,
      pinnedUpNext: nextPin,
      nextRevisionDate: nextRevDate,
    };
    const nextProfile: WorkspaceProfileConfig = {
      ...prev,
      topicStates: { ...(prev.topicStates ?? {}), [ct.id]: nextTopicState },
    };
    const nextWs: DbWorkspaceRow = { ...ws, profile_json: JSON.stringify(nextProfile) };
    insertWorkspaceRow(nextWs);
    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
    });
  },

  setManualDayOverride: ({ dateIso, items }) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const prev = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const nextOverrides = { ...(prev.manualDayOverrides ?? {}), [dateIso]: items };
    const nextWs: DbWorkspaceRow = {
      ...ws,
      profile_json: JSON.stringify({ ...prev, manualDayOverrides: nextOverrides }),
    };
    insertWorkspaceRow(nextWs);
    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
      toastMessage: 'Day updated.',
    });
  },

  clearManualDayOverride: (dateIso) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const prev = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const nextOverrides = { ...(prev.manualDayOverrides ?? {}) };
    delete nextOverrides[dateIso];
    const nextWs: DbWorkspaceRow = {
      ...ws,
      profile_json: JSON.stringify({ ...prev, manualDayOverrides: nextOverrides }),
    };
    insertWorkspaceRow(nextWs);
    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
      toastMessage: 'Reset to auto plan.',
    });
  },

  toggleLightDay: (dateIso) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const prev = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const active = prev.lightDayDate === dateIso;
    const nextWs: DbWorkspaceRow = {
      ...ws,
      profile_json: JSON.stringify({ ...prev, lightDayDate: active ? null : dateIso }),
    };
    insertWorkspaceRow(nextWs);
    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
      toastMessage: active ? 'Full day restored.' : 'Light day enabled.',
    });
  },

  swapTodayTopic: ({ dateIso, topicId }) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const prev = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const existing =
      prev.todaySwappedOut && prev.todaySwappedOut.dateIso === dateIso
        ? prev.todaySwappedOut.topicIds
        : [];
    const nextIds = Array.from(new Set([...existing, topicId]));
    const nextWs: DbWorkspaceRow = {
      ...ws,
      profile_json: JSON.stringify({
        ...prev,
        todaySwappedOut: { dateIso, topicIds: nextIds },
      }),
    };
    insertWorkspaceRow(nextWs);
    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
      toastMessage: 'Swapped for today.',
    });
  },

  setHisActiveBatch: (payload) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const prev = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const todayIso = getCurrentCalendarDate(Date.now());
    const cleanIds = Array.from(new Set(payload.topicIds));
    const nextProfile: WorkspaceProfileConfig = {
      ...prev,
      activeBatchTopicIds: cleanIds.length > 0 ? cleanIds : null,
      activeBatchTargetDays: Math.max(1, Math.min(365, Math.round(payload.targetDays))),
      activeBatchStartedAt: todayIso,
    };
    const nextWs: DbWorkspaceRow = { ...ws, profile_json: JSON.stringify(nextProfile) };
    insertWorkspaceRow(nextWs);
    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
      toastMessage: `Batch started (${cleanIds.length} topics).`,
    });
  },

  clearHisActiveBatch: () => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const prev = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const nextProfile: WorkspaceProfileConfig = {
      ...prev,
      activeBatchTopicIds: null,
      activeBatchTargetDays: null,
      activeBatchStartedAt: null,
    };
    const nextWs: DbWorkspaceRow = { ...ws, profile_json: JSON.stringify(nextProfile) };
    insertWorkspaceRow(nextWs);
    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
      toastMessage: 'Switched to full syllabus queue.',
    });
  },

  toggleTopicInHisBatch: (topicId) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const prev = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const cur = prev.activeBatchTopicIds ?? [];
    const exists = cur.includes(topicId);
    const nextIds = exists ? cur.filter((id) => id !== topicId) : [...cur, topicId];
    const nextProfile: WorkspaceProfileConfig = {
      ...prev,
      activeBatchTopicIds: nextIds.length > 0 ? nextIds : null,
      activeBatchTargetDays: prev.activeBatchTargetDays ?? 14,
      activeBatchStartedAt: prev.activeBatchStartedAt ?? getLogicalStudyDate(Date.now()),
    };
    const nextWs: DbWorkspaceRow = { ...ws, profile_json: JSON.stringify(nextProfile) };
    insertWorkspaceRow(nextWs);
    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
      toastMessage: exists ? 'Removed from batch.' : 'Added to batch.',
    });
  },

  setHerVacationPaused: (paused) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const prev = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const todayIso = getLogicalStudyDate(Date.now());
    const nextProfile: WorkspaceProfileConfig = {
      ...prev,
      vacationPaused: paused,
      vacationPausedAt: paused ? todayIso : null,
      ...(paused ? {} : { vacationPausedUntil: null }),
    };
    const nextWs: DbWorkspaceRow = { ...ws, profile_json: JSON.stringify(nextProfile) };
    insertWorkspaceRow(nextWs);
    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
      toastMessage: paused ? 'Paused for travel.' : 'Semester plan resumed.',
    });
  },

  togglePersonalCardDone: ({ card, todayIso }) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return { becameDone: false };
    const now = Date.now();
    const recordId = card.topicId ? `pcard_${card.id}_${todayIso}` : card.id;
    const existingBlk = s.studyBlocks.find(
      (b) => b.workspace_id === ws.id && (b.id === recordId || (card.isDone && b.id === card.id)),
    );
    const isCurrentlyDone = Boolean(card.isDone || existingBlk?.status === 'DONE');
    const becameDone = !isCurrentlyDone;

    // 1. Update canonical_topics strictly when card is linked to a topic
    let nextTopics = s.canonicalTopics;
    if (card.topicId) {
      const target = s.canonicalTopics.find((ct) => ct.id === card.topicId);
      if (target) {
        const allSubs = parseStringList(target.subtopics_json);
        const nextStatus = becameDone ? 'SOLID' : 'TODO';
        const nextSubsDone = becameDone ? JSON.stringify(allSubs) : '[]';
        const updated: DbCanonicalTopicRow = {
          ...target,
          mastery_status: nextStatus,
          subtopics_done_json: nextSubsDone,
        };
        updateCanonicalTopicRow(updated);
        updateCanonicalTopicSubtopicsDone(updated.id, becameDone ? allSubs : []);
        nextTopics = s.canonicalTopics.map((ct) => (ct.id === target.id ? updated : ct));
      }
    }

    // 2. Track completion inside study_blocks for Today X/Y done & 7-day Revisions & Mocks log
    let nextBlocks = s.studyBlocks;
    if (becameDone) {
      const newBlk: DbStudyBlockRow = {
        id: recordId,
        workspace_id: ws.id,
        day_index: Math.max(1, s.todayDayIndex),
        topic_id: card.topicId,
        title: card.title,
        subject: card.subject,
        mins: card.mins,
        status: 'DONE',
        completed_at: now,
        pushed_from_day: null,
        class_number: null,
        is_custom: 0,
        block_kind: card.kind === 'REVISION_MOCK' ? 'REVISION' : 'STUDY',
        revision_step: null,
        track_kind: 'PRIMARY',
      };
      insertStudyBlockRow(newBlk);
      nextBlocks = [...s.studyBlocks.filter((b) => b.id !== recordId), newBlk];
    } else if (existingBlk) {
      deleteStudyBlockRow(existingBlk.id);
      nextBlocks = s.studyBlocks.filter((b) => b.id !== existingBlk.id);
    }

    // Edge-case lock: keep manualDayOverrides synced if this card came from EditDaySheet
    const prevProf = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    let nextWsForOverride = ws;
    if (card.manualItemId && prevProf.manualDayOverrides?.[todayIso]) {
      const nextOverrides = {
        ...prevProf.manualDayOverrides,
        [todayIso]: prevProf.manualDayOverrides[todayIso].map((it) =>
          it.id === card.manualItemId ? { ...it, done: becameDone } : it,
        ),
      };
      const nextStates = { ...(prevProf.topicStates ?? {}) };
      if (card.topicId) {
        const ct = s.canonicalTopics.find((c) => c.id === card.topicId);
        const curSt = resolveTopicLivingState(
          {
            id: card.topicId,
            title: card.title,
            subject: card.subject,
            recommendedMins: card.mins,
            isDone: ct?.mastery_status === 'SOLID',
          },
          nextStates[card.topicId],
          isNursingWorkspaceProfile(prevProf),
        );
        nextStates[card.topicId] = {
          ...curSt,
          stage: becameDone ? 'LEARNED' : curSt.sessionsLogged > 0 ? 'IN_PROGRESS' : 'UNTOUCHED',
          sessionsLogged: becameDone ? curSt.sessionsLogged + 1 : Math.max(0, curSt.sessionsLogged - 1),
          minutesLogged: becameDone ? curSt.minutesLogged + card.mins : Math.max(0, curSt.minutesLogged - card.mins),
          lastStudiedDate: becameDone ? todayIso : curSt.lastStudiedDate,
          learnedDate: becameDone ? todayIso : null,
          nextRevisionDate: becameDone
            ? computeNextRevisionDate(todayIso, 0, Boolean(curSt.isWeak))
            : null,
        };
      }
      nextWsForOverride = {
        ...ws,
        profile_json: JSON.stringify({
          ...prevProf,
          manualDayOverrides: nextOverrides,
          topicStates: nextStates,
        }),
      };
      insertWorkspaceRow(nextWsForOverride);
    }

    set({
      workspaces:
        nextWsForOverride !== ws
          ? s.workspaces.map((w) => (w.id === ws.id ? nextWsForOverride : w))
          : s.workspaces,
      canonicalTopics: nextTopics,
      studyBlocks: nextBlocks,
    });
    return { becameDone };
  },

  logRevisionOrMockEntry: ({ title, subject, mins, dateIso }) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const now = Date.now();
    const blk: DbStudyBlockRow = {
      id: `pcard_revlog_${dateIso}_${now}`,
      workspace_id: ws.id,
      day_index: Math.max(1, s.todayDayIndex),
      topic_id: null,
      title: title.trim() || 'Revision & Mock',
      subject: subject.trim() || 'Revision & Mock',
      mins: Math.max(5, Math.min(300, Math.round(mins || 30))),
      status: 'DONE',
      completed_at: now,
      pushed_from_day: null,
      class_number: null,
      is_custom: 1,
      block_kind: 'REVISION',
      revision_step: null,
      track_kind: 'PRIMARY',
    };
    insertStudyBlockRow(blk);
    set({
      studyBlocks: [...s.studyBlocks, blk],
      toastMessage: 'Logged revision / mock.',
    });
  },

  saveSimpleDailyNote: ({ id, dateIso, body, tag }) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const clean = body.trim();
    if (!clean) return;
    const now = Date.now();
    const existingNote = id ? s.dailyNotes.find((n) => n.id === id) : undefined;
    const prevSummary = existingNote?.applied_summary ?? '';
    const isLegacyNonTag = prevSummary.length > 0 && !prevSummary.startsWith('tag:');
    const cleanTag =
      tag && tag !== 'General'
        ? `tag:${tag.trim()}`
        : isLegacyNonTag
          ? prevSummary
          : '';
    const noteRow: DbDailyNoteRow = {
      id: id ?? `note_${ws.id}_${dateIso}_${now}`,
      workspace_id: ws.id,
      day_index: Math.max(1, s.todayDayIndex),
      date_iso: dateIso,
      body: clean,
      applied_summary: cleanTag,
      updated_at: now,
    };
    upsertDailyNoteRow(noteRow);
    const exists = s.dailyNotes.some((n) => n.id === noteRow.id);
    set({
      dailyNotes: exists
        ? s.dailyNotes.map((n) => (n.id === noteRow.id ? noteRow : n))
        : [noteRow, ...s.dailyNotes],
      toastMessage: 'Note saved.',
    });
  },

  deleteSimpleDailyNote: (noteId) => {
    deleteDailyNoteRow(noteId);
    set((s) => ({
      dailyNotes: s.dailyNotes.filter((n) => n.id !== noteId),
      toastMessage: 'Note deleted.',
    }));
  },

  switchPersonalUser: () => {
    set({ showSetupWizard: true, setupWizardCanDismiss: true });
  },

  setIfThenCue: (cue) => {
    setPref('if_then_cue', cue);
    set({ ifThenCue: cue });
  },

  refreshActiveTimerBanner: () => {
    try {
      const rawTimer = getPref('active_timer_json', '');
      if (!rawTimer) {
        set({ activeTimerBanner: null });
        return;
      }
      const parsed = JSON.parse(rawTimer) as ActiveTimerSnapshot;
      if (parsed && (parsed.running || parsed.accumulatedSec > 0)) {
        set({ activeTimerBanner: parsed });
      } else {
        set({ activeTimerBanner: null });
      }
    } catch {
      set({ activeTimerBanner: null });
    }
  },

  setSubjectsViewMode: (mode) => set({ subjectsViewMode: mode }),

  setSubjectsSegment: (seg) => set({ subjectsSegment: seg }),

  rebuildSearchIndex: () => {
    const s = get();
    try {
      const wsLinks = new Set(
        s.workspaceTopics
          .filter((wt) => wt.workspace_id === s.activeWorkspaceId)
          .map((wt) => wt.topic_id),
      );
      const docs: SearchDocInput[] = [
        ...s.canonicalTopics
          .filter((ct) => wsLinks.has(ct.id) || ct.is_custom === 1)
          .map((ct) => ({
            doc_id: ct.id,
            kind: 'TOPIC' as const,
            subject: ct.subject,
            title: ct.title,
            snippet: ct.subject,
            body: `${ct.subject} ${ct.subtopics_json ?? ''} ${ct.course_guidance ?? ''}`,
          })),
        ...s.courseClasses
          .filter((cc) => cc.workspace_id === s.activeWorkspaceId && (cc.title || cc.notes))
          .map((cc) => ({
            doc_id: cc.id,
            kind: 'TOPIC' as const,
            subject: cc.subject_id,
            title: `Class ${String(cc.class_number).padStart(2, '0')} — ${cc.title || cc.subject_id}`,
            snippet: cc.notes || cc.subject_id,
            body: `${cc.subject_id} ${cc.title} ${cc.notes}`,
          })),
        ...s.cheatSheets
          .filter((cs) => cs.markdown_content.trim().length > 0)
          .map((cs) => ({
            doc_id: `note_${cs.subject_id}`,
            kind: 'ATLAS' as const,
            subject: cs.subject_id,
            title: `${cs.subject_id} Notes`,
            snippet: cs.markdown_content.split('\n')[0] ?? cs.subject_id,
            body: cs.markdown_content,
          })),
      ];
      rebuildOfflineSearchIndex(docs);
      set({ toastMessage: `Updated search index (${docs.length} items).` });
    } catch {
      set({ toastMessage: 'Could not rebuild search index.' });
    }
  },

  clearToast: () => set({ toastMessage: null, lastUndoPush: null, toastUndo: null }),

  setTheme: (mode) => {
    setPref('theme', mode);
    set({ theme: mode });
  },

  setActiveWorkspace: (workspaceId) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === workspaceId);
    const prof = ws ? parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm) : null;
    const isTargetHer = Boolean(
      prof && (prof.personalRole === 'her_nursing' || isNursingWorkspaceProfile(prof)),
    );
    const nextTheme = !isTargetHer && s.theme === 'SAKURA' ? 'SYSTEM' : s.theme;
    if (nextTheme !== s.theme) {
      setPref('theme', nextTheme);
    }
    const todayInfo = computeTodayDayIndex(ws?.start_date, getLogicalStudyDate(Date.now()));
    setPref('active_workspace', workspaceId);
    setPref('selected_day', String(todayInfo.todayDay));
    useWeeklyStore.getState().hydrateForWorkspace(workspaceId);
    set({
      activeWorkspaceId: workspaceId,
      selectedDayIndex: todayInfo.todayDay,
      todayDayIndex: todayInfo.todayDay,
      startsInDays: todayInfo.startsInDays,
      isTwoHourDay: false,
      theme: nextTheme,
      toastMessage: 'Switched workspace.',
    });
  },

  syncTodayDay: (nowMs = Date.now(), resetViewed = false) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId) ?? s.workspaces[0];
    const todayInfo = computeTodayDayIndex(ws?.start_date, getLogicalStudyDate(nowMs));
    if (resetViewed) {
      setPref('selected_day', String(todayInfo.todayDay));
    }
    set({
      todayDayIndex: todayInfo.todayDay,
      startsInDays: todayInfo.startsInDays,
      ...(resetViewed ? { selectedDayIndex: todayInfo.todayDay } : {}),
    });
  },

  setSelectedDayIndex: (dayIndex) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    const maxDay = getWorkspaceMaxDay(s.studyBlocks, ws);
    const clamped = Math.max(1, Math.min(maxDay, dayIndex));
    setPref('selected_day', String(clamped));
    set({ selectedDayIndex: clamped });
  },

  toggleTwoHourDay: () => {
    const s = get();
    const next = !s.isTwoHourDay;
    if (next) {
      const wsTopics = projectWorkspaceTopics({
        workspaceId: s.activeWorkspaceId,
        canonicalTopics: s.canonicalTopics,
        workspaceTopics: s.workspaceTopics,
      });
      const highYieldIds = getTop60HighYieldTopicIds(wsTopics);
      const dayBlocks = s.studyBlocks.filter(
        (b) => b.workspace_id === s.activeWorkspaceId && b.day_index === s.selectedDayIndex,
      );
      const savedMins: Record<string, number> = { ...s.preTwoHourMins };
      for (const b of dayBlocks) {
        if (b.status === 'PENDING' && savedMins[b.id] === undefined) {
          savedMins[b.id] = b.mins;
        }
      }
      const compressed = compressDayToTwoHours(dayBlocks, highYieldIds, 120);
      const map = new Map(compressed.blocks.map((b) => [b.id, b]));
      const updated = s.studyBlocks.map((b) => {
        const nextB = map.get(b.id);
        if (nextB && nextB.mins !== b.mins) {
          updateStudyBlockRow(nextB);
          return nextB;
        }
        return b;
      });
      set({
        isTwoHourDay: true,
        preTwoHourMins: savedMins,
        studyBlocks: updated,
        toastMessage: `2h day active (${compressed.totalMins}m scheduled).`,
      });
    } else {
      const saved = s.preTwoHourMins;
      const updated = s.studyBlocks.map((b) => {
        const origMins = saved[b.id];
        if (origMins !== undefined && origMins !== b.mins) {
          const restored = { ...b, mins: origMins };
          updateStudyBlockRow(restored);
          return restored;
        }
        return b;
      });
      set({
        isTwoHourDay: false,
        preTwoHourMins: {},
        studyBlocks: updated,
        toastMessage: 'Standard day schedule restored.',
      });
    }
  },

  confirmLegacyBlockPoints: (blockId, coveredPoints) => {
    set({ pendingLegacyPointsPromptBlockId: null });
    get().toggleBlockDone(blockId, coveredPoints);
  },

  dismissLegacyPointsPrompt: () => {
    set({ pendingLegacyPointsPromptBlockId: null });
  },

  toggleBlockDone: (blockId, explicitCoveredPoints) => {
    const s = get();
    const target = s.studyBlocks.find((b) => b.id === blockId);
    if (!target) return { allDayDone: false, dayIndex: s.selectedDayIndex };
    const nextStatus = target.status === 'DONE' ? 'PENDING' : 'DONE';

    // P0: Before marking a non-revision session DONE, make sure we know its exact points.
    // Never silently assume the whole unit for an ambiguous legacy block.
    let resolvedSessionPoints: string[] | null = null;
    if (nextStatus === 'DONE' && target.topic_id && (target.block_kind ?? 'STUDY') !== 'REVISION') {
      const topic = s.canonicalTopics.find((ct) => ct.id === target.topic_id);
      const allSubs = topic ? parseStringList(topic.subtopics_json) : [];
      if (allSubs.length > 0) {
        if (Array.isArray(explicitCoveredPoints)) {
          resolvedSessionPoints = explicitCoveredPoints;
        } else if (isMultiPartLectureBlockTitle(target.title)) {
          // Lecture-friendly multi-part block: never auto-tick all subtopics on Part 1/3!
          // User logs exact subtopics covered via TopicWrapSheet or Concepts checklist.
          resolvedSessionPoints = [];
        } else {
          resolvedSessionPoints =
            getBlockPoints(target) ?? inferLegacyBlockPoints(target.title, allSubs);
        }
        if (resolvedSessionPoints === null) {
          set({ pendingLegacyPointsPromptBlockId: target.id });
          return { allDayDone: false, dayIndex: target.day_index, needsPointsPrompt: true };
        }
      }
    }

    const nextPointsJson =
      resolvedSessionPoints !== null
        ? JSON.stringify(resolvedSessionPoints)
        : target.points_json ?? target.target_subtopics_json ?? null;

    const nextRow: DbStudyBlockRow = {
      ...target,
      status: nextStatus,
      completed_at: nextStatus === 'DONE' ? Date.now() : null,
      points_json: nextPointsJson,
      target_subtopics_json: nextPointsJson,
    };
    updateStudyBlockRow(nextRow);
    let updated = s.studyBlocks.map((b) => (b.id === blockId ? nextRow : b));
    let nextClasses = s.courseClasses;

    // Sync Class-Based course_classes & auto-advance next class to tomorrow (keep Today clean)
    if (target.class_number != null) {
      const clsCfg = s.subjectConfigs.find(
        (c) =>
          c.workspace_id === target.workspace_id &&
          c.subject_id === target.subject &&
          c.tracking_mode === 'class_based',
      );
      if (clsCfg) {
        const clsId = buildCourseClassId(target.workspace_id, target.subject, target.class_number);
        const existingCls = s.courseClasses.find((c) => c.id === clsId);
        if (existingCls) {
          const updatedCls: DbCourseClassRow = {
            ...existingCls,
            status: nextStatus,
            completed_at: nextStatus === 'DONE' ? Date.now() : null,
          };
          upsertCourseClassRow(updatedCls);
          nextClasses = s.courseClasses.map((c) => (c.id === clsId ? updatedCls : c));
        }
        const ws = s.workspaces.find((w) => w.id === target.workspace_id);
        const wsBlocks = updated.filter((b) => b.workspace_id === target.workspace_id);
        const totalDays = getWorkspaceMaxDay(wsBlocks, ws);
        const reconciled = reconcileFutureClassBlocks({
          allBlocks: wsBlocks,
          config: clsCfg,
          classes: nextClasses,
          startFromDay: target.day_index + 1,
          totalDays,
          isDated: ws?.is_dated === 1,
          taperDays: ws?.taper_days ?? 10,
          defaultMins: target.mins,
        });
        upsertStudyBlocksForWorkspace(target.workspace_id, reconciled);
        updated = [...updated.filter((b) => b.workspace_id !== target.workspace_id), ...reconciled];
      }
    }

    const dayBlocks = updated.filter(
      (b) => b.workspace_id === target.workspace_id && b.day_index === target.day_index,
    );
    const allDayDone =
      nextStatus === 'DONE' &&
      dayBlocks.length > 0 &&
      dayBlocks.every((b) => b.status === 'DONE');

    // Strict 2-way sync: snapshot prior subtopics/mastery & created revision IDs so untick is lossless
    let nextTopics = s.canonicalTopics;
    let queuedRevisionsCount = 0;
    const prevUndoMap = parseTickSnapshots(getPref(TICK_UNDO_PREF_KEY, ''));
    let nextUndoMap = prevUndoMap;

    if (target.topic_id) {
      const topic = s.canonicalTopics.find((ct) => ct.id === target.topic_id);
      if (topic) {
        const allSubs = parseStringList(topic.subtopics_json);
        const isRevision = target.block_kind === 'REVISION';
        if (!isRevision) {
          if (nextStatus === 'DONE') {
            const prevSubtopicsDone = parseStringList(topic.subtopics_done_json);
            const prevMasteryStatus = topic.mastery_status;
            const sessionPts = resolvedSessionPoints ?? getBlockPoints(nextRow) ?? [];
            const comp = computeTickSessionSync({
              allPoints: allSubs,
              prevDonePoints: prevSubtopicsDone,
              sessionPoints: sessionPts,
            });
            const updatedTopic: DbCanonicalTopicRow = {
              ...topic,
              mastery_status: comp.nextMastery,
              subtopics_done_json: JSON.stringify(comp.nextDonePoints),
            };
            updateCanonicalTopicRow(updatedTopic);
            updateCanonicalTopicSubtopicsDone(topic.id, comp.nextDonePoints);
            nextTopics = s.canonicalTopics.map((ct) => (ct.id === topic.id ? updatedTopic : ct));

            let newRevs: DbStudyBlockRow[] = [];
            if (comp.isNowFullyDone) {
              const ws = s.workspaces.find((w) => w.id === target.workspace_id);
              const revOffsets = parseRevisionOffsets(ws?.revision_days_json);
              newRevs = buildRevisionBlocksForTopic({
                workspaceId: target.workspace_id,
                topic: updatedTopic,
                completedOnDay: target.day_index,
                revisionOffsets: revOffsets,
                existingBlocks: updated,
              });
              if (newRevs.length > 0) {
                for (const r of newRevs) insertStudyBlockRow(r);
                updated = [...updated, ...newRevs];
                queuedRevisionsCount = newRevs.length;
              }
            }
            nextUndoMap = pushTickSnapshot(nextUndoMap, {
              key: target.id,
              prevSubtopicsDone,
              prevMasteryStatus,
              createdRevisionIds: newRevs.map((r) => r.id),
              createdAtMs: Date.now(),
              addedPoints: comp.addedPoints,
            });
            setPref(TICK_UNDO_PREF_KEY, serializeTickSnapshots(nextUndoMap));
          } else {
            const popped = popTickSnapshot(nextUndoMap, target.id);
            nextUndoMap = popped.nextMap;
            setPref(TICK_UNDO_PREF_KEY, serializeTickSnapshots(nextUndoMap));

            const currentDone = parseStringList(topic.subtopics_done_json);
            const otherDonePts: string[] = [];
            for (const b of updated) {
              if (
                b.id !== target.id &&
                b.topic_id === topic.id &&
                b.status === 'DONE' &&
                (b.block_kind ?? 'STUDY') !== 'REVISION'
              ) {
                const pts = getBlockPoints(b);
                if (pts) otherDonePts.push(...pts);
              }
            }
            const addedByTick =
              popped.snapshot?.addedPoints ?? getBlockPoints(target) ?? [];
            const untick = computeUntickSessionSync({
              allPoints: allSubs,
              currentDonePoints: currentDone,
              addedByThisTick: addedByTick,
              otherDoneSessionPoints: otherDonePts,
            });
            const updatedTopic: DbCanonicalTopicRow = {
              ...topic,
              mastery_status: untick.nextMastery,
              subtopics_done_json: JSON.stringify(untick.nextDonePoints),
            };
            updateCanonicalTopicRow(updatedTopic);
            updateCanonicalTopicSubtopicsDone(topic.id, untick.nextDonePoints);
            nextTopics = s.canonicalTopics.map((ct) => (ct.id === topic.id ? updatedTopic : ct));

            const revIdsToDelete = computePendingRevisionIdsToDelete(popped.snapshot, updated);
            if (revIdsToDelete.length > 0) {
              const delSet = new Set(revIdsToDelete);
              for (const revId of revIdsToDelete) deleteStudyBlockRow(revId);
              updated = updated.filter((b) => !delSet.has(b.id));
            }
          }
        }
      }
    }

    set({
      studyBlocks: updated,
      courseClasses: nextClasses,
      canonicalTopics: nextTopics,
      lastUndoPush: null,
      toastUndo: nextStatus === 'DONE' ? { kind: 'TICK_BLOCK', blockId: target.id } : null,
      toastMessage: allDayDone
        ? `Day ${target.day_index} cleared.`
        : queuedRevisionsCount > 0
          ? `Done. ${queuedRevisionsCount} revision checks queued.`
          : nextStatus === 'DONE'
            ? 'Marked done.'
            : 'Restored prior progress.',
    });
    return { allDayDone, dayIndex: target.day_index };
  },

  pushBlockToTomorrow: (blockId) => {
    const s = get();
    const target = s.studyBlocks.find((b) => b.id === blockId);
    if (!target) return;
    const prevDay = target.day_index;
    const ws = s.workspaces.find((w) => w.id === target.workspace_id);
    const maxDay = getWorkspaceMaxDay(s.studyBlocks, ws);
    const nextRow: DbStudyBlockRow = {
      ...target,
      day_index: Math.min(maxDay, prevDay + 1),
      pushed_from_day: target.pushed_from_day ?? prevDay,
    };
    updateStudyBlockRow(nextRow);
    set({
      studyBlocks: s.studyBlocks.map((b) => (b.id === blockId ? nextRow : b)),
      lastUndoPush: { blockId, prevDay },
      toastUndo: { kind: 'PUSH', blockId, prevDay },
      toastMessage: `Pushed to Day ${nextRow.day_index}.`,
    });
  },

  moveBlockToDay: (blockId, targetDayIndex, label) => {
    const s = get();
    const target = s.studyBlocks.find((b) => b.id === blockId);
    if (!target || target.day_index === targetDayIndex) return;
    const prevDay = target.day_index;
    const nextRow: DbStudyBlockRow = {
      ...target,
      day_index: Math.max(1, targetDayIndex),
    };
    updateStudyBlockRow(nextRow);
    set({
      studyBlocks: s.studyBlocks.map((b) => (b.id === blockId ? nextRow : b)),
      lastUndoPush: { blockId, prevDay },
      toastUndo: { kind: 'PUSH', blockId, prevDay },
      toastMessage: label ?? `Moved to Day ${nextRow.day_index}.`,
    });
  },

  undoLastPush: () => {
    const s = get();
    if (!s.lastUndoPush) return;
    const { blockId, prevDay } = s.lastUndoPush;
    const target = s.studyBlocks.find((b) => b.id === blockId);
    if (!target) return;
    const restored: DbStudyBlockRow = { ...target, day_index: prevDay };
    updateStudyBlockRow(restored);
    set({
      studyBlocks: s.studyBlocks.map((b) => (b.id === blockId ? restored : b)),
      lastUndoPush: null,
      toastUndo: null,
      toastMessage: 'Restored block.',
    });
  },

  undoLastToastAction: () => {
    const s = get();
    const action = s.toastUndo;
    if (!action) {
      if (s.lastUndoPush) s.undoLastPush();
      return;
    }
    if (action.kind === 'PUSH') {
      const target = s.studyBlocks.find((b) => b.id === action.blockId);
      if (!target) {
        set({ toastUndo: null, lastUndoPush: null, toastMessage: null });
        return;
      }
      const restored: DbStudyBlockRow = { ...target, day_index: action.prevDay };
      updateStudyBlockRow(restored);
      set({
        studyBlocks: s.studyBlocks.map((b) => (b.id === action.blockId ? restored : b)),
        lastUndoPush: null,
        toastUndo: null,
        toastMessage: 'Restored block.',
      });
    } else if (action.kind === 'TICK_BLOCK') {
      const target = s.studyBlocks.find((b) => b.id === action.blockId);
      if (target && target.status === 'DONE') {
        s.toggleBlockDone(action.blockId);
      } else {
        set({ toastUndo: null, toastMessage: null });
      }
    } else if (action.kind === 'TICK_TOPIC') {
      const topic = s.canonicalTopics.find((t) => t.id === action.topicId);
      if (topic && computeTopicProgress(topic).isStrictlyDone) {
        s.cycleTopicMastery(action.topicId);
      } else {
        set({ toastUndo: null, toastMessage: null });
      }
    } else if (action.kind === 'DELETE_BLOCK') {
      insertStudyBlockRow(action.block);
      set({
        studyBlocks: [...s.studyBlocks.filter((b) => b.id !== action.block.id), action.block],
        toastUndo: null,
        toastMessage: 'Session restored.',
      });
    } else if (action.kind === 'REMOVE_PLAN') {
      insertStudyPlanRow(action.plan);
      for (const b of action.removedBlocks) insertStudyBlockRow(b);
      set({
        studyPlans: [action.plan, ...s.studyPlans.filter((p) => p.id !== action.plan.id)],
        studyBlocks: [...s.studyBlocks, ...action.removedBlocks],
        toastUndo: null,
        toastMessage: 'Plan restored.',
      });
    } else if (action.kind === 'RESPREAD_PLAN') {
      upsertStudyBlocksForWorkspace(action.workspaceId, action.prevBlocks);
      set({
        studyBlocks: [
          ...s.studyBlocks.filter((b) => b.workspace_id !== action.workspaceId),
          ...action.prevBlocks,
        ],
        toastUndo: null,
        toastMessage: 'Previous schedule restored.',
      });
    } else if (action.kind === 'CLEAR_UPCOMING') {
      for (const b of action.removedBlocks) insertStudyBlockRow(b);
      const restoredIds = new Set(action.removedBlocks.map((b) => b.id));
      set({
        studyBlocks: [
          ...s.studyBlocks.filter((b) => !restoredIds.has(b.id)),
          ...action.removedBlocks,
        ],
        toastUndo: null,
        toastMessage: 'Upcoming sessions restored.',
      });
    } else if (action.kind === 'UNDO_DAILY_NOTE') {
      const res = s.importBackupJson(action.backupJson);
      set({
        toastUndo: null,
        toastMessage: res.ok ? 'Daily note changes undone.' : res.message,
      });
    } else if (action.kind === 'CUSTOM_FN') {
      set({ toastUndo: null, toastMessage: null });
      action.undo();
    }
  },

  logExternalStudyBlock: ({ id, title, subject, mins, topicId, kind, markTopicDone, completedAtDateIso }) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const completedAtMs =
      completedAtDateIso && /^\d{4}-\d{2}-\d{2}$/.test(completedAtDateIso)
        ? new Date(`${completedAtDateIso}T12:00:00`).getTime()
        : Date.now();
    const newBlk: DbStudyBlockRow = {
      id,
      workspace_id: ws.id,
      day_index: Math.max(1, s.todayDayIndex),
      topic_id: topicId ?? null,
      title,
      subject,
      mins: Math.max(1, Math.round(mins)),
      status: 'DONE',
      completed_at: completedAtMs,
      pushed_from_day: null,
      class_number: null,
      is_custom: 0,
      block_kind: kind ?? 'STUDY',
      revision_step: null,
      track_kind: 'PRIMARY',
    };
    insertStudyBlockRow(newBlk);
    let nextTopics = s.canonicalTopics;
    if (markTopicDone && topicId) {
      const target = s.canonicalTopics.find((ct) => ct.id === topicId);
      if (target) {
        const allSubs = parseStringList(target.subtopics_json);
        const updated: DbCanonicalTopicRow = {
          ...target,
          mastery_status: 'SOLID',
          subtopics_done_json: JSON.stringify(allSubs),
        };
        updateCanonicalTopicRow(updated);
        updateCanonicalTopicSubtopicsDone(updated.id, allSubs);
        nextTopics = s.canonicalTopics.map((ct) => (ct.id === target.id ? updated : ct));
      }
    }
    set({
      studyBlocks: [...s.studyBlocks.filter((b) => b.id !== id), newBlk],
      canonicalTopics: nextTopics,
    });
  },

  removeExternalStudyBlock: (blockId) => {
    const s = get();
    deleteStudyBlockRow(blockId);
    set({
      studyBlocks: s.studyBlocks.filter((b) => b.id !== blockId),
    });
  },

  reconcileTopicMasteryOnUndo: (topicId, hasOtherDoneCardsForTopic) => {
    if (hasOtherDoneCardsForTopic) return;
    const s = get();
    const target = s.canonicalTopics.find((ct) => ct.id === topicId);
    if (!target || target.mastery_status !== 'SOLID') return;
    const hasRemainingDoneBlock = s.studyBlocks.some(
      (b) => b.workspace_id === s.activeWorkspaceId && b.topic_id === topicId && b.status === 'DONE',
    );
    if (hasRemainingDoneBlock) return;
    const updated: DbCanonicalTopicRow = {
      ...target,
      mastery_status: 'TODO',
      subtopics_done_json: '[]',
    };
    updateCanonicalTopicRow(updated);
    updateCanonicalTopicSubtopicsDone(updated.id, []);
    set({
      canonicalTopics: s.canonicalTopics.map((ct) => (ct.id === target.id ? updated : ct)),
    });
  },

  markTopicDoneByIdOrTitle: (topicId, titleFallback) => {
    const s = get();
    const norm = (str: string) => str.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ');
    const target =
      s.canonicalTopics.find((ct) => ct.id === topicId) ??
      (titleFallback
        ? s.canonicalTopics.find(
            (ct) => norm(ct.title) === norm(titleFallback) || norm(ct.title).includes(norm(titleFallback)),
          )
        : undefined);
    if (!target) return;
    const allSubs = parseStringList(target.subtopics_json);
    const updated: DbCanonicalTopicRow = {
      ...target,
      mastery_status: 'SOLID',
      subtopics_done_json: JSON.stringify(allSubs),
    };
    updateCanonicalTopicRow(updated);
    updateCanonicalTopicSubtopicsDone(updated.id, allSubs);
    set({
      canonicalTopics: s.canonicalTopics.map((ct) => (ct.id === target.id ? updated : ct)),
    });
  },

  toggleTopicLearned: (topicId) => {
    const s = get();
    let target = s.canonicalTopics.find((ct) => ct.id === topicId);
    let nextTopics = s.canonicalTopics;
    let nextLinks = s.workspaceTopics;

    // Defensive recovery: if a known seed topic is missing from canonical_topics (e.g. restored old backup), upsert it first.
    if (!target) {
      const sem3 = SEM3_CLEAN_CHAPTERS.find((c) => c.id === topicId);
      const tri = TRI_EXAM_TOPICS.find((tp) => tp.id === topicId);
      if (sem3) {
        const stake = SEM3_EXAM_STAKES.find((st) => st.courseCode === sem3.courseCode);
        const incTopics = getIncTopicsForCleanChapter(sem3);
        const row: DbCanonicalTopicRow = {
          id: sem3.id,
          title: sem3.title,
          subject: sem3.subjectShort,
          yield_marks: 1,
          est_hours: sem3.defaultMins / 60,
          mastery_status: 'TODO',
          skipped: 0,
          pdf_uri: null,
          pdf_page: null,
          subtopics_json: JSON.stringify(incTopics),
          subtopics_done_json: '[]',
          pyq_frequency_label: sem3.unitLabel,
          trap_2026_note: stake?.stakeDetail ?? null,
          course_guidance: sem3.courseCode,
          is_custom: 0,
          is_customized: 0,
          is_high_yield: stake?.stakePill === '75M Univ' ? 1 : 0,
          priority_order: 99,
        };
        upsertCustomCanonicalTopic(row, s.activeWorkspaceId, 0, stake?.stakePill === '75M Univ' ? 2 : 1);
        target = row;
        nextTopics = [...nextTopics, row];
        nextLinks = [
          ...nextLinks,
          { workspace_id: s.activeWorkspaceId, topic_id: row.id, is_delta: 0, exam_weight: stake?.stakePill === '75M Univ' ? 2 : 1 },
        ];
      } else if (tri) {
        const row: DbCanonicalTopicRow = {
          id: tri.id,
          title: tri.title,
          subject: tri.subject,
          yield_marks: tri.yieldMarks,
          est_hours: tri.estHours,
          mastery_status: 'TODO',
          skipped: 0,
          pdf_uri: null,
          pdf_page: null,
          subtopics_json: JSON.stringify(tri.subtopics),
          subtopics_done_json: '[]',
          pyq_frequency_label: tri.moduleLabel,
          trap_2026_note: tri.beyondSyllabusNote,
          course_guidance: tri.sourceLabel,
          is_custom: 0,
          is_customized: 0,
          is_high_yield: tri.tier === 1 ? 1 : 0,
          priority_order: 99,
        };
        upsertCustomCanonicalTopic(row, s.activeWorkspaceId, 0, tri.tier === 1 ? 2 : 1);
        target = row;
        nextTopics = [...nextTopics, row];
        nextLinks = [
          ...nextLinks,
          { workspace_id: s.activeWorkspaceId, topic_id: row.id, is_delta: 0, exam_weight: tri.tier === 1 ? 2 : 1 },
        ];
      } else {
        const inc = findIncAtomicSeedById(topicId);
        if (!inc) return;
        const row: DbCanonicalTopicRow = {
          id: inc.id,
          title: inc.title,
          subject: inc.subject,
          yield_marks: inc.isUniversity ? 2 : 1,
          est_hours: inc.estHours,
          mastery_status: 'TODO',
          skipped: 0,
          pdf_uri: null,
          pdf_page: null,
          subtopics_json: JSON.stringify([inc.title]),
          subtopics_done_json: '[]',
          pyq_frequency_label: inc.unitHeaderLabel,
          trap_2026_note: inc.mandatoryNote,
          course_guidance: inc.guidance,
          is_custom: 0,
          is_customized: 0,
          is_high_yield: inc.isUniversity ? 1 : 0,
          priority_order: 99,
        };
        upsertCustomCanonicalTopic(row, s.activeWorkspaceId, 0, inc.isUniversity ? 2 : 1);
        target = row;
        nextTopics = [...nextTopics, row];
        nextLinks = [
          ...nextLinks,
          { workspace_id: s.activeWorkspaceId, topic_id: row.id, is_delta: 0, exam_weight: inc.isUniversity ? 2 : 1 },
        ];
      }
    }

    const nextSolid = target.mastery_status !== 'SOLID';
    const allSubs = parseStringList(target.subtopics_json);
    const updated: DbCanonicalTopicRow = {
      ...target,
      mastery_status: nextSolid ? 'SOLID' : 'TODO',
      subtopics_done_json: nextSolid ? JSON.stringify(allSubs) : '[]',
    };
    updateCanonicalTopicRow(updated);
    updateCanonicalTopicSubtopicsDone(updated.id, nextSolid ? allSubs : []);

    const updatedById = new Map<string, DbCanonicalTopicRow>([[updated.id, updated]]);

    // 2-way Her bridge: toggling a clean s3c_* chapter also syncs its mapped official inc_s3_* atomic points.
    const mappedAtomics = getAtomicIdsForCleanChapterId(updated.id);
    if (mappedAtomics.length > 0) {
      for (const aId of mappedAtomics) {
        let aRow = nextTopics.find((ct) => ct.id === aId);
        if (!aRow) {
          const inc = findIncAtomicSeedById(aId);
          if (!inc) continue;
          aRow = {
            id: inc.id,
            title: inc.title,
            subject: inc.subject,
            yield_marks: inc.isUniversity ? 2 : 1,
            est_hours: inc.estHours,
            mastery_status: 'TODO',
            skipped: 0,
            pdf_uri: null,
            pdf_page: null,
            subtopics_json: JSON.stringify([inc.title]),
            subtopics_done_json: '[]',
            pyq_frequency_label: inc.unitHeaderLabel,
            trap_2026_note: inc.mandatoryNote,
            course_guidance: inc.guidance,
            is_custom: 0,
            is_customized: 0,
            is_high_yield: inc.isUniversity ? 1 : 0,
            priority_order: 99,
          };
          upsertCustomCanonicalTopic(aRow, s.activeWorkspaceId, 0, inc.isUniversity ? 2 : 1);
          nextTopics = [...nextTopics, aRow];
          nextLinks = [
            ...nextLinks,
            { workspace_id: s.activeWorkspaceId, topic_id: aRow.id, is_delta: 0, exam_weight: inc.isUniversity ? 2 : 1 },
          ];
        }
        const aSubs = parseStringList(aRow.subtopics_json);
        const aUpdated: DbCanonicalTopicRow = {
          ...aRow,
          mastery_status: nextSolid ? 'SOLID' : 'TODO',
          subtopics_done_json: nextSolid ? JSON.stringify(aSubs) : '[]',
        };
        updateCanonicalTopicRow(aUpdated);
        updateCanonicalTopicSubtopicsDone(aUpdated.id, nextSolid ? aSubs : []);
        updatedById.set(aUpdated.id, aUpdated);
      }
    }

    set({
      canonicalTopics: nextTopics.map((ct) => updatedById.get(ct.id) ?? ct),
      workspaceTopics: nextLinks,
    });
  },

  showToastWithUndo: (message, undoFn) => {
    set({
      toastMessage: message,
      toastUndo: undoFn ? { kind: 'CUSTOM_FN', undo: undoFn } : null,
      lastUndoPush: null,
    });
  },

  absorbWeek: (currentDay) => {
    const s = get();
    const wsBlocks = s.studyBlocks.filter((b) => b.workspace_id === s.activeWorkspaceId);
    const absorbed = absorbMissedThisWeek(wsBlocks, currentDay);
    upsertStudyBlocksForWorkspace(s.activeWorkspaceId, absorbed);
    const others = s.studyBlocks.filter((b) => b.workspace_id !== s.activeWorkspaceId);
    set({
      studyBlocks: [...others, ...absorbed],
      toastMessage: 'Absorbed missed blocks across remaining days this week.',
    });
  },

  rippleDates: (currentDay) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    const wsBlocks = s.studyBlocks.filter((b) => b.workspace_id === s.activeWorkspaceId);
    const maxDay = getWorkspaceMaxDay(wsBlocks, ws);
    const rippled = rippleBlocksForward(wsBlocks, currentDay, maxDay);
    upsertStudyBlocksForWorkspace(s.activeWorkspaceId, rippled);
    const others = s.studyBlocks.filter((b) => b.workspace_id !== s.activeWorkspaceId);
    set({
      studyBlocks: [...others, ...rippled],
      toastMessage: 'Rippled uncompleted blocks forward by 1 day.',
    });
  },

  stepVocab: (field, delta) => {
    const s = get();
    const todayIso = getLogicalStudyDate();
    const cur = s.vocabDaily.find((v) => v.date_iso === todayIso) ?? {
      date_iso: todayIso,
      words_count: 0,
      idioms_count: 0,
    };
    const next: DbVocabDailyRow = {
      date_iso: todayIso,
      words_count:
        field === 'words' ? Math.max(0, cur.words_count + delta) : cur.words_count,
      idioms_count:
        field === 'idioms' ? Math.max(0, cur.idioms_count + delta) : cur.idioms_count,
    };
    upsertVocabRow(next);
    const exists = s.vocabDaily.some((v) => v.date_iso === todayIso);
    set({
      vocabDaily: exists
        ? s.vocabDaily.map((v) => (v.date_iso === todayIso ? next : v))
        : [...s.vocabDaily, next],
    });
  },

  setPaceWeeks: (weeks) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const nextWs: DbWorkspaceRow = { ...ws, pace_weeks: weeks };
    updateWorkspaceRow(nextWs);
    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
      toastMessage: `Core Prep sprint set to ${weeks} weeks. Tap Auto-plan to apply.`,
    });
  },

  setWorkspaceExamDate: (examDate) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const trimmed = examDate?.trim() || null;
    const nextWs: DbWorkspaceRow = { ...ws, exam_date: trimmed };
    updateWorkspaceRow(nextWs);
    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
      toastMessage: trimmed
        ? `Exam countdown set to ${trimmed}.`
        : 'Exam countdown cleared.',
    });
  },

  appendMaintenanceLoopWeek: () => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const wsBlocks = s.studyBlocks.filter((b) => b.workspace_id === ws.id);
    const maxDay = wsBlocks.reduce((m, b) => Math.max(m, b.day_index), 0);
    const startDayIndex = maxDay + 1;
    const existingMlWeeks = new Set(
      wsBlocks
        .filter((b) => b.id.startsWith(`ml_${ws.id}_`))
        .map((b) => b.id.split('_')[2]),
    ).size;
    const loopBlocks = buildMaintenanceLoopWeek({
      workspace: ws,
      startDayIndex,
      canonicalTopics: s.canonicalTopics,
      workspaceTopics: s.workspaceTopics,
      weekNumber: existingMlWeeks + 1,
    });
    const combined = [...wsBlocks, ...loopBlocks];
    upsertStudyBlocksForWorkspace(ws.id, combined);
    set({
      studyBlocks: [...s.studyBlocks.filter((b) => b.workspace_id !== ws.id), ...combined],
      toastMessage: `Added Mocks & Revision Week (Days ${startDayIndex}–${startDayIndex + 6}).`,
    });
  },

  toggleEmergencyMode: () => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const nextVal = ws.emergency_mode === 1 ? 0 : 1;
    const nextWs: DbWorkspaceRow = { ...ws, emergency_mode: nextVal };
    updateWorkspaceRow(nextWs);

    let nextBlocks = s.studyBlocks;
    if (nextVal === 1) {
      const enriched = projectWorkspaceTopics({
        workspaceId: ws.id,
        canonicalTopics: s.canonicalTopics,
        workspaceTopics: s.workspaceTopics,
      });
      const top60 = getTop60HighYieldTopicIds(enriched);
      const wsBlocks = s.studyBlocks.filter((b) => b.workspace_id === ws.id);
      const pruned = applySevenDayEmergencyPrune(wsBlocks, top60, s.selectedDayIndex);
      upsertStudyBlocksForWorkspace(ws.id, pruned);
      nextBlocks = [...s.studyBlocks.filter((b) => b.workspace_id !== ws.id), ...pruned];
    }

    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
      studyBlocks: nextBlocks,
      toastMessage:
        nextVal === 1
          ? '7-Day Emergency Mode active: pruned to top 60% High-Yield Core.'
          : 'Emergency Mode turned off.',
    });
  },

  setWorkspaceStartDate: (startDate) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const nextWs: DbWorkspaceRow = { ...ws, start_date: startDate };
    updateWorkspaceRow(nextWs);
    const todayInfo = computeTodayDayIndex(startDate, getLogicalStudyDate(Date.now()));
    setPref('selected_day', String(todayInfo.todayDay));
    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
      todayDayIndex: todayInfo.todayDay,
      startsInDays: todayInfo.startsInDays,
      selectedDayIndex: todayInfo.todayDay,
      toastMessage: `Start date updated to ${startDate}.`,
    });
  },

  cycleTopicMastery: (topicId) => {
    const s = get();
    const topic = s.canonicalTopics.find((t) => t.id === topicId);
    if (!topic) return;
    const prog = computeTopicProgress(topic);
    const markingDone = !prog.isStrictlyDone;
    const prevUndoMap = parseTickSnapshots(getPref(TICK_UNDO_PREF_KEY, ''));
    let nextUndoMap = prevUndoMap;
    let nextBlocks = s.studyBlocks;
    let queuedRevs = 0;
    let nextTopic: DbCanonicalTopicRow;

    if (markingDone) {
      const prevSubtopicsDone = prog.doneList;
      const prevMasteryStatus = topic.mastery_status;
      nextTopic = {
        ...topic,
        mastery_status: 'SOLID',
        subtopics_done_json: JSON.stringify(prog.subtopics),
      };
      updateCanonicalTopicRow(nextTopic);
      updateCanonicalTopicSubtopicsDone(topicId, prog.subtopics);

      const targetBlk =
        nextBlocks.find(
          (b) =>
            b.workspace_id === s.activeWorkspaceId &&
            b.topic_id === topicId &&
            (b.block_kind ?? 'STUDY') !== 'REVISION' &&
            b.day_index === s.selectedDayIndex &&
            b.status === 'PENDING',
        ) ??
        nextBlocks.find(
          (b) =>
            b.workspace_id === s.activeWorkspaceId &&
            b.topic_id === topicId &&
            (b.block_kind ?? 'STUDY') !== 'REVISION' &&
            b.status === 'PENDING',
        );
      if (targetBlk) {
        const doneBlk: DbStudyBlockRow = { ...targetBlk, status: 'DONE', completed_at: Date.now() };
        updateStudyBlockRow(doneBlk);
        nextBlocks = nextBlocks.map((b) => (b.id === doneBlk.id ? doneBlk : b));
      }
      const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
      const revOffsets = parseRevisionOffsets(ws?.revision_days_json);
      const newRevs = buildRevisionBlocksForTopic({
        workspaceId: s.activeWorkspaceId,
        topic: nextTopic,
        completedOnDay: targetBlk?.day_index ?? s.selectedDayIndex,
        revisionOffsets: revOffsets,
        existingBlocks: nextBlocks,
      });
      if (newRevs.length > 0) {
        for (const r of newRevs) insertStudyBlockRow(r);
        nextBlocks = [...nextBlocks, ...newRevs];
        queuedRevs = newRevs.length;
      }
      nextUndoMap = pushTickSnapshot(nextUndoMap, {
        key: topicId,
        prevSubtopicsDone,
        prevMasteryStatus,
        createdRevisionIds: newRevs.map((r) => r.id),
        createdAtMs: Date.now(),
      });
      setPref(TICK_UNDO_PREF_KEY, serializeTickSnapshots(nextUndoMap));
    } else {
      const popped = popTickSnapshot(nextUndoMap, topicId);
      nextUndoMap = popped.nextMap;
      setPref(TICK_UNDO_PREF_KEY, serializeTickSnapshots(nextUndoMap));

      const restoredSubs = popped.snapshot ? popped.snapshot.prevSubtopicsDone : [];
      const restoredMastery: DbCanonicalTopicRow['mastery_status'] = popped.snapshot
        ? popped.snapshot.prevMasteryStatus
        : 'TODO';
      nextTopic = {
        ...topic,
        mastery_status: restoredMastery,
        subtopics_done_json: JSON.stringify(restoredSubs),
      };
      updateCanonicalTopicRow(nextTopic);
      updateCanonicalTopicSubtopicsDone(topicId, restoredSubs);

      const revIdsToDelete = computePendingRevisionIdsToDelete(popped.snapshot, nextBlocks);
      if (revIdsToDelete.length > 0) {
        const delSet = new Set(revIdsToDelete);
        for (const revId of revIdsToDelete) deleteStudyBlockRow(revId);
        nextBlocks = nextBlocks.filter((b) => !delSet.has(b.id));
      }

      nextBlocks = nextBlocks.map((b) => {
        if (
          b.workspace_id === s.activeWorkspaceId &&
          b.topic_id === topicId &&
          (b.block_kind ?? 'STUDY') !== 'REVISION' &&
          b.status === 'DONE' &&
          b.day_index === s.selectedDayIndex
        ) {
          const reopened: DbStudyBlockRow = { ...b, status: 'PENDING', completed_at: null };
          updateStudyBlockRow(reopened);
          return reopened;
        }
        return b;
      });
    }

    set({
      canonicalTopics: s.canonicalTopics.map((t) => (t.id === topicId ? nextTopic : t)),
      studyBlocks: nextBlocks,
      lastUndoPush: null,
      toastUndo: markingDone ? { kind: 'TICK_TOPIC', topicId } : null,
      toastMessage:
        queuedRevs > 0
          ? `Topic done. ${queuedRevs} revision checks queued.`
          : markingDone
            ? 'Topic marked done.'
            : 'Restored prior topic progress.',
    });
  },

  toggleTopicSkipped: (topicId) => {
    const s = get();
    const topic = s.canonicalTopics.find((t) => t.id === topicId);
    if (!topic) return;
    const nextTopic: DbCanonicalTopicRow = {
      ...topic,
      skipped: topic.skipped === 1 ? 0 : 1,
    };
    updateCanonicalTopicRow(nextTopic);
    set({
      canonicalTopics: s.canonicalTopics.map((t) => (t.id === topicId ? nextTopic : t)),
    });
  },

  attachTopicPdf: (topicId, pdfUri, pdfPage) => {
    const s = get();
    const topic = s.canonicalTopics.find((t) => t.id === topicId);
    if (!topic) return;
    const nextTopic: DbCanonicalTopicRow = {
      ...topic,
      pdf_uri: pdfUri,
      pdf_page: pdfPage,
    };
    updateCanonicalTopicRow(nextTopic);
    set({
      canonicalTopics: s.canonicalTopics.map((t) => (t.id === topicId ? nextTopic : t)),
      toastMessage: pdfPage ? `Linked PDF at p.${pdfPage}.` : 'Linked local PDF.',
    });
  },

  saveCheatSheet: (subjectId, markdown) => {
    const s = get();
    const row: DbCheatSheetRow = {
      subject_id: subjectId,
      markdown_content: markdown,
      updated_at: Date.now(),
    };
    upsertCheatSheetRow(row);
    const exists = s.cheatSheets.some((c) => c.subject_id === subjectId);
    set({
      cheatSheets: exists
        ? s.cheatSheets.map((c) => (c.subject_id === subjectId ? row : c))
        : [...s.cheatSheets, row],
      toastMessage: `Saved ${subjectId} cheat sheet offline.`,
    });
  },

  rebuildProgressivePlan: () => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const merged = compileProgressiveCurriculum({
      workspace: ws,
      canonicalTopics: s.canonicalTopics,
      workspaceTopics: s.workspaceTopics,
      existingBlocks: s.studyBlocks,
      preserveDone: true,
      startFromDay: s.selectedDayIndex,
      subjectConfigs: s.subjectConfigs,
      courseClasses: s.courseClasses,
    });
    upsertStudyBlocksForWorkspace(ws.id, merged);
    set({
      studyBlocks: [...s.studyBlocks.filter((b) => b.workspace_id !== ws.id), ...merged],
      toastMessage: 'Rebuilt progressive plan (DONE & custom blocks preserved).',
    });
  },

  configureSubjectMode: ({ subjectId, trackingMode, courseName, totalClasses, classesPerDay }) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const safeTotal = Math.max(1, Math.min(500, Math.floor(totalClasses || 90)));
    const safePace = Math.max(1, Math.min(6, Math.floor(classesPerDay || 1)));
    const cfg: DbSubjectConfigRow = {
      workspace_id: ws.id,
      subject_id: subjectId,
      tracking_mode: trackingMode,
      course_name: courseName.trim(),
      total_classes: safeTotal,
      classes_per_day: safePace,
    };
    upsertSubjectConfigRow(cfg);

    const othersCfg = s.subjectConfigs.filter(
      (c) => !(c.workspace_id === ws.id && c.subject_id === subjectId),
    );
    const nextConfigs = [...othersCfg, cfg];
    let nextClasses = s.courseClasses;
    let nextBlocks = s.studyBlocks;

    if (trackingMode === 'class_based') {
      const existingForSub = s.courseClasses.filter(
        (c) => c.workspace_id === ws.id && c.subject_id === subjectId,
      );
      const generated = buildInitialCourseClasses(cfg, existingForSub);
      upsertCourseClassBatch(generated);
      trimPendingCourseClassesAbove(ws.id, subjectId, safeTotal);
      const keptCls = s.courseClasses.filter(
        (c) =>
          !(c.workspace_id === ws.id && c.subject_id === subjectId) ||
          c.class_number <= safeTotal ||
          c.status === 'DONE',
      );
      const mergedMap = new Map<string, DbCourseClassRow>();
      for (const c of keptCls) mergedMap.set(c.id, c);
      for (const c of generated) {
        if (!mergedMap.has(c.id)) mergedMap.set(c.id, c);
      }
      nextClasses = Array.from(mergedMap.values()).sort((a, b) => a.class_number - b.class_number);

      const wsBlocks = s.studyBlocks.filter((b) => b.workspace_id === ws.id);
      const totalDays = getWorkspaceMaxDay(wsBlocks, ws);
      const reconciled = reconcileFutureClassBlocks({
        allBlocks: wsBlocks,
        config: cfg,
        classes: nextClasses,
        startFromDay: s.selectedDayIndex,
        totalDays,
        isDated: ws.is_dated === 1,
        taperDays: ws.taper_days ?? 10,
      });
      upsertStudyBlocksForWorkspace(ws.id, reconciled);
      nextBlocks = [...s.studyBlocks.filter((b) => b.workspace_id !== ws.id), ...reconciled];
    } else {
      const merged = compileProgressiveCurriculum({
        workspace: ws,
        canonicalTopics: s.canonicalTopics,
        workspaceTopics: s.workspaceTopics,
        existingBlocks: s.studyBlocks,
        preserveDone: true,
        startFromDay: s.selectedDayIndex,
        subjectConfigs: nextConfigs,
        courseClasses: nextClasses,
      });
      upsertStudyBlocksForWorkspace(ws.id, merged);
      nextBlocks = [...s.studyBlocks.filter((b) => b.workspace_id !== ws.id), ...merged];
    }

    set({
      subjectConfigs: nextConfigs,
      courseClasses: nextClasses,
      studyBlocks: nextBlocks,
      toastMessage:
        trackingMode === 'class_based'
          ? `${subjectId} set to Class Mode (${cfg.course_name || subjectId} · ${safeTotal} classes).`
          : `${subjectId} set to Topic Mode.`,
    });
  },

  updateCourseClass: (params) => {
    const s = get();
    const prev = s.courseClasses.find((c) => c.id === params.classId);
    if (!prev) return;
    const nextRow: DbCourseClassRow = {
      ...prev,
      title: params.title !== undefined ? params.title.trim() : prev.title,
      notes: params.notes !== undefined ? params.notes : prev.notes,
      status: params.status !== undefined ? params.status : prev.status,
      revised: params.revised !== undefined ? params.revised : prev.revised,
      linked_topic_ids_json:
        params.linkedTopicIds !== undefined
          ? JSON.stringify(params.linkedTopicIds)
          : prev.linked_topic_ids_json,
      pdf_uri: params.pdfUri !== undefined ? params.pdfUri : prev.pdf_uri,
      pdf_page: params.pdfPage !== undefined ? params.pdfPage : prev.pdf_page,
      completed_at:
        params.status !== undefined
          ? params.status === 'DONE'
            ? Date.now()
            : null
          : prev.completed_at,
    };
    upsertCourseClassRow(nextRow);
    const nextClasses = s.courseClasses.map((c) => (c.id === prev.id ? nextRow : c));

    let nextBlocks = s.studyBlocks;
    const cfg = s.subjectConfigs.find(
      (c) =>
        c.workspace_id === prev.workspace_id &&
        c.subject_id === prev.subject_id &&
        c.tracking_mode === 'class_based',
    );
    if (cfg) {
      // Update any existing pending block label for this exact class, and if status changed, reconcile future days
      const formatted = formatCourseClassTitle(
        cfg.course_name,
        prev.subject_id,
        prev.class_number,
        nextRow.title,
      );
      if (params.title !== undefined) {
        nextBlocks = s.studyBlocks.map((b) => {
          if (
            b.workspace_id === prev.workspace_id &&
            b.subject === prev.subject_id &&
            b.class_number === prev.class_number &&
            b.status === 'PENDING' &&
            (b.is_custom ?? 0) !== 1
          ) {
            const renamed = { ...b, title: formatted };
            updateStudyBlockRow(renamed);
            return renamed;
          }
          return b;
        });
      }
      if (params.status !== undefined && params.status !== prev.status) {
        const ws = s.workspaces.find((w) => w.id === prev.workspace_id);
        const wsBlocks = nextBlocks
          .filter((b) => b.workspace_id === prev.workspace_id)
          .map((b) =>
            b.subject === prev.subject_id && b.class_number === prev.class_number
              ? {
                  ...b,
                  status: nextRow.status,
                  completed_at: nextRow.completed_at,
                }
              : b,
          );
        const totalDays = getWorkspaceMaxDay(wsBlocks, ws);
        const startDay = nextRow.status === 'DONE' ? s.selectedDayIndex + 1 : s.selectedDayIndex;
        const reconciled = reconcileFutureClassBlocks({
          allBlocks: wsBlocks,
          config: cfg,
          classes: nextClasses,
          startFromDay: startDay,
          totalDays,
          isDated: ws?.is_dated === 1,
          taperDays: ws?.taper_days ?? 10,
        });
        upsertStudyBlocksForWorkspace(prev.workspace_id, reconciled);
        nextBlocks = [...nextBlocks.filter((b) => b.workspace_id !== prev.workspace_id), ...reconciled];
      }
    }

    set({ courseClasses: nextClasses, studyBlocks: nextBlocks });
  },

  addCustomTopic: ({
    title,
    subject,
    yieldMarks,
    estHours,
    subtopics = [],
    courseGuidance = null,
    isHighYield = false,
    isDelta = false,
  }) => {
    const s = get();
    const id = `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const maxOrder = s.canonicalTopics
      .filter((t) => t.subject === subject)
      .reduce((m, t) => Math.max(m, t.priority_order ?? 100), 100);
    const topic: DbCanonicalTopicRow = {
      id,
      title: title.trim(),
      subject,
      yield_marks: Math.max(0.5, Number(yieldMarks) || 2),
      est_hours: Math.max(0.5, Number(estHours) || 2),
      mastery_status: 'TODO',
      skipped: 0,
      pdf_uri: null,
      pdf_page: null,
      diagnostic_band: null,
      subtopics_json: JSON.stringify(subtopics.map((x) => x.trim()).filter(Boolean)),
      subtopics_done_json: '[]',
      pyq_frequency_label: 'Custom',
      trap_2026_note: null,
      course_guidance: courseGuidance,
      is_custom: 1,
      is_customized: 1,
      is_high_yield: isHighYield ? 1 : 0,
      priority_order: maxOrder + 10,
    };
    const wt: DbWorkspaceTopicRow = {
      workspace_id: s.activeWorkspaceId,
      topic_id: id,
      is_delta: isDelta ? 1 : 0,
      exam_weight: 1,
    };
    upsertCustomCanonicalTopic(topic, s.activeWorkspaceId, wt.is_delta, 1);
    set({
      canonicalTopics: [...s.canonicalTopics, topic],
      workspaceTopics: [...s.workspaceTopics, wt],
      toastMessage: `Added topic "${topic.title}".`,
    });
  },

  updateTopicDetails: ({
    topicId,
    title,
    subject,
    yieldMarks,
    estHours,
    subtopics,
    courseGuidance,
    isHighYield,
    isDelta,
    skipped,
  }) => {
    const s = get();
    const prev = s.canonicalTopics.find((t) => t.id === topicId);
    if (!prev) return;
    const nextTopic: DbCanonicalTopicRow = {
      ...prev,
      title: title.trim() || prev.title,
      subject: subject || prev.subject,
      yield_marks: Math.max(0.5, Number(yieldMarks) || prev.yield_marks),
      est_hours: Math.max(0.5, Number(estHours) || prev.est_hours),
      subtopics_json:
        subtopics !== undefined
          ? JSON.stringify(subtopics.map((x) => x.trim()).filter(Boolean))
          : prev.subtopics_json,
      course_guidance: courseGuidance !== undefined ? courseGuidance : prev.course_guidance,
      is_high_yield: isHighYield !== undefined ? (isHighYield ? 1 : 0) : prev.is_high_yield,
      skipped: skipped !== undefined ? skipped : prev.skipped,
      is_customized: 1,
    };
    updateCanonicalTopicDetails(nextTopic);

    let nextWt = s.workspaceTopics;
    if (isDelta !== undefined) {
      updateWorkspaceTopicDelta(s.activeWorkspaceId, topicId, isDelta ? 1 : 0);
      nextWt = s.workspaceTopics.map((wt) =>
        wt.workspace_id === s.activeWorkspaceId && wt.topic_id === topicId
          ? { ...wt, is_delta: isDelta ? 1 : 0 }
          : wt,
      );
    }

    set({
      canonicalTopics: s.canonicalTopics.map((t) => (t.id === topicId ? nextTopic : t)),
      workspaceTopics: nextWt,
      toastMessage: `Updated "${nextTopic.title}".`,
    });
  },

  moveTopicPriority: (topicId, direction) => {
    const s = get();
    const target = s.canonicalTopics.find((t) => t.id === topicId);
    if (!target) return;
    const linkedIds = new Set(
      s.workspaceTopics
        .filter((wt) => wt.workspace_id === s.activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    const sameSubject = s.canonicalTopics.filter(
      (t) => t.subject === target.subject && linkedIds.has(t.id),
    );
    const updates = reorderTopicPriorityList(sameSubject, topicId, direction);
    if (updates.length === 0) return;
    updateTopicsPriorityOrderBatch(updates);
    const map = new Map(updates.map((u) => [u.id, u.priority_order]));
    set({
      canonicalTopics: s.canonicalTopics.map((t) =>
        map.has(t.id) ? { ...t, priority_order: map.get(t.id), is_customized: 1 } : t,
      ),
    });
  },

  deleteCustomTopic: (topicId) => {
    const s = get();
    const target = s.canonicalTopics.find((t) => t.id === topicId);
    if (!target || (target.is_custom ?? 0) !== 1) return;
    deleteCustomTopicById(topicId);
    set({
      canonicalTopics: s.canonicalTopics.filter((t) => t.id !== topicId),
      workspaceTopics: s.workspaceTopics.filter((wt) => wt.topic_id !== topicId),
      toastMessage: `Deleted custom topic "${target.title}".`,
    });
  },

  saveInlineCustomTopic: ({
    id,
    subject,
    unitOrModuleLabel,
    title,
    note,
    mins = 45,
    courseGuidance,
  }) => {
    const s = get();
    const cleanTitle = title.trim();
    if (!cleanTitle) return null;
    const cleanSubject = subject.trim() || 'General';
    const cleanUnit = unitOrModuleLabel.trim() || 'Custom';
    const cleanNote = note?.trim() || null;
    const safeMins = Math.max(15, Math.min(180, Math.round(mins)));
    const estHours = Math.round((safeMins / 60) * 100) / 100;

    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    const prof = ws ? parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm) : null;
    const isHer = Boolean(
      prof && (prof.personalRole === 'her_nursing' || isNursingWorkspaceProfile(prof)),
    );
    const sem = prof?.nursingSemester ?? 3;

    if (id) {
      const prev = s.canonicalTopics.find((ct) => ct.id === id);
      if (!prev || (prev.is_custom ?? 0) !== 1) return null;
      const updated: DbCanonicalTopicRow = {
        ...prev,
        title: cleanTitle,
        subject: cleanSubject,
        est_hours: estHours,
        pyq_frequency_label: cleanUnit,
        trap_2026_note: cleanNote,
        subtopics_json: JSON.stringify([cleanTitle]),
        course_guidance: courseGuidance ?? prev.course_guidance,
        is_customized: 1,
      };
      upsertCustomCanonicalTopic(updated, s.activeWorkspaceId, 0, 1);
      set({
        canonicalTopics: s.canonicalTopics.map((ct) => (ct.id === id ? updated : ct)),
        toastMessage: `Updated "${cleanTitle}".`,
      });
      return updated;
    }

    const prefix = isHer ? `cust_her_s${sem}_` : 'cust_his_';
    const newId = `${prefix}${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const maxOrder = s.canonicalTopics
      .filter((t) => t.subject === cleanSubject)
      .reduce((m, t) => Math.max(m, t.priority_order ?? 100), 100);
    const row: DbCanonicalTopicRow = {
      id: newId,
      title: cleanTitle,
      subject: cleanSubject,
      yield_marks: 1,
      est_hours: estHours,
      mastery_status: 'TODO',
      skipped: 0,
      pdf_uri: null,
      pdf_page: null,
      diagnostic_band: null,
      subtopics_json: JSON.stringify([cleanTitle]),
      subtopics_done_json: '[]',
      pyq_frequency_label: cleanUnit,
      trap_2026_note: cleanNote,
      course_guidance: courseGuidance ?? (isHer ? `SEM ${sem}` : null),
      is_custom: 1,
      is_customized: 1,
      is_high_yield: 0,
      priority_order: maxOrder + 10,
    };
    const wt: DbWorkspaceTopicRow = {
      workspace_id: s.activeWorkspaceId,
      topic_id: newId,
      is_delta: 0,
      exam_weight: 1,
    };
    upsertCustomCanonicalTopic(row, s.activeWorkspaceId, 0, 1);
    set({
      canonicalTopics: [...s.canonicalTopics, row],
      workspaceTopics: [...s.workspaceTopics, wt],
      toastMessage: `Added "${cleanTitle}".`,
    });
    return row;
  },

  deleteInlineCustomTopic: (topicId) => {
    const s = get();
    const target = s.canonicalTopics.find((ct) => ct.id === topicId);
    if (!target || (target.is_custom ?? 0) !== 1) return false;
    deleteCustomTopicById(topicId);
    useWeeklyStore.getState().removePendingCardsByTopicId(topicId);
    set({
      canonicalTopics: s.canonicalTopics.filter((ct) => ct.id !== topicId),
      workspaceTopics: s.workspaceTopics.filter((wt) => wt.topic_id !== topicId),
      toastMessage: `Deleted "${target.title}".`,
    });
    return true;
  },

  applyLiveSyllabusUpdates: (updates) => {
    if (!updates || updates.length === 0) return { added: 0, refreshed: 0 };
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return { added: 0, refreshed: 0 };
    const prof = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const isHer = Boolean(
      prof && (prof.personalRole === 'her_nursing' || isNursingWorkspaceProfile(prof)),
    );
    const sem = prof?.nursingSemester ?? 3;
    const { toInsert, toRefreshNotes } = computeLiveSyllabusMerge(
      s.canonicalTopics,
      updates,
      isHer,
      sem,
    );
    if (toInsert.length === 0 && toRefreshNotes.length === 0) {
      return { added: 0, refreshed: 0 };
    }
    const newLinks: DbWorkspaceTopicRow[] = [];
    for (const row of toInsert) {
      upsertCustomCanonicalTopic(row, ws.id, 0, 1);
      newLinks.push({ workspace_id: ws.id, topic_id: row.id, is_delta: 0, exam_weight: 1 });
    }
    const refreshById = new Map<string, DbCanonicalTopicRow>();
    for (const row of toRefreshNotes) {
      updateCanonicalTopicRow(row);
      refreshById.set(row.id, row);
    }
    set({
      canonicalTopics: [
        ...s.canonicalTopics.map((ct) => refreshById.get(ct.id) ?? ct),
        ...toInsert,
      ],
      workspaceTopics: [...s.workspaceTopics, ...newLinks],
    });
    return { added: toInsert.length, refreshed: toRefreshNotes.length };
  },

  addCustomStudyBlock: ({ dayIndex, subject, title, mins }) => {
    const s = get();
    const block: DbStudyBlockRow = {
      id: `blk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      workspace_id: s.activeWorkspaceId,
      day_index: Math.max(1, dayIndex),
      topic_id: null,
      title: title.trim() || `${subject} Study Block`,
      subject,
      mins: Math.max(10, Math.min(240, Math.round(Number(mins) || 45))),
      status: 'PENDING',
      completed_at: null,
      pushed_from_day: null,
      class_number: null,
      is_custom: 1,
    };
    insertStudyBlockRow(block);
    set({
      studyBlocks: [...s.studyBlocks, block],
      toastMessage: `Added block to Day ${block.day_index}.`,
    });
  },

  updateStudyBlock: ({ blockId, title, subject, mins, dayIndex }) => {
    const s = get();
    const prev = s.studyBlocks.find((b) => b.id === blockId);
    if (!prev) return;
    const nextRow: DbStudyBlockRow = {
      ...prev,
      title: title.trim() || prev.title,
      subject: subject || prev.subject,
      mins: Math.max(10, Math.min(240, Math.round(Number(mins) || prev.mins))),
      day_index: Math.max(1, Math.round(Number(dayIndex) || prev.day_index)),
      is_custom: 1,
    };
    updateStudyBlockRow(nextRow);
    set({
      studyBlocks: s.studyBlocks.map((b) => (b.id === blockId ? nextRow : b)),
      toastMessage: `Updated block on Day ${nextRow.day_index}.`,
    });
  },

  deleteStudyBlock: (blockId) => {
    const s = get();
    const target = s.studyBlocks.find((b) => b.id === blockId);
    deleteStudyBlockRow(blockId);
    set({
      studyBlocks: s.studyBlocks.filter((b) => b.id !== blockId),
      toastUndo: target ? { kind: 'DELETE_BLOCK', block: target } : null,
      toastMessage: 'Session deleted.',
    });
  },

  applySubjectDayWisePlan: ({
    subject,
    entries,
    startDay,
    topicsPerDay,
    minsPerBlock,
    includeWeekends,
    replacePendingForSubject,
  }) => {
    const s = get();
    const wsBlocks = s.studyBlocks.filter((b) => b.workspace_id === s.activeWorkspaceId);
    const res = scheduleSubjectTopicsDayWise({
      allBlocks: wsBlocks,
      workspaceId: s.activeWorkspaceId,
      subject,
      entries,
      startDay,
      topicsPerDay,
      minsPerBlock,
      includeWeekends,
      replacePendingForSubject,
    });
    upsertStudyBlocksForWorkspace(s.activeWorkspaceId, res.blocks);
    const others = s.studyBlocks.filter((b) => b.workspace_id !== s.activeWorkspaceId);
    set({
      studyBlocks: [...others, ...res.blocks],
      toastMessage: `Scheduled ${res.count} ${subject} topics (Day ${res.startDay}–${res.endDay}).`,
    });
    return { startDay: res.startDay, endDay: res.endDay, count: res.count };
  },

  toggleTopicSubtopicDone: (topicId, subtopic) => {
    const s = get();
    const topic = s.canonicalTopics.find((t) => t.id === topicId);
    if (!topic) return;
    const allSubs = parseStringList(topic.subtopics_json);
    const prevDone = parseStringList(topic.subtopics_done_json);
    const next = prevDone.includes(subtopic)
      ? prevDone.filter((x) => x !== subtopic)
      : [...prevDone, subtopic];
    const cleanDone = allSubs.length > 0 ? allSubs.filter((st) => next.includes(st)) : next;
    const isNowComplete = allSubs.length > 0 && cleanDone.length === allSubs.length;
    const nextMastery: DbCanonicalTopicRow['mastery_status'] = isNowComplete
      ? 'SOLID'
      : cleanDone.length > 0
        ? 'OKAY'
        : 'TODO';

    const updatedTopic: DbCanonicalTopicRow = {
      ...topic,
      subtopics_done_json: JSON.stringify(cleanDone),
      mastery_status: nextMastery,
    };
    updateCanonicalTopicSubtopicsDone(topicId, cleanDone);
    updateCanonicalTopicRow(updatedTopic);
    useLearningStore
      .getState()
      .syncFromCanonicalSubtopic(
        s.activeWorkspaceId,
        topicId,
        subtopic,
        cleanDone.includes(subtopic),
      );

    // Sync linked STUDY block status on the active workspace
    let nextBlocks = s.studyBlocks;
    let queuedRevs = 0;
    const wasManualTickDone = !prevDone.includes(subtopic) && cleanDone.includes(subtopic);
    if (wasManualTickDone) {
      const reconciled = reconcilePendingSessionsOnManualPointTick({
        blocks: nextBlocks,
        topicId,
        tickedPoint: subtopic,
        nowMs: Date.now(),
      });
      if (reconciled.changedBlocks.length > 0) {
        for (const cb of reconciled.changedBlocks) updateStudyBlockRow(cb);
        nextBlocks = reconciled.blocks;
      }
    }
    const linkedStudyBlocks = nextBlocks.filter(
      (b) =>
        b.workspace_id === s.activeWorkspaceId &&
        b.topic_id === topicId &&
        (b.block_kind ?? 'STUDY') !== 'REVISION',
    );
    if (isNowComplete) {
      const targetBlk =
        linkedStudyBlocks.find((b) => b.day_index === s.selectedDayIndex && b.status === 'PENDING') ??
        linkedStudyBlocks.find((b) => b.status === 'PENDING');
      if (targetBlk) {
        const doneBlk: DbStudyBlockRow = {
          ...targetBlk,
          status: 'DONE',
          completed_at: Date.now(),
        };
        updateStudyBlockRow(doneBlk);
        nextBlocks = nextBlocks.map((b) => (b.id === doneBlk.id ? doneBlk : b));
      }
      const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
      const revOffsets = parseRevisionOffsets(ws?.revision_days_json);
      const newRevs = buildRevisionBlocksForTopic({
        workspaceId: s.activeWorkspaceId,
        topic: updatedTopic,
        completedOnDay: targetBlk?.day_index ?? s.selectedDayIndex,
        revisionOffsets: revOffsets,
        existingBlocks: nextBlocks,
      });
      if (newRevs.length > 0) {
        for (const r of newRevs) insertStudyBlockRow(r);
        nextBlocks = [...nextBlocks, ...newRevs];
        queuedRevs = newRevs.length;
      }
    } else if (topic.mastery_status === 'SOLID') {
      // Unchecked a subtopic on a previously completed topic -> reopen linked DONE STUDY block(s)
      nextBlocks = nextBlocks.map((b) => {
        if (
          b.workspace_id === s.activeWorkspaceId &&
          b.topic_id === topicId &&
          (b.block_kind ?? 'STUDY') !== 'REVISION' &&
          b.status === 'DONE' &&
          b.day_index === s.selectedDayIndex
        ) {
          const reopened: DbStudyBlockRow = { ...b, status: 'PENDING', completed_at: null };
          updateStudyBlockRow(reopened);
          return reopened;
        }
        return b;
      });
    }

    set({
      canonicalTopics: s.canonicalTopics.map((t) => (t.id === topicId ? updatedTopic : t)),
      studyBlocks: nextBlocks,
      toastMessage:
        queuedRevs > 0
          ? `All subtopics done. ${queuedRevs} revision checks queued.`
          : s.toastMessage,
    });
  },

  cycleBlackbookPass: (itemId, markReviewed = true) => {
    const s = get();
    const item = s.blackbookItems.find((b) => b.id === itemId);
    if (!item) return;
    const nextPass = (item.pass_level === 1 ? 2 : item.pass_level === 2 ? 3 : 1) as 1 | 2 | 3;
    const updated: DbBlackbookItemRow = {
      ...item,
      pass_level: nextPass,
      reviewed_count: markReviewed ? item.reviewed_count + 1 : item.reviewed_count,
      last_reviewed_at: markReviewed ? Date.now() : item.last_reviewed_at,
    };
    updateBlackbookItemRow(updated);
    set({
      blackbookItems: s.blackbookItems.map((b) => (b.id === itemId ? updated : b)),
    });
  },

  addMistakeCard: (params) => {
    const s = get();
    const row = createFsrsMistakeRow({
      id: `fsrs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      subject: params.subject,
      bucket: params.bucket,
      prompt: params.prompt,
      answer: params.answer,
      photoUri: params.photoUri ?? null,
      canonicalTopicId: params.canonicalTopicId ?? null,
      isHypercorrection: params.isHypercorrection,
      trapTag: params.trapTag ?? null,
    });
    upsertFsrsCardRow(row);
    set({
      fsrsCards: [...s.fsrsCards, row],
      toastMessage: 'Added mistake to FSRS Recall Vault.',
    });
  },

  gradeRecallCard: (cardId, grade) => {
    const s = get();
    const card = s.fsrsCards.find((c) => c.id === cardId);
    if (!card) return;
    const next = gradeFsrsCard(card, grade);
    upsertFsrsCardRow(next);
    set({
      fsrsCards: s.fsrsCards.map((c) => (c.id === cardId ? next : c)),
    });
  },

  logMockAttempt: (row) => {
    insertMockAttemptRow(row);
    set((s) => ({
      mockAttempts: [...s.mockAttempts, row],
      toastMessage: `Saved OMR attempt (${row.score}/${row.max_marks}).`,
    }));
  },

  logTypingSession: (row) => {
    insertTypingSessionRow(row);
    const label =
      row.net_wpm > 0
        ? `Saved typing score (${row.net_wpm} WPM · ${row.accuracy}%).`
        : `Saved typing screenshot (${row.source_site || 'Manual log'}).`;
    set((s) => ({
      typingSessions: [...s.typingSessions, row],
      toastMessage: label,
    }));
  },

  deleteTypingSession: (id) => {
    deleteTypingSessionRow(id);
    set((s) => ({
      typingSessions: s.typingSessions.filter((row) => row.id !== id),
      toastMessage: 'Deleted typing score.',
    }));
  },

  logDrillSession: (row) => {
    insertDrillSessionRow(row);
    set((s) => ({
      drillSessions: [row, ...s.drillSessions],
    }));
  },

  createCustomWorkspace: (name, subjects = ['General']) => {
    const cleanName = name.trim() || 'My Syllabus';
    const cleanSubs = subjects.map((x) => x.trim()).filter(Boolean);
    const finalSubs = cleanSubs.length > 0 ? Array.from(new Set(cleanSubs)) : ['General'];
    const id = `ws_custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const today = getLogicalStudyDate(Date.now());
    const ws: DbWorkspaceRow = {
      id,
      name: cleanName,
      is_dated: 1,
      start_date: today,
      exam_date: null,
      pace_weeks: 8,
      emergency_mode: 0,
      taper_days: 0,
      total_questions: 0,
      max_marks: 0,
      pos_mark: 1,
      neg_mark: 0,
      target_cutoff: 0,
      typing_benchmark_wpm: 0,
      subjects_json: JSON.stringify(finalSubs),
      ncc_bonus: 0,
      sectional_locks_json: null,
      section_weights_json: null,
      urdu_paper2_enabled: 0,
      is_custom: 1,
      is_customized: 1,
      source_filename: null,
      imported_at: Date.now(),
      verified_at: Date.now(),
      verified_source: 'Created manually',
      revision_days_json: '[3,7]',
    };
    insertWorkspaceRow(ws);
    setPref('active_workspace', id);
    setPref('selected_day', '1');
    set((s) => ({
      workspaces: [...s.workspaces, ws],
      activeWorkspaceId: id,
      selectedDayIndex: 1,
      toastMessage: `Created "${cleanName}".`,
    }));
    return id;
  },

  renameWorkspace: (workspaceId, name) => {
    const cleanName = name.trim();
    if (!cleanName) return;
    const s = get();
    const ws = s.workspaces.find((w) => w.id === workspaceId);
    if (!ws) return;
    updateWorkspaceMetadataRow({
      id: ws.id,
      name: cleanName,
      subjects_json: ws.subjects_json,
      is_customized: 1,
    });
    set({
      workspaces: s.workspaces.map((w) =>
        w.id === workspaceId ? { ...w, name: cleanName, is_customized: 1 } : w,
      ),
      toastMessage: `Renamed to "${cleanName}".`,
    });
  },

  deleteCustomWorkspace: (workspaceId) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === workspaceId);
    if (!ws || ws.is_custom !== 1) return;
    deleteCustomWorkspaceCascade(workspaceId);
    const remaining = s.workspaces.filter((w) => w.id !== workspaceId);
    const fallbackId = remaining[0]?.id ?? 'jkssb';
    setPref('active_workspace', fallbackId);
    setPref('selected_day', '1');
    set({
      workspaces: remaining,
      studyBlocks: s.studyBlocks.filter((b) => b.workspace_id !== workspaceId),
      workspaceTopics: s.workspaceTopics.filter((wt) => wt.workspace_id !== workspaceId),
      subjectConfigs: s.subjectConfigs.filter((sc) => sc.workspace_id !== workspaceId),
      courseClasses: s.courseClasses.filter((cc) => cc.workspace_id !== workspaceId),
      activeWorkspaceId: fallbackId,
      selectedDayIndex: 1,
      toastMessage: `Removed "${ws.name}".`,
    });
  },

  addSubjectToWorkspace: (subjectName) => {
    const clean = subjectName.trim();
    if (!clean) return;
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    let subs: string[] = [];
    try {
      subs = JSON.parse(ws.subjects_json);
    } catch {
      subs = [];
    }
    if (subs.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      set({ toastMessage: `"${clean}" already exists.` });
      return;
    }
    const nextSubs = [...subs, clean];
    const nextJson = JSON.stringify(nextSubs);
    updateWorkspaceMetadataRow({
      id: ws.id,
      name: ws.name,
      subjects_json: nextJson,
      is_customized: 1,
    });
    set({
      workspaces: s.workspaces.map((w) =>
        w.id === ws.id ? { ...w, subjects_json: nextJson, is_customized: 1 } : w,
      ),
      toastMessage: `Added subject "${clean}".`,
    });
  },

  renameSubjectInWorkspace: (oldName, newName) => {
    const clean = newName.trim();
    if (!clean || clean === oldName) return;
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    let subs: string[] = [];
    try {
      subs = JSON.parse(ws.subjects_json);
    } catch {
      subs = [];
    }
    const nextSubs = subs.map((x) => (x === oldName ? clean : x));
    const nextJson = JSON.stringify(nextSubs);
    renameSubjectInDb(ws.id, oldName, clean);
    updateWorkspaceMetadataRow({
      id: ws.id,
      name: ws.name,
      subjects_json: nextJson,
      is_customized: 1,
    });
    const wsTopicIds = new Set(
      s.workspaceTopics.filter((wt) => wt.workspace_id === ws.id).map((wt) => wt.topic_id),
    );
    set({
      workspaces: s.workspaces.map((w) =>
        w.id === ws.id ? { ...w, subjects_json: nextJson, is_customized: 1 } : w,
      ),
      canonicalTopics: s.canonicalTopics.map((ct) =>
        ct.subject === oldName && wsTopicIds.has(ct.id)
          ? { ...ct, subject: clean, is_customized: 1 }
          : ct,
      ),
      studyBlocks: s.studyBlocks.map((b) =>
        b.workspace_id === ws.id && b.subject === oldName ? { ...b, subject: clean } : b,
      ),
      subjectConfigs: s.subjectConfigs.map((sc) =>
        sc.workspace_id === ws.id && sc.subject_id === oldName
          ? { ...sc, subject_id: clean }
          : sc,
      ),
      courseClasses: s.courseClasses.map((cc) =>
        cc.workspace_id === ws.id && cc.subject_id === oldName
          ? { ...cc, subject_id: clean }
          : cc,
      ),
      toastMessage: `Renamed subject to "${clean}".`,
    });
  },

  removeSubjectFromWorkspace: (subjectName) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    let subs: string[] = [];
    try {
      subs = JSON.parse(ws.subjects_json);
    } catch {
      subs = [];
    }
    const nextSubs = subs.filter((x) => x !== subjectName);
    const nextJson = JSON.stringify(nextSubs.length > 0 ? nextSubs : ['General']);
    unlinkSubjectTopicsFromWorkspace(ws.id, subjectName);
    updateWorkspaceMetadataRow({
      id: ws.id,
      name: ws.name,
      subjects_json: nextJson,
      is_customized: 1,
    });
    const removedIds = new Set(
      s.canonicalTopics.filter((ct) => ct.subject === subjectName).map((ct) => ct.id),
    );
    set({
      workspaces: s.workspaces.map((w) =>
        w.id === ws.id ? { ...w, subjects_json: nextJson, is_customized: 1 } : w,
      ),
      workspaceTopics: s.workspaceTopics.filter(
        (wt) => !(wt.workspace_id === ws.id && removedIds.has(wt.topic_id)),
      ),
      toastMessage: `Removed "${subjectName}" from this syllabus.`,
    });
  },

  addTopicToDay: ({ dayIndex, topicId, mins = 45 }) => {
    const s = get();
    const topic = s.canonicalTopics.find((ct) => ct.id === topicId);
    if (!topic) return;
    const allSubs = parseStringList(topic.subtopics_json);
    const doneSubs = new Set(parseStringList(topic.subtopics_done_json));
    const remSubs = allSubs.filter((x) => !doneSubs.has(x));
    const ptsJson = remSubs.length > 0 ? JSON.stringify(remSubs) : allSubs.length > 0 ? JSON.stringify(allSubs) : null;
    const block: DbStudyBlockRow = {
      id: `blk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      workspace_id: s.activeWorkspaceId,
      day_index: Math.max(1, dayIndex),
      topic_id: topic.id,
      title: topic.title,
      subject: topic.subject,
      mins: Math.max(10, Math.round(mins)),
      status: 'PENDING',
      completed_at: null,
      pushed_from_day: null,
      class_number: null,
      is_custom: 1,
      points_json: ptsJson,
      target_subtopics_json: ptsJson,
    };
    insertStudyBlockRow(block);
    set({
      studyBlocks: [...s.studyBlocks, block],
      toastMessage: `Added "${topic.title}" to Day ${block.day_index}.`,
    });
  },

  logStudiedTopic: ({
    dayIndex,
    existingTopicId,
    title,
    subject,
    mins,
    selectedSubtopics,
    queueRevisions = true,
  }) => {
    const s = get();
    const now = Date.now();
    const safeDay = Math.max(1, dayIndex ?? s.selectedDayIndex);
    const safeMins = Math.max(5, Math.min(240, Math.round(mins || 30)));
    const cleanTitle = title.trim() || 'Studied topic';
    const cleanSubject = subject.trim() || 'General';

    let nextTopics = s.canonicalTopics;
    let nextLinks = s.workspaceTopics;
    let targetTopic: DbCanonicalTopicRow;
    let isExtra = false;
    let ptsLogged: string[] = [];

    if (existingTopicId) {
      const found = s.canonicalTopics.find((ct) => ct.id === existingTopicId);
      if (found) {
        const allSubs = parseStringList(found.subtopics_json);
        const prevDone = parseStringList(found.subtopics_done_json);
        const toMark =
          selectedSubtopics && selectedSubtopics.length > 0
            ? selectedSubtopics
            : allSubs.length > 0
              ? allSubs
              : [];
        if (allSubs.length > 0) {
          const sync = computeTickSessionSync({
            allPoints: allSubs,
            prevDonePoints: prevDone,
            sessionPoints: toMark,
          });
          targetTopic = {
            ...found,
            subtopics_done_json: JSON.stringify(sync.nextDonePoints),
            mastery_status: sync.nextMastery,
          };
          updateCanonicalTopicSubtopicsDone(found.id, sync.nextDonePoints);
          updateCanonicalTopicRow(targetTopic);
          ptsLogged = toMark;
        } else {
          targetTopic = { ...found, mastery_status: 'SOLID' };
          updateCanonicalTopicRow(targetTopic);
        }
        nextTopics = s.canonicalTopics.map((ct) => (ct.id === found.id ? targetTopic : ct));
      } else {
        isExtra = true;
        targetTopic = {
          id: `extra_${s.activeWorkspaceId}_${now}_${Math.random().toString(36).slice(2, 6)}`,
          title: cleanTitle,
          subject: cleanSubject,
          yield_marks: 1,
          est_hours: Math.max(0.5, safeMins / 60),
          mastery_status: 'SOLID',
          skipped: 0,
          pdf_uri: null,
          pdf_page: null,
          subtopics_json: '[]',
          subtopics_done_json: '[]',
          pyq_frequency_label: 'Extra',
          course_guidance: EXTRA_TOPIC_MARKER,
          is_custom: 1,
          is_customized: 1,
          is_high_yield: 0,
          priority_order: 999,
        };
        upsertCustomCanonicalTopic(targetTopic, s.activeWorkspaceId, 0, 1);
        nextTopics = [...s.canonicalTopics, targetTopic];
        nextLinks = [
          ...s.workspaceTopics,
          { workspace_id: s.activeWorkspaceId, topic_id: targetTopic.id, is_delta: 0, exam_weight: 1 },
        ];
      }
    } else {
      isExtra = true;
      targetTopic = {
        id: `extra_${s.activeWorkspaceId}_${now}_${Math.random().toString(36).slice(2, 6)}`,
        title: cleanTitle,
        subject: cleanSubject,
        yield_marks: 1,
        est_hours: Math.max(0.5, safeMins / 60),
        mastery_status: 'SOLID',
        skipped: 0,
        pdf_uri: null,
        pdf_page: null,
        subtopics_json: '[]',
        subtopics_done_json: '[]',
        pyq_frequency_label: 'Extra',
        course_guidance: EXTRA_TOPIC_MARKER,
        is_custom: 1,
        is_customized: 1,
        is_high_yield: 0,
        priority_order: 999,
      };
      upsertCustomCanonicalTopic(targetTopic, s.activeWorkspaceId, 0, 1);
      nextTopics = [...s.canonicalTopics, targetTopic];
      nextLinks = [
        ...s.workspaceTopics,
        { workspace_id: s.activeWorkspaceId, topic_id: targetTopic.id, is_delta: 0, exam_weight: 1 },
      ];
    }

    const donePtsJson = ptsLogged.length > 0 ? JSON.stringify(ptsLogged) : null;
    const doneBlock: DbStudyBlockRow = {
      id: `log_${now}_${Math.random().toString(36).slice(2, 6)}`,
      workspace_id: s.activeWorkspaceId,
      day_index: safeDay,
      topic_id: targetTopic.id,
      title: isExtra ? `${targetTopic.title} (Extra)` : targetTopic.title,
      subject: targetTopic.subject,
      mins: safeMins,
      status: 'DONE',
      completed_at: now,
      pushed_from_day: null,
      class_number: null,
      is_custom: 1,
      block_kind: 'STUDY',
      track_kind: 'PRIMARY',
      points_json: donePtsJson,
      target_subtopics_json: donePtsJson,
    };
    insertStudyBlockRow(doneBlock);

    const revBlocks: DbStudyBlockRow[] = [];
    if (queueRevisions) {
      for (const offset of [1, 3, 7, 14]) {
        const rev: DbStudyBlockRow = {
          id: `logrev_${targetTopic.id}_d${safeDay + offset}_${now}`,
          workspace_id: s.activeWorkspaceId,
          day_index: safeDay + offset,
          topic_id: targetTopic.id,
          title: `D+${offset} Recall: ${targetTopic.title}`,
          subject: targetTopic.subject,
          mins: offset === 1 ? 15 : 20,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
          class_number: null,
          is_custom: 0,
          block_kind: 'REVISION',
          revision_step: offset,
          track_kind: 'PRIMARY',
        };
        insertStudyBlockRow(rev);
        revBlocks.push(rev);
      }
    }

    set({
      canonicalTopics: nextTopics,
      workspaceTopics: nextLinks,
      studyBlocks: [...s.studyBlocks, doneBlock, ...revBlocks],
      toastMessage: isExtra
        ? `Logged extra topic "${targetTopic.title}" (${safeMins}m).`
        : `Marked "${targetTopic.title}" studied (${safeMins}m).`,
    });
    return { topicId: targetTopic.id, isExtra, revisionsAdded: revBlocks.length };
  },

  addSubtopicToTopic: (topicId, subtopic) => {
    const clean = subtopic.trim();
    if (!clean) return;
    const s = get();
    const topic = s.canonicalTopics.find((ct) => ct.id === topicId);
    if (!topic) return;
    let list: string[] = [];
    try {
      list = topic.subtopics_json ? JSON.parse(topic.subtopics_json) : [];
    } catch {
      list = [];
    }
    if (list.includes(clean)) return;
    const nextList = [...list, clean];
    const nextTopic: DbCanonicalTopicRow = {
      ...topic,
      subtopics_json: JSON.stringify(nextList),
      is_customized: 1,
    };
    updateCanonicalTopicDetails(nextTopic);
    set({
      canonicalTopics: s.canonicalTopics.map((ct) => (ct.id === topicId ? nextTopic : ct)),
    });
  },

  removeSubtopicFromTopic: (topicId, subtopic) => {
    const s = get();
    const topic = s.canonicalTopics.find((ct) => ct.id === topicId);
    if (!topic) return;
    let list: string[] = [];
    let done: string[] = [];
    try {
      list = topic.subtopics_json ? JSON.parse(topic.subtopics_json) : [];
      done = topic.subtopics_done_json ? JSON.parse(topic.subtopics_done_json) : [];
    } catch {
      // keep empty
    }
    const nextList = list.filter((x) => x !== subtopic);
    const nextDone = done.filter((x) => x !== subtopic);
    const nextTopic: DbCanonicalTopicRow = {
      ...topic,
      subtopics_json: JSON.stringify(nextList),
      subtopics_done_json: JSON.stringify(nextDone),
      is_customized: 1,
    };
    updateCanonicalTopicDetails(nextTopic);
    updateCanonicalTopicSubtopicsDone(topicId, nextDone);
    set({
      canonicalTopics: s.canonicalTopics.map((ct) => (ct.id === topicId ? nextTopic : ct)),
    });
  },

  importCustomSyllabus: (params) => {
    const s = get();
    const now = Date.now();
    let targetWsId = s.activeWorkspaceId;
    let nextWorkspaces = s.workspaces;
    let nextSubjects: string[] = [];

    const incomingSubNames = params.subjects
      .map((sub) => sub.name.trim())
      .filter(Boolean);

    if (params.mode === 'NEW') {
      const wsId = `ws_imp_${now}_${Math.random().toString(36).slice(2, 6)}`;
      nextSubjects = incomingSubNames.length > 0 ? Array.from(new Set(incomingSubNames)) : ['General'];
      const newWs: DbWorkspaceRow = {
        id: wsId,
        name: params.workspaceName.trim() || 'Imported Syllabus',
        is_dated: 1,
        start_date: getLogicalStudyDate(now),
        exam_date: null,
        pace_weeks: 8,
        emergency_mode: 0,
        taper_days: 0,
        total_questions: 0,
        max_marks: 0,
        pos_mark: 1,
        neg_mark: 0,
        target_cutoff: 0,
        typing_benchmark_wpm: 0,
        subjects_json: JSON.stringify(nextSubjects),
        ncc_bonus: 0,
        sectional_locks_json: null,
        section_weights_json: null,
        urdu_paper2_enabled: 0,
        is_custom: 1,
        is_customized: 1,
        source_filename: params.sourceFilename ?? null,
        imported_at: now,
        verified_at: now,
        verified_source: params.sourceFilename ?? 'Imported syllabus',
        revision_days_json: '[3,7]',
      };
      insertWorkspaceRow(newWs);
      targetWsId = wsId;
      nextWorkspaces = [...s.workspaces, newWs];
    } else {
      const existing = s.workspaces.find((w) => w.id === targetWsId);
      if (existing) {
        let curSubs: string[] = [];
        try {
          curSubs = JSON.parse(existing.subjects_json);
        } catch {
          curSubs = [];
        }
        nextSubjects = Array.from(new Set([...curSubs, ...incomingSubNames]));
        const nextJson = JSON.stringify(nextSubjects);
        updateWorkspaceMetadataRow({
          id: existing.id,
          name: existing.name,
          subjects_json: nextJson,
          is_customized: 1,
        });
        nextWorkspaces = s.workspaces.map((w) =>
          w.id === existing.id ? { ...w, subjects_json: nextJson, is_customized: 1 } : w,
        );
      }
    }

    const newTopics: DbCanonicalTopicRow[] = [];
    const newLinks: DbWorkspaceTopicRow[] = [];
    const newConfigs: DbSubjectConfigRow[] = [];
    const newClasses: DbCourseClassRow[] = [];
    const topicIdBySubjectAndTitle = new Map<string, string>();
    let topicSeq = 0;

    for (const sub of params.subjects) {
      const subName = sub.name.trim() || 'General';
      if (sub.classMode && (sub.classCount ?? 0) > 0) {
        const cfg: DbSubjectConfigRow = {
          workspace_id: targetWsId,
          subject_id: subName,
          tracking_mode: 'class_based',
          course_name: subName,
          total_classes: Math.max(1, Math.min(300, Math.floor(sub.classCount ?? 30))),
          classes_per_day: 1,
        };
        upsertSubjectConfigRow(cfg);
        newConfigs.push(cfg);
        const clsRows = buildInitialCourseClasses(cfg);
        upsertCourseClassBatch(clsRows);
        newClasses.push(...clsRows);
      }

      for (const t of sub.topics) {
        const title = t.title.trim();
        if (!title) continue;
        const tid = `ct_imp_${now}_${++topicSeq}_${Math.random().toString(36).slice(2, 5)}`;
        const row: DbCanonicalTopicRow = {
          id: tid,
          title,
          subject: subName,
          yield_marks: 1,
          est_hours: Math.max(0.5, Number(t.estHours ?? 1.5)),
          mastery_status: 'TODO',
          skipped: 0,
          pdf_uri: null,
          pdf_page: null,
          diagnostic_band: null,
          subtopics_json: JSON.stringify(t.subtopics ?? []),
          subtopics_done_json: '[]',
          pyq_frequency_label: null,
          trap_2026_note: null,
          course_guidance: null,
          is_custom: 1,
          is_customized: 1,
          is_high_yield: 0,
          priority_order: topicSeq,
        };
        upsertCustomCanonicalTopic(row, targetWsId, 0);
        linkTopicToWorkspace(targetWsId, tid, 0, 1);
        newTopics.push(row);
        newLinks.push({ workspace_id: targetWsId, topic_id: tid, is_delta: 0, exam_weight: 1 });
        topicIdBySubjectAndTitle.set(`${subName.toLowerCase()}::${title.toLowerCase()}`, tid);
      }
    }

    let nextBlocks = s.studyBlocks;
    if (params.spreadPlan?.enabled) {
      const mergedTopics = [...s.canonicalTopics, ...newTopics];
      const mergedLinks = [...s.workspaceTopics, ...newLinks];
      const mergedConfigs = [
        ...s.subjectConfigs.filter(
          (sc) => !newConfigs.some((nc) => nc.workspace_id === sc.workspace_id && nc.subject_id === sc.subject_id),
        ),
        ...newConfigs,
      ];
      const mergedClasses = [...s.courseClasses, ...newClasses];
      const res = buildMultiSubjectSchedule({
        workspaceId: targetWsId,
        subjects: nextSubjects,
        canonicalTopics: mergedTopics,
        workspaceTopics: mergedLinks,
        subjectConfigs: mergedConfigs,
        courseClasses: mergedClasses,
        existingBlocks: s.studyBlocks,
        startDay: params.spreadPlan.startDay,
        topicsPerDay: params.spreadPlan.topicsPerDay,
        minsPerTopic: params.spreadPlan.minsPerTopic,
        includeWeekends: params.spreadPlan.includeWeekends,
      });
      upsertStudyBlocksForWorkspace(targetWsId, res.blocks);
      nextBlocks = [...s.studyBlocks.filter((b) => b.workspace_id !== targetWsId), ...res.blocks];
    }

    setPref('active_workspace', targetWsId);
    setPref('selected_day', '1');
    set({
      workspaces: nextWorkspaces,
      activeWorkspaceId: targetWsId,
      selectedDayIndex: 1,
      canonicalTopics: [...s.canonicalTopics, ...newTopics],
      workspaceTopics: [...s.workspaceTopics, ...newLinks],
      subjectConfigs: [
        ...s.subjectConfigs.filter(
          (sc) => !newConfigs.some((nc) => nc.workspace_id === sc.workspace_id && nc.subject_id === sc.subject_id),
        ),
        ...newConfigs,
      ],
      courseClasses: [...s.courseClasses, ...newClasses],
      studyBlocks: nextBlocks,
      toastMessage: `Saved "${params.workspaceName}" (${newTopics.length} topics across ${params.subjects.length} subjects).`,
    });
    return {
      workspaceId: targetWsId,
      topicCount: newTopics.length,
      subjectCount: params.subjects.length,
      topicIdBySubjectAndTitle,
    };
  },

  replaceWorkspaceStudyBlocks: (workspaceId, nextBlocks) => {
    const wsOnly = nextBlocks.filter((b) => b.workspace_id === workspaceId);
    upsertStudyBlocksForWorkspace(workspaceId, wsOnly);
    set((s) => ({
      studyBlocks: [
        ...s.studyBlocks.filter((b) => b.workspace_id !== workspaceId),
        ...wsOnly,
      ],
    }));
  },

  applyTopicWrap: (blockId, choice) => {
    const s = get();
    const blk = s.studyBlocks.find((b) => b.id === blockId);
    if (!blk) return;
    const conflictWarning = detectWrapDayConflict(blk, s.studyBlocks);
    const nextAll = applyTopicWrapChoice({
      choice,
      block: blk,
      allBlocks: s.studyBlocks,
    });
    const wsOnly = nextAll.filter((b) => b.workspace_id === blk.workspace_id);
    upsertStudyBlocksForWorkspace(blk.workspace_id, wsOnly);
    const baseMsg =
      choice === 'MIXED_PRACTICE'
        ? `Added Mixed Practice tomorrow (shifted later ${blk.subject} topics +1 day).`
        : `Added Extra Part tomorrow (shifted later ${blk.subject} topics +1 day).`;
    set({
      studyBlocks: nextAll,
      toastMessage: conflictWarning ? `${baseMsg} ${conflictWarning}` : baseMsg,
    });
  },

  realignPlanOneTopicPerSubject: (subjectsPerDay) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) {
      return { keptDone: 0, keptLocked: 0, keptRevisions: 0, scheduled: 0, endDay: 1 };
    }
    let subs: string[] = ['General'];
    try {
      const parsed = JSON.parse(ws.subjects_json);
      if (Array.isArray(parsed) && parsed.length > 0) subs = parsed;
    } catch {
      subs = ['General'];
    }
    const wsBlocks = s.studyBlocks.filter((b) => b.workspace_id === ws.id);
    const keptDone = wsBlocks.filter((b) => b.status === 'DONE').length;
    const keptLocked = wsBlocks.filter(
      (b) => b.status === 'PENDING' && ((b.is_locked ?? 0) === 1 || (b.is_custom ?? 0) === 1),
    ).length;
    const keptRevisions = wsBlocks.filter(
      (b) => b.status === 'PENDING' && b.block_kind === 'REVISION',
    ).length;
    const perDay = Math.max(1, Math.min(4, Math.round(subjectsPerDay ?? Math.min(2, subs.length))));

    const res = buildMultiSubjectSchedule({
      workspaceId: ws.id,
      subjects: subs,
      canonicalTopics: s.canonicalTopics,
      workspaceTopics: s.workspaceTopics,
      subjectConfigs: s.subjectConfigs,
      courseClasses: s.courseClasses,
      existingBlocks: s.studyBlocks,
      startDay: Math.max(1, s.todayDayIndex),
      topicsPerDay: perDay,
      minsPerTopic: 50,
      includeWeekends: true,
    });
    upsertStudyBlocksForWorkspace(ws.id, res.blocks);
    set({
      studyBlocks: [...s.studyBlocks.filter((b) => b.workspace_id !== ws.id), ...res.blocks],
      toastMessage: `Re-aligned (${perDay} subj/day): kept ${keptDone} done, ${keptLocked} locked, ${keptRevisions} rev.`,
    });
    return { keptDone, keptLocked, keptRevisions, scheduled: res.addedCount, endDay: res.endDay };
  },

  scheduleSyllabusAcrossDays: (params) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return { startDay: 1, endDay: 1, count: 0 };
    let subs: string[] = [];
    try {
      subs = JSON.parse(ws.subjects_json);
    } catch {
      subs = [];
    }
    const res = buildMultiSubjectSchedule({
      workspaceId: ws.id,
      subjects: subs,
      canonicalTopics: s.canonicalTopics,
      workspaceTopics: s.workspaceTopics,
      subjectConfigs: s.subjectConfigs,
      courseClasses: s.courseClasses,
      existingBlocks: s.studyBlocks,
      startDay: params.startDay,
      topicsPerDay: params.topicsPerDay,
      minsPerTopic: params.minsPerTopic,
      includeWeekends: params.includeWeekends,
      subjectFilter: params.subjectFilter ?? null,
    });
    upsertStudyBlocksForWorkspace(ws.id, res.blocks);
    set({
      studyBlocks: [...s.studyBlocks.filter((b) => b.workspace_id !== ws.id), ...res.blocks],
      toastMessage:
        res.addedCount > 0
          ? `Scheduled ${res.addedCount} items across Days ${res.startDay}–${res.endDay}.`
          : 'No remaining topics to schedule.',
    });
    return { startDay: res.startDay, endDay: res.endDay, count: res.addedCount };
  },

  verifyAndLockWorkspace: (sourceNote) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const now = Date.now();
    const source = sourceNote?.trim() || ws.source_filename || 'Reviewed & locked by you';
    setWorkspaceVerificationRow(ws.id, now, source);
    set({
      workspaces: s.workspaces.map((w) =>
        w.id === ws.id ? { ...w, verified_at: now, verified_source: source, is_customized: 1 } : w,
      ),
      toastMessage: 'Syllabus locked as verified.',
    });
  },

  unlockWorkspaceDraft: () => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    setWorkspaceVerificationRow(ws.id, null, null);
    set({
      workspaces: s.workspaces.map((w) =>
        w.id === ws.id ? { ...w, verified_at: null, verified_source: null } : w,
      ),
      toastMessage: 'Marked as draft for editing.',
    });
  },

  recoverOverdueBlocks: (mode) => {
    const s = get();
    const anchorDay = s.startsInDays > 0 ? 1 : s.todayDayIndex;
    const overdueCount =
      s.startsInDays > 0
        ? 0
        : s.studyBlocks.filter(
            (b) =>
              b.workspace_id === s.activeWorkspaceId &&
              b.status === 'PENDING' &&
              b.day_index < anchorDay,
          ).length;
    if (overdueCount === 0) return { movedCount: 0 };
    const nextWsBlocks = applyOverdueRecovery({
      mode,
      workspaceId: s.activeWorkspaceId,
      currentDayIndex: anchorDay,
      blocks: s.studyBlocks.filter((b) => b.workspace_id === s.activeWorkspaceId),
    });
    upsertStudyBlocksForWorkspace(s.activeWorkspaceId, nextWsBlocks);
    const label =
      mode === 'MOVE_TO_TODAY'
        ? `Moved ${overdueCount} overdue item${overdueCount === 1 ? '' : 's'} to Day ${anchorDay} (Today).`
        : mode === 'SPREAD_3_DAYS'
          ? `Spread ${overdueCount} overdue item${overdueCount === 1 ? '' : 's'} over the next 3 days.`
          : `Shifted schedule forward to clear ${overdueCount} overdue item${overdueCount === 1 ? '' : 's'}.`;
    set({
      studyBlocks: [
        ...s.studyBlocks.filter((b) => b.workspace_id !== s.activeWorkspaceId),
        ...nextWsBlocks,
      ],
      toastMessage: label,
    });
    return { movedCount: overdueCount };
  },

  scheduleUnscheduledTopics: () => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return { addedCount: 0 };
    const linkSet = new Set(
      s.workspaceTopics
        .filter((wt) => wt.workspace_id === ws.id)
        .map((wt) => wt.topic_id),
    );
    const wsBlocks = s.studyBlocks.filter((b) => b.workspace_id === ws.id);
    const scheduledIds = new Set(wsBlocks.map((b) => b.topic_id).filter(Boolean));
    const missing = s.canonicalTopics
      .filter(
        (t) =>
          linkSet.has(t.id) &&
          t.skipped !== 1 &&
          t.mastery_status !== 'SOLID' &&
          !scheduledIds.has(t.id),
      )
      .sort((a, b) => (a.priority_order ?? 100) - (b.priority_order ?? 100));
    if (missing.length === 0) return { addedCount: 0 };

    const maxDay = wsBlocks.reduce((m, b) => Math.max(m, b.day_index), s.selectedDayIndex);
    const now = Date.now();
    const newBlocks: DbStudyBlockRow[] = missing.map((t, idx) => ({
      id: `fill_${ws.id}_${t.id}_${now}_${idx}`,
      workspace_id: ws.id,
      day_index: maxDay + 1 + Math.floor(idx / 2),
      topic_id: t.id,
      title: t.title,
      subject: t.subject,
      mins: Math.max(30, Math.round((t.est_hours || 1) * 45)),
      status: 'PENDING',
      completed_at: null,
      pushed_from_day: null,
      class_number: null,
      is_custom: 0,
      block_kind: 'STUDY',
      revision_step: null,
    }));
    for (const b of newBlocks) insertStudyBlockRow(b);
    set({
      studyBlocks: [...s.studyBlocks, ...newBlocks],
      toastMessage: `Scheduled ${newBlocks.length} missing topic${newBlocks.length === 1 ? '' : 's'}.`,
    });
    return { addedCount: newBlocks.length };
  },

  reorderTopicPriority: (topicId, direction) => {
    const s = get();
    const topic = s.canonicalTopics.find((t) => t.id === topicId);
    if (!topic) return;
    const linkSet = new Set(
      s.workspaceTopics
        .filter((wt) => wt.workspace_id === s.activeWorkspaceId)
        .map((wt) => wt.topic_id),
    );
    const siblings = s.canonicalTopics
      .filter((t) => linkSet.has(t.id) && t.subject === topic.subject && t.skipped !== 1)
      .sort((a, b) => (a.priority_order ?? 100) - (b.priority_order ?? 100));
    const idx = siblings.findIndex((t) => t.id === topicId);
    if (idx === -1) return;
    const swapIdx = direction === 'UP' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= siblings.length) return;

    const reordered = [...siblings];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, moved);
    const orderById = new Map<string, number>();
    reordered.forEach((t, i) => {
      const order = (i + 1) * 10;
      orderById.set(t.id, order);
      updateTopicPriorityOrderRow(t.id, order);
    });
    set({
      canonicalTopics: s.canonicalTopics.map((t) =>
        orderById.has(t.id)
          ? { ...t, priority_order: orderById.get(t.id), is_customized: 1 }
          : t,
      ),
    });
  },

  rebuildPendingInSyllabusOrder: (opts) => {
    const s = get();
    return s.scheduleSyllabusAcrossDays({
      startDay: opts?.startDay ?? s.selectedDayIndex,
      topicsPerDay: opts?.topicsPerDay ?? 3,
      minsPerTopic: opts?.minsPerTopic ?? 45,
      includeWeekends: opts?.includeWeekends ?? false,
      subjectFilter: null,
    });
  },

  logTelemetry: (startedAt, endedAt, blockId, completed) => {
    const hour = new Date(endedAt).getHours();
    const row: DbTelemetrySessionRow = {
      id: `tel_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      started_at: startedAt,
      ended_at: endedAt,
      block_id: blockId,
      completion_hour: hour,
      completed: completed ? 1 : 0,
    };
    insertTelemetryRow(row);
    set((s) => ({
      telemetrySessions: [...s.telemetrySessions, row],
    }));
  },

  boostTomorrow: (subject, title, currentDay) => {
    const s = get();
    const block = createBoostTomorrowBlock({
      workspaceId: s.activeWorkspaceId,
      currentDayIndex: currentDay,
      subject,
      title,
    });
    insertStudyBlockRow(block);
    set({
      studyBlocks: [...s.studyBlocks, block],
      toastMessage: `Added 35m ${subject} boost to Day ${currentDay + 1}.`,
    });
  },

  completeCbtDiagnosticAttempt: (attemptId, report) => {
    const s = get();
    const attemptRow: DbMockAttemptRow = {
      id: attemptId,
      workspace_id: s.activeWorkspaceId,
      taken_at: Date.now(),
      score: report.score,
      max_marks: report.maxMarks,
      pass1_sec: Math.round(report.attemptItems.reduce((a, b) => a + b.time_spent_sec, 0) * 0.7),
      pass2_sec: Math.round(report.attemptItems.reduce((a, b) => a + b.time_spent_sec, 0) * 0.3),
      sure_correct: report.sureCorrect,
      sure_total: report.sureTotal,
      fifty_correct: report.fiftyCorrect,
      fifty_total: report.fiftyTotal,
      guess_correct: report.guessCorrect,
      guess_total: report.guessTotal,
      autopsy_json: JSON.stringify(report.autopsyCounts),
      sectional_json: JSON.stringify(report.sectionalSummary),
      unseen_easy_tail_count: report.unseenEasyTailCount,
    };
    insertMockAttemptRow(attemptRow);
    insertPyqAttemptItems(report.attemptItems);

    const bandMap = new Map(report.topicDiagnostics.map((td) => [td.canonicalTopicId, td.band]));
    const updatedTopics = s.canonicalTopics.map((ct) => {
      const band = bandMap.get(ct.id);
      if (!band) return ct;
      updateCanonicalTopicDiagnosticBand(ct.id, band);
      const nextMastery =
        band === 'STRENGTH' ? 'SOLID' : band === 'SHAKY' || band === 'SPEED_GAP' ? 'OKAY' : ct.mastery_status;
      if (nextMastery !== ct.mastery_status) {
        updateCanonicalTopicRow({ ...ct, mastery_status: nextMastery, diagnostic_band: band });
      }
      return { ...ct, diagnostic_band: band, mastery_status: nextMastery };
    });

    set({
      mockAttempts: [...s.mockAttempts, attemptRow],
      pyqAttemptItems: [...s.pyqAttemptItems, ...report.attemptItems],
      canonicalTopics: updatedTopics,
      toastMessage: `Saved CBT Diagnostic (${report.score}/${report.maxMarks}).`,
    });
  },

  applyDiagnosticAutoRebalance: (topicDiagnostics) => {
    const s = get();
    const titleById = Object.fromEntries(s.canonicalTopics.map((t) => [t.id, t.title]));
    const added = buildAutoRebalanceBlocks({
      workspaceId: s.activeWorkspaceId,
      currentDayIndex: s.selectedDayIndex,
      topicDiagnostics,
      topicTitleById: titleById,
    });
    if (added.length === 0) {
      set({ toastMessage: 'No weaknesses or speed gaps to rebalance right now.' });
      return;
    }
    for (const b of added) insertStudyBlockRow(b);
    set({
      studyBlocks: [...s.studyBlocks, ...added],
      toastMessage: `Injected ${added.length} targeted repair blocks across next 7 days.`,
    });
  },

  importPyqPackJson: (raw) => {
    const res = validateImportedPyqPackJson(raw);
    if (!res.ok) return res;
    upsertPyqPackAndQuestions(res.pack, res.questions);
    set((s) => ({
      pyqPacks: [...s.pyqPacks, res.pack],
      pyqQuestions: [...s.pyqQuestions, ...res.questions],
      toastMessage: `Imported "${res.pack.name}" (${res.questions.length} Qs).`,
    }));
    return { ok: true, message: `Imported ${res.questions.length} PYQs into "${res.pack.name}".` };
  },

  setWorkspaceNccBonus: (bonus) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    updateWorkspaceNccAndUrdu(ws.id, bonus, ws.urdu_paper2_enabled ?? 0);
    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? { ...w, ncc_bonus: bonus } : w)),
      toastMessage: `NCC Bonus set to +${bonus} marks.`,
    });
  },

  toggleUrduPaper2: () => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const next = ws.urdu_paper2_enabled === 1 ? 0 : 1;
    updateWorkspaceNccAndUrdu(ws.id, ws.ncc_bonus ?? 0, next);
    set({
      workspaces: s.workspaces.map((w) =>
        w.id === ws.id ? { ...w, urdu_paper2_enabled: next } : w,
      ),
    });
  },

  exportBackupJson: () => {
    return buildSqliteBackupJson(loadFullBackupData());
  },

  importBackupJson: (raw) => {
    const validated = parseSqliteBackupJson(raw);
    if (!validated.ok) {
      return { ok: false, message: validated.message };
    }
    try {
      restoreFullSnapshot(validated.data);
      syncV16CurriculaIfNeeded();
      const snap = loadFullSnapshot();
      const theme = getThemePref();
      const rawActiveWsId = getPref('active_workspace', snap.workspaces[0]?.id ?? 'jkssb');
      const activeWorkspaceId = snap.workspaces.some((w) => w.id === rawActiveWsId)
        ? rawActiveWsId
        : (snap.workspaces[0]?.id ?? 'jkssb');
      setPref('active_workspace', activeWorkspaceId);
      useWeeklyStore.getState().hydrateForWorkspace(activeWorkspaceId);
      const selectedDayIndex = Number(getPref('selected_day', '1')) || 1;
      const ifThenCue = getPref('if_then_cue', 'Start with 5 minutes as soon as you sit down.');
      const userProfile = parseUserProfile(getPref(USER_PROFILE_PREF_KEY, ''));
      const onboardingCompleted = getPref('onboarding_completed', '1') === '1';
      useSakugaStore.getState().hydratePrefs();
      set({
        ...snap,
        theme,
        activeWorkspaceId,
        selectedDayIndex,
        ifThenCue,
        userProfile,
        onboardingCompleted,
        showSetupWizard: !onboardingCompleted,
        pyqPacks: snap.pyqPacks ?? [],
        pyqPassages: snap.pyqPassages ?? [],
        pyqQuestions: snap.pyqQuestions ?? [],
        pyqAttemptItems: snap.pyqAttemptItems ?? [],
        atlasChapters: snap.atlasChapters ?? [],
        blackbookItems: snap.blackbookItems ?? [],
        subjectConfigs: snap.subjectConfigs ?? [],
        courseClasses: snap.courseClasses ?? [],
        drillSessions: snap.drillSessions ?? [],
        examMilestones: snap.examMilestones ?? [],
        nursingInternals: snap.nursingInternals ?? [],
        nursingClinicalLogs: snap.nursingClinicalLogs ?? [],
        toastMessage: `Restored backup cleanly (v${validated.data.sourceVersion}).`,
      });
      get().rebuildSearchIndex();
      return { ok: true, message: 'Restored backup cleanly.' };
    } catch {
      return {
        ok: false,
        message: 'Restore failed and was rolled back. Existing data was not changed.',
      };
    }
  },

  createStudyPlan: (payload) => {
    const s = get();
    const todayIso = getLogicalStudyDate(Date.now());
    const startDateIso =
      payload.startDateIso && /^\d{4}-\d{2}-\d{2}$/.test(payload.startDateIso)
        ? payload.startDateIso
        : todayIso;
    const activeWs = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    const wsStart =
      activeWs?.start_date && /^\d{4}-\d{2}-\d{2}$/.test(activeWs.start_date)
        ? activeWs.start_date
        : todayIso;
    const startDayIndex = Math.max(1, diffDays(wsStart as StudyDate, startDateIso as StudyDate) + 1);
    const now = Date.now();
    const planId = `plan_${now}_${Math.random().toString(36).slice(2, 6)}`;
    const planRow: DbStudyPlanRow = {
      id: planId,
      workspace_id: s.activeWorkspaceId,
      name: payload.name.trim() || 'Study Plan',
      start_date: startDateIso,
      target_date: payload.targetDateIso,
      study_weekdays: JSON.stringify(payload.studyWeekdays),
      created_at: now,
    };

    const built = buildPointStudyPlan({
      items: payload.points,
      startDateIso,
      targetDateIso: payload.targetDateIso,
      startDayIndex,
      studyWeekdays: payload.studyWeekdays,
      minsPerPoint: payload.minsPerPoint,
      subjectOrder: payload.subjectOrder ?? 'MIX',
    });

    const newBlocks: DbStudyBlockRow[] = built.sessions.map((sess, idx) => {
      const ptsJson = JSON.stringify(sess.points);
      return {
        id: `pb_${planId}_${idx}_${now}`,
        workspace_id: s.activeWorkspaceId,
        day_index: sess.dayIndex,
        topic_id: sess.topicId,
        title: sess.title,
        subject: sess.subject,
        mins: sess.mins,
        status: 'PENDING',
        completed_at: null,
        pushed_from_day: null,
        block_kind: 'STUDY',
        track_kind: 'PRIMARY',
        is_custom: 1,
        points_json: ptsJson,
        target_subtopics_json: ptsJson,
        plan_id: planId,
      };
    });

    insertStudyPlanRow(planRow);
    for (const b of newBlocks) insertStudyBlockRow(b);

    set({
      studyPlans: [planRow, ...s.studyPlans],
      studyBlocks: [...s.studyBlocks, ...newBlocks],
      toastMessage: `Created "${planRow.name}" (${built.totalPoints} point${built.totalPoints === 1 ? '' : 's'}).`,
    });
    return { plan: planRow, blockCount: newBlocks.length };
  },

  changeStudyPlanDate: (planId, newTargetDateIso, studyWeekdaysOverride) => {
    const s = get();
    const plan = s.studyPlans.find((p) => p.id === planId);
    const todayIso = getLogicalStudyDate(Date.now());
    const startIso =
      plan?.start_date && /^\d{4}-\d{2}-\d{2}$/.test(plan.start_date) && plan.start_date <= newTargetDateIso
        ? plan.start_date
        : todayIso;
    s.changeStudyPlanDates(planId, startIso, newTargetDateIso, studyWeekdaysOverride);
  },

  changeStudyPlanDates: (planId, newStartDateIso, newTargetDateIso, studyWeekdaysOverride) => {
    const s = get();
    const plan = s.studyPlans.find((p) => p.id === planId);
    if (!plan) return;
    let weekdays: number[] = [0, 1, 2, 3, 4, 5, 6];
    if (studyWeekdaysOverride && studyWeekdaysOverride.length > 0) {
      weekdays = studyWeekdaysOverride;
    } else {
      try {
        const parsed = JSON.parse(plan.study_weekdays);
        if (Array.isArray(parsed) && parsed.length > 0) weekdays = parsed;
      } catch {
        weekdays = [0, 1, 2, 3, 4, 5, 6];
      }
    }

    const pendingOfPlan = s.studyBlocks.filter(
      (b) => b.plan_id === planId && b.status === 'PENDING',
    );
    const topicById = new Map(s.canonicalTopics.map((ct) => [ct.id, ct]));
    const items: PlanPointItem[] = [];
    let totalMins = 0;
    let totalPts = 0;
    for (const b of pendingOfPlan) {
      if (!b.topic_id) continue;
      const pts = getBlockPoints(b) ?? [];
      const tp = topicById.get(b.topic_id);
      const doneSet = new Set(tp ? parseStringList(tp.subtopics_done_json) : []);
      const rem = pts.filter((p) => !doneSet.has(p));
      totalMins += b.mins;
      totalPts += pts.length;
      for (const pt of rem) {
        items.push({
          topicId: b.topic_id,
          subject: b.subject,
          unitTitle: tp?.title ?? b.title,
          point: pt,
        });
      }
    }
    const avgMinsPerPoint = totalPts > 0 ? Math.max(5, Math.round(totalMins / totalPts)) : 15;
    const activeWs = s.workspaces.find((w) => w.id === plan.workspace_id);
    const wsStart =
      activeWs?.start_date && /^\d{4}-\d{2}-\d{2}$/.test(activeWs.start_date)
        ? activeWs.start_date
        : getLogicalStudyDate(Date.now());
    const safeStart =
      /^\d{4}-\d{2}-\d{2}$/.test(newStartDateIso) ? newStartDateIso : wsStart;
    const safeTarget =
      /^\d{4}-\d{2}-\d{2}$/.test(newTargetDateIso) && newTargetDateIso >= safeStart
        ? newTargetDateIso
        : safeStart;
    const startDayIndex = Math.max(1, diffDays(wsStart as StudyDate, safeStart as StudyDate) + 1);
    const now = Date.now();
    const built = buildPointStudyPlan({
      items,
      startDateIso: safeStart,
      targetDateIso: safeTarget,
      startDayIndex,
      studyWeekdays: weekdays,
      minsPerPoint: avgMinsPerPoint,
    });

    const newBlocks: DbStudyBlockRow[] = built.sessions.map((sess, idx) => {
      const ptsJson = JSON.stringify(sess.points);
      return {
        id: `pb_${planId}_${idx}_${now}`,
        workspace_id: plan.workspace_id,
        day_index: sess.dayIndex,
        topic_id: sess.topicId,
        title: sess.title,
        subject: sess.subject,
        mins: sess.mins,
        status: 'PENDING',
        completed_at: null,
        pushed_from_day: null,
        block_kind: 'STUDY',
        track_kind: 'PRIMARY',
        is_custom: 1,
        points_json: ptsJson,
        target_subtopics_json: ptsJson,
        plan_id: planId,
      };
    });

    const updatedPlan: DbStudyPlanRow = {
      ...plan,
      start_date: safeStart,
      target_date: safeTarget,
      study_weekdays: JSON.stringify(weekdays),
    };
    updateStudyPlanRow(updatedPlan);
    const oldIds = new Set(pendingOfPlan.map((b) => b.id));
    for (const id of oldIds) deleteStudyBlockRow(id);
    for (const b of newBlocks) insertStudyBlockRow(b);

    set({
      studyPlans: s.studyPlans.map((p) => (p.id === planId ? updatedPlan : p)),
      studyBlocks: [...s.studyBlocks.filter((b) => !oldIds.has(b.id)), ...newBlocks],
      toastMessage: `Updated "${plan.name}" (${safeStart} to ${safeTarget}).`,
    });
  },

  completePartialBlock: ({
    blockId,
    finishedPoints,
    stoppedAtNote,
    doneMinsOverride,
    targetDayIndex,
  }) => {
    const s = get();
    const block = s.studyBlocks.find((b) => b.id === blockId);
    if (!block) return null;
    const topic = block.topic_id
      ? s.canonicalTopics.find((ct) => ct.id === block.topic_id)
      : undefined;
    const allTopicSubs = topic ? parseStringList(topic.subtopics_json) : [];
    const scopedPts = getBlockPoints(block) ?? [];
    const blockPoints = scopedPts.length > 0 ? scopedPts : allTopicSubs;

    const split = buildPartialBlockSplit({
      block,
      blockPoints,
      finishedPoints,
      stoppedAtNote,
      doneMinsOverride,
      targetDayIndex,
      nowStamp: Date.now(),
    });

    updateStudyBlockRow(split.doneBlock);
    if (split.continuationBlock) {
      insertStudyBlockRow(split.continuationBlock);
    }

    let nextTopics = s.canonicalTopics;
    if (topic && split.finishedPoints.length > 0) {
      const prevDone = parseStringList(topic.subtopics_done_json);
      const sync = computeTickSessionSync({
        allPoints: allTopicSubs,
        prevDonePoints: prevDone,
        sessionPoints: split.finishedPoints,
      });
      const updatedTopic: DbCanonicalTopicRow = {
        ...topic,
        subtopics_done_json: JSON.stringify(sync.nextDonePoints),
        mastery_status: sync.nextMastery,
      };
      updateCanonicalTopicSubtopicsDone(topic.id, sync.nextDonePoints);
      updateCanonicalTopicRow(updatedTopic);
      nextTopics = s.canonicalTopics.map((ct) => (ct.id === topic.id ? updatedTopic : ct));
    }

    const nextBlocks = s.studyBlocks.map((b) => (b.id === blockId ? split.doneBlock : b));
    if (split.continuationBlock) nextBlocks.push(split.continuationBlock);

    set({
      canonicalTopics: nextTopics,
      studyBlocks: nextBlocks,
      toastMessage: split.continuationBlock
        ? `Saved part done. Remaining moved to Day ${split.continuationBlock.day_index}.`
        : 'All concepts finished and marked done.',
    });
    return { doneBlock: split.doneBlock, continuationBlock: split.continuationBlock };
  },

  makeBlockNext: (blockId) => {
    const s = get();
    const target = s.studyBlocks.find((b) => b.id === blockId);
    if (!target || target.status !== 'PENDING') return;
    const sameDayPending = s.studyBlocks.filter(
      (b) =>
        b.workspace_id === target.workspace_id &&
        b.day_index === target.day_index &&
        b.status === 'PENDING',
    );
    const minOrder = sameDayPending.reduce(
      (min, b) => Math.min(min, b.sort_order ?? 0),
      0,
    );
    const updated: DbStudyBlockRow = { ...target, sort_order: minOrder - 1 };
    updateStudyBlockRow(updated);
    set({
      studyBlocks: s.studyBlocks.map((b) => (b.id === blockId ? updated : b)),
      toastMessage: `Moved "${target.title.slice(0, 32)}" to Next up.`,
    });
  },

  takeRestDay: (fromDayIndex) => {
    const s = get();
    const startFrom = Math.max(1, fromDayIndex ?? s.todayDayIndex);
    const prevWsBlocks = s.studyBlocks.filter((b) => b.workspace_id === s.activeWorkspaceId);
    const shifted = shiftPendingBlocksByDays(
      s.studyBlocks,
      s.activeWorkspaceId,
      startFrom,
      1,
    );
    const changedWsBlocks = shifted.filter((b) => b.workspace_id === s.activeWorkspaceId);
    const movedCount = prevWsBlocks.filter(
      (b) => b.status === 'PENDING' && b.day_index >= startFrom,
    ).length;
    if (movedCount === 0) {
      set({ toastMessage: 'No upcoming tasks to shift.' });
      return 0;
    }
    upsertStudyBlocksForWorkspace(s.activeWorkspaceId, changedWsBlocks);
    set({
      studyBlocks: shifted,
      toastUndo: {
        kind: 'RESPREAD_PLAN',
        workspaceId: s.activeWorkspaceId,
        prevBlocks: prevWsBlocks,
      },
      toastMessage: `Rest day taken — pushed ${movedCount} pending task${movedCount === 1 ? '' : 's'} forward 1 day.`,
    });
    return movedCount;
  },

  saveAndApplyDailyNote: ({ dayIndex, dateIso, body, actions }) => {
    const s = get();
    const preNoteBackupJson = actions.length > 0 ? get().exportBackupJson() : null;
    const now = Date.now();
    const safeDay = Math.max(1, dayIndex);
    const noteId = `note_${s.activeWorkspaceId}_d${safeDay}`;
    let loggedCount = 0;
    let classCount = 0;
    let revCount = 0;
    let pushedCount = 0;
    let reopenedCount = 0;

    for (const act of actions) {
      if (act.kind === 'COMPLETE_TOPIC' && act.topicId) {
        if (act.matchedBlockId) {
          const curBlk = get().studyBlocks.find((b) => b.id === act.matchedBlockId);
          if (curBlk && curBlk.status === 'PENDING') {
            get().toggleBlockDone(curBlk.id);
          }
        } else {
          get().logStudiedTopic({
            dayIndex: safeDay,
            existingTopicId: act.topicId,
            title: act.topicTitle ?? act.label,
            subject: act.subject ?? 'General',
            mins: act.mins ?? 30,
            queueRevisions: act.intent !== 'WEAK',
          });
        }
        loggedCount += 1;
      } else if (act.kind === 'PARTIAL_TOPIC' && act.topicId) {
        const blk = act.matchedBlockId
          ? get().studyBlocks.find((b) => b.id === act.matchedBlockId)
          : undefined;
        if (blk && blk.status === 'PENDING') {
          get().completePartialBlock({
            blockId: blk.id,
            finishedPoints: [],
            stoppedAtNote: 'from note',
            doneMinsOverride: Math.max(10, Math.round((act.mins ?? blk.mins) / 2)),
            targetDayIndex: safeDay + 1,
          });
        } else {
          const topic = get().canonicalTopics.find((ct) => ct.id === act.topicId);
          const allPts = topic ? parseStringList(topic.subtopics_json) : [];
          get().logStudiedTopic({
            dayIndex: safeDay,
            existingTopicId: act.topicId,
            title: act.topicTitle ?? act.label,
            subject: act.subject ?? 'General',
            mins: act.mins ?? 30,
            selectedSubtopics: allPts.length > 0 ? allPts.slice(0, Math.max(1, Math.floor(allPts.length / 2))) : [],
            queueRevisions: false,
          });
        }
        loggedCount += 1;
      } else if (act.kind === 'MARK_MH_CLASS' && act.classNumber) {
        const clsRow = get().courseClasses.find(
          (c) => c.workspace_id === s.activeWorkspaceId && c.class_number === act.classNumber,
        );
        if (clsRow && clsRow.status !== 'DONE') {
          const nextCls: DbCourseClassRow = {
            ...clsRow,
            status: 'DONE',
            completed_at: now,
          };
          upsertCourseClassRow(nextCls);
          set((st) => ({
            courseClasses: st.courseClasses.map((c) => (c.id === nextCls.id ? nextCls : c)),
          }));
        }
        if (act.matchedBlockId) {
          const curBlk = get().studyBlocks.find((b) => b.id === act.matchedBlockId);
          if (curBlk && curBlk.status === 'PENDING') get().toggleBlockDone(curBlk.id);
        }
        classCount += 1;
      } else if (act.kind === 'ADD_EXTRA_TOPIC') {
        get().logStudiedTopic({
          dayIndex: safeDay,
          existingTopicId: null,
          title: act.topicTitle ?? act.label.replace(/^Extra:\s*/i, ''),
          subject: act.subject ?? 'General',
          mins: act.mins ?? 25,
          queueRevisions: true,
        });
        loggedCount += 1;
      } else if (act.kind === 'QUEUE_D1_REVIEW' && act.topicId) {
        const revBlk: DbStudyBlockRow = {
          id: `nrev_${act.topicId}_d${safeDay + 1}_${now}_${Math.random().toString(36).slice(2, 5)}`,
          workspace_id: s.activeWorkspaceId,
          day_index: safeDay + 1,
          topic_id: act.topicId,
          title: `D+1 Recall: ${act.topicTitle ?? act.label}`,
          subject: act.subject ?? 'General',
          mins: act.mins ?? 20,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
          class_number: null,
          is_custom: 0,
          block_kind: 'REVISION',
          revision_step: 1,
          track_kind: 'PRIMARY',
        };
        insertStudyBlockRow(revBlk);
        set((st) => ({ studyBlocks: [...st.studyBlocks, revBlk] }));
        revCount += 1;
      } else if (act.kind === 'REOPEN_AND_REVIEW' && act.topicId) {
        const topic = get().canonicalTopics.find((ct) => ct.id === act.topicId);
        if (topic && topic.mastery_status === 'SOLID') {
          const updated: DbCanonicalTopicRow = { ...topic, mastery_status: 'OKAY' };
          updateCanonicalTopicRow(updated);
          set((st) => ({
            canonicalTopics: st.canonicalTopics.map((ct) => (ct.id === topic.id ? updated : ct)),
          }));
          reopenedCount += 1;
        }
      } else if (act.kind === 'PUSH_UNTOUCHED') {
        const untouched = get().studyBlocks.filter(
          (b) =>
            b.workspace_id === s.activeWorkspaceId &&
            b.day_index === safeDay &&
            b.status === 'PENDING',
        );
        for (const blk of untouched) {
          get().moveBlockToDay(blk.id, safeDay + 1);
          pushedCount += 1;
        }
      }
    }

    const parts: string[] = [];
    if (loggedCount > 0) parts.push(`${loggedCount} logged`);
    if (classCount > 0) parts.push(`${classCount} class${classCount === 1 ? '' : 'es'}`);
    if (revCount > 0) parts.push(`${revCount} review${revCount === 1 ? '' : 's'}`);
    if (reopenedCount > 0) parts.push(`${reopenedCount} reopened`);
    if (pushedCount > 0) parts.push(`${pushedCount} pushed`);
    const summary = parts.length > 0 ? parts.join(' · ') : 'Saved note';

    const noteRow: DbDailyNoteRow = {
      id: noteId,
      workspace_id: s.activeWorkspaceId,
      day_index: safeDay,
      date_iso: dateIso,
      body: body.trim(),
      applied_summary: summary,
      updated_at: now,
    };
    upsertDailyNoteRow(noteRow);
    set((st) => ({
      dailyNotes: [noteRow, ...st.dailyNotes.filter((n) => n.id !== noteId)],
      toastUndo: preNoteBackupJson
        ? { kind: 'UNDO_DAILY_NOTE', backupJson: preNoteBackupJson, noteId }
        : null,
      toastMessage: parts.length > 0 ? `Note synced: ${summary}.` : 'Note saved.',
    }));
    return { summary, note: noteRow };
  },

  carryForwardWeekBlocks: (fromWeek, toDayIndex) => {
    const s = get();
    const wkStart = (fromWeek - 1) * 7 + 1;
    const wkEnd = wkStart + 6;
    const prevWsBlocks = s.studyBlocks.filter((b) => b.workspace_id === s.activeWorkspaceId);
    let moved = 0;
    const updatedBlocks = s.studyBlocks.map((b) => {
      if (
        b.workspace_id === s.activeWorkspaceId &&
        b.status === 'PENDING' &&
        b.day_index >= wkStart &&
        b.day_index <= wkEnd
      ) {
        moved += 1;
        return {
          ...b,
          day_index: toDayIndex,
          pushed_from_day: b.pushed_from_day ?? b.day_index,
        };
      }
      return b;
    });
    if (moved === 0) return 0;
    upsertStudyBlocksForWorkspace(
      s.activeWorkspaceId,
      updatedBlocks.filter((b) => b.workspace_id === s.activeWorkspaceId),
    );
    set({
      studyBlocks: updatedBlocks,
      toastUndo: {
        kind: 'RESPREAD_PLAN',
        workspaceId: s.activeWorkspaceId,
        prevBlocks: prevWsBlocks,
      },
      toastMessage: `Carried forward ${moved} task${moved === 1 ? '' : 's'} from Week ${fromWeek}.`,
    });
    return moved;
  },

  removeStudyPlan: (planId) => {
    const s = get();
    const plan = s.studyPlans.find((p) => p.id === planId);
    if (!plan) return;
    const removedBlocks = s.studyBlocks.filter(
      (b) => b.plan_id === planId && b.status === 'PENDING',
    );
    const dropIds = new Set(removedBlocks.map((b) => b.id));
    for (const id of dropIds) deleteStudyBlockRow(id);
    deleteStudyPlanRow(planId);
    set({
      studyPlans: s.studyPlans.filter((p) => p.id !== planId),
      studyBlocks: s.studyBlocks.filter((b) => !dropIds.has(b.id)),
      toastUndo: { kind: 'REMOVE_PLAN', plan, removedBlocks },
      toastMessage: `Removed "${plan.name}" (finished work kept).`,
    });
  },

  clearUpcomingAutoSessionsWithBackup: () => {
    const s = get();
    const backup = get().exportBackupJson();
    setPref('p2_pre_clear_backup_json', backup);
    const toRemove = s.studyBlocks.filter(
      (b) =>
        b.workspace_id === s.activeWorkspaceId &&
        b.status === 'PENDING' &&
        !b.plan_id,
    );
    const dropIds = new Set(toRemove.map((b) => b.id));
    for (const id of dropIds) deleteStudyBlockRow(id);
    set({
      studyBlocks: s.studyBlocks.filter((b) => !dropIds.has(b.id)),
      toastMessage: `Backup saved. Cleared ${toRemove.length} upcoming session${toRemove.length === 1 ? '' : 's'}.`,
    });
    return toRemove.length;
  },

  clearUpcomingPlan: () => {
    const s = get();
    const lockedCount = s.studyBlocks.filter(
      (b) =>
        b.workspace_id === s.activeWorkspaceId &&
        b.status === 'PENDING' &&
        (b.is_locked ?? 0) === 1,
    ).length;
    const removedBlocks = s.studyBlocks.filter(
      (b) =>
        b.workspace_id === s.activeWorkspaceId &&
        b.status === 'PENDING' &&
        (b.is_locked ?? 0) !== 1,
    );
    if (removedBlocks.length === 0) {
      set({
        toastMessage:
          lockedCount > 0
            ? `No unlocked sessions to clear (${lockedCount} locked kept safe).`
            : 'No unfinished sessions to clear.',
      });
      return 0;
    }
    const dropIds = removedBlocks.map((b) => b.id);
    const dropSet = new Set(dropIds);
    deleteStudyBlocksBatch(dropIds);
    set({
      studyBlocks: s.studyBlocks.filter((b) => !dropSet.has(b.id)),
      toastUndo: {
        kind: 'CLEAR_UPCOMING',
        workspaceId: s.activeWorkspaceId,
        removedBlocks,
      },
      toastMessage:
        lockedCount > 0
          ? `Cleared ${removedBlocks.length} sessions (${lockedCount} locked kept safe).`
          : `Cleared ${removedBlocks.length} unfinished session${removedBlocks.length === 1 ? '' : 's'}.`,
    });
    return removedBlocks.length;
  },

  removePendingSessionGroup: (blockIds, label) => {
    const s = get();
    if (blockIds.length === 0) return 0;
    const idSet = new Set(blockIds);
    const removedBlocks = s.studyBlocks.filter(
      (b) =>
        b.workspace_id === s.activeWorkspaceId &&
        b.status === 'PENDING' &&
        idSet.has(b.id),
    );
    if (removedBlocks.length === 0) return 0;
    const dropIds = removedBlocks.map((b) => b.id);
    const dropSet = new Set(dropIds);
    deleteStudyBlocksBatch(dropIds);
    set({
      studyBlocks: s.studyBlocks.filter((b) => !dropSet.has(b.id)),
      toastUndo: {
        kind: 'CLEAR_UPCOMING',
        workspaceId: s.activeWorkspaceId,
        removedBlocks,
      },
      toastMessage: `Removed ${label} (${removedBlocks.length} session${removedBlocks.length === 1 ? '' : 's'}).`,
    });
    return removedBlocks.length;
  },

  resetWorkspaceProgress: () => {
    const s = get();
    try {
      const backup = get().exportBackupJson();
      setPref('p3_pre_reset_backup_json', backup);
      const affected = findAffectedWorkspacesForTopicReset({
        activeWorkspaceId: s.activeWorkspaceId,
        workspaces: s.workspaces,
        workspaceTopics: s.workspaceTopics,
      });
      resetWorkspaceProgressInDb(s.activeWorkspaceId, affected.topicIds);
      set({ hydrated: false });
      get().hydrate();
      useLearningStore.getState().hydrate();
      useWeeklyStore.getState().hydrateForWorkspace(get().activeWorkspaceId);
      set({
        toastUndo: null,
        lastUndoPush: null,
        toastMessage: 'Backup saved. Progress reset.',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showKuonAlert('Could not reset progress', `Your data is safe. Error: ${msg}`);
    }
  },

  eraseAllUserData: () => {
    try {
      const backup = get().exportBackupJson();
      eraseAllUserDataInDb(backup);
      set({ hydrated: false });
      get().hydrate();
      useLearningStore.getState().hydrate();
      useSakugaStore.getState().hydratePrefs();
      useWeeklyStore.getState().hydrateForWorkspace(get().activeWorkspaceId);
      set({
        showSetupWizard: true,
        onboardingCompleted: false,
        toastUndo: null,
        lastUndoPush: null,
        toastMessage: 'Backup saved. All user data erased.',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showKuonAlert('Could not erase data', `Your data is safe. Error: ${msg}`);
    }
  },

  activateNursingWorkspace: (initialSemester = 3, toggles) => {
    const wsId = 'bsc_nursing_inc';
    const semSeed = getNursingSemesterSeed(initialSemester);
    const todayIso = getLogicalStudyDate(Date.now());
    const now = Date.now();
    const subjectNames = semSeed.courses.map((c) => c.shortLabel);

    const existing = get().workspaces.find((w) => w.id === wsId);
    const profile: WorkspaceProfileConfig = {
      goalCategory: 'SEMESTER',
      enableMocks: false,
      enableSpeedDrills: false,
      enableTyping: false,
      dailyMinutes: 180,
      sideTrackDailyMinutes: 0,
      studyDaysPerWeek: 6,
      sideTrackSubjects: [],
      totalPlannedDays: 90,
      depth: 'STANDARD',
      nursingSemester: initialSemester,
      enableNursingTestSlicer: toggles?.enableNursingTestSlicer ?? true,
      enableNursingPyqVault: toggles?.enableNursingPyqVault ?? true,
      enableNursingInternals: toggles?.enableNursingInternals ?? true,
      enableNursingClinicalLogbook: toggles?.enableNursingClinicalLogbook ?? true,
    };

    const wsRow: DbWorkspaceRow = existing
      ? {
          ...existing,
          subjects_json: JSON.stringify(subjectNames),
          profile_json: JSON.stringify(profile),
        }
      : {
          id: wsId,
          name: 'B.Sc. Nursing (INC / JU)',
          is_dated: 0,
          start_date: todayIso,
          exam_date: null,
          pace_weeks: 13,
          emergency_mode: 0,
          taper_days: 7,
          total_questions: 75,
          max_marks: 75,
          pos_mark: 1,
          neg_mark: 0,
          target_cutoff: 38,
          typing_benchmark_wpm: 0,
          subjects_json: JSON.stringify(subjectNames),
          is_custom: 1,
          is_customized: 1,
          source_filename: 'INC Gazette F.No. 11-1/2019-INC',
          imported_at: now,
          verified_at: now,
          verified_source: 'INC Gazette F.No. 11-1/2019-INC (Jammu Univ.)',
          revision_days_json: '[3,7]',
          profile_json: JSON.stringify(profile),
        };

    insertWorkspaceRow(wsRow);

    // Seed / upgrade all units for the chosen semester idempotently (preserving user completions!)
    syncNursingSemesterToDb(wsId, initialSemester, get().canonicalTopics);

    // Seed clinical procedures for active semester idempotently
    const procs = getClinicalProceduresForSemester(initialSemester);
    const procRows: DbNursingClinicalLogRow[] = procs.map((p) => ({
      id: `${wsId}_${p.id}`,
      workspace_id: wsId,
      semester: initialSemester,
      procedure_id: p.id,
      category: p.category,
      title: p.title,
      skill_lab_done: 0,
      clinical_done: 0,
      status: 'PENDING',
      notes: '',
      updated_at: now,
    }));
    upsertNursingClinicalLogBatch(procRows);

    // Phase 2: Nothing is auto-scheduled for B.Sc. Nursing until she chooses what to study.

    const snap = loadFullSnapshot();
    const todayInfo = computeTodayDayIndex(wsRow.start_date, todayIso);
    setPref('active_workspace', wsId);
    setPref('selected_day', String(todayInfo.todayDay));
    setPref('onboarding_completed', '1');
    set({
      ...snap,
      activeWorkspaceId: wsId,
      selectedDayIndex: todayInfo.todayDay,
      todayDayIndex: todayInfo.todayDay,
      startsInDays: todayInfo.startsInDays,
      onboardingCompleted: true,
      showSetupWizard: false,
      examMilestones: snap.examMilestones ?? [],
      nursingInternals: snap.nursingInternals ?? [],
      nursingClinicalLogs: snap.nursingClinicalLogs ?? [],
      dailyNotes: snap.dailyNotes ?? [],
      toastMessage: `B.Sc. Nursing (${semSeed.shortLabel}) ready.`,
    });
  },

  switchNursingSemester: (semester) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return;
    const prevProfile = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const nextProfile: WorkspaceProfileConfig = {
      ...prevProfile,
      nursingSemester: semester,
    };
    const semSeed = getNursingSemesterSeed(semester);
    const subjectNames = semSeed.courses.map((c) => c.shortLabel);
    const now = Date.now();

    updateWorkspaceProfileRow(ws.id, JSON.stringify(nextProfile));
    updateWorkspaceMetadataRow({
      id: ws.id,
      name: ws.name,
      subjects_json: JSON.stringify(subjectNames),
      is_customized: 1,
    });

    syncNursingSemesterToDb(ws.id, semester, s.canonicalTopics);

    const procs = getClinicalProceduresForSemester(semester);
    upsertNursingClinicalLogBatch(
      procs.map((p) => ({
        id: `${ws.id}_${p.id}`,
        workspace_id: ws.id,
        semester,
        procedure_id: p.id,
        category: p.category,
        title: p.title,
        skill_lab_done: 0,
        clinical_done: 0,
        status: 'PENDING',
        notes: '',
        updated_at: now,
      })),
    );

    const snap = loadFullSnapshot();
    set({
      ...snap,
      examMilestones: snap.examMilestones ?? [],
      nursingInternals: snap.nursingInternals ?? [],
      nursingClinicalLogs: snap.nursingClinicalLogs ?? [],
      dailyNotes: snap.dailyNotes ?? [],
      toastMessage: `Switched to ${semSeed.label}.`,
    });
  },

  createExamMilestone: (payload) => {
    const s = get();
    const row: DbExamMilestoneRow = {
      id: `ms_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      workspace_id: s.activeWorkspaceId,
      semester: payload.semester,
      title: payload.title.trim() || 'Class Test',
      kind: payload.kind,
      exam_date: payload.examDate,
      unit_topic_ids_json: JSON.stringify(payload.unitTopicIds),
      daily_mins: Math.max(30, payload.dailyMins),
      status: 'ACTIVE',
      created_at: Date.now(),
    };
    upsertExamMilestoneRow(row);
    set({
      examMilestones: [...s.examMilestones, row],
      toastMessage: `Created "${row.title}" (${payload.unitTopicIds.length} units).`,
    });
    return row;
  },

  deleteExamMilestone: (id) => {
    const s = get();
    const cleaned = removePendingMilestoneBlocks(s.studyBlocks, id);
    for (const blkId of cleaned.removedIds) deleteStudyBlockRow(blkId);
    deleteExamMilestoneRow(id);
    set({
      examMilestones: s.examMilestones.filter((m) => m.id !== id),
      studyBlocks: cleaned.remaining,
      toastMessage:
        cleaned.removedIds.length > 0
          ? `Test removed along with ${cleaned.removedIds.length} unfinished session${cleaned.removedIds.length === 1 ? '' : 's'}.`
          : 'Test milestone removed.',
    });
  },

  updateExamMilestone: ({ id, title, examDate, unitTopicIds }) => {
    const s = get();
    const existing = s.examMilestones.find((m) => m.id === id);
    if (!existing) return;
    const updated: DbExamMilestoneRow = {
      ...existing,
      title: title.trim() || existing.title,
      exam_date: examDate,
      unit_topic_ids_json: JSON.stringify(unitTopicIds),
    };
    upsertExamMilestoneRow(updated);
    set({
      examMilestones: s.examMilestones.map((m) => (m.id === id ? updated : m)),
      toastMessage: 'Class test updated.',
    });
  },

  archiveExamMilestone: (id, done = true) => {
    const s = get();
    const existing = s.examMilestones.find((m) => m.id === id);
    if (!existing) return;
    const updated: DbExamMilestoneRow = {
      ...existing,
      status: done ? 'DONE' : 'ACTIVE',
    };
    upsertExamMilestoneRow(updated);
    set({
      examMilestones: s.examMilestones.map((m) => (m.id === id ? updated : m)),
      toastMessage: done ? 'Class test marked done.' : 'Class test restored.',
    });
  },

  spreadMilestoneToPlan: (milestoneId) => {
    const s = get();
    const ms = s.examMilestones.find((m) => m.id === milestoneId);
    if (!ms) return { addedBlocks: 0, daysRemaining: 1, paceStatus: 'ON_TRACK' };

    const unitIds = parseStringList(ms.unit_topic_ids_json);
    const topicById = new Map(s.canonicalTopics.map((ct) => [ct.id, ct]));
    const selectedTopics = unitIds
      .map((id) => topicById.get(id))
      .filter((t): t is DbCanonicalTopicRow => Boolean(t))
      .map((ct) => {
        const prog = computeTopicProgress(ct);
        return {
          id: ct.id,
          subject: ct.subject,
          title: ct.title,
          estHours: ct.est_hours,
          isDone: prog.isStrictlyDone,
          doneSubtopics: prog.doneSubtopics,
          totalSubtopics: prog.totalSubtopics,
        };
      });

    const todayIso = getLogicalStudyDate(Date.now());
    const plan = buildMilestoneStudyPlan({
      title: ms.title,
      examDateIso: ms.exam_date,
      todayIso,
      selectedTopics,
      dailyMinutes: ms.daily_mins,
      reserveRevisionDays: 2,
    });

    const baseDay = s.todayDayIndex;
    const now = Date.now();
    // Attach exact remaining points (`points_json`) to each generated milestone block
    const studyByTopic = new Map<string, number[]>();
    plan.blocks.forEach((b, i) => {
      if (b.blockKind !== 'REVISION' && b.topicId) {
        const list = studyByTopic.get(b.topicId) ?? [];
        list.push(i);
        studyByTopic.set(b.topicId, list);
      }
    });
    const pointsByIdx = new Map<number, string | null>();
    for (const [topicId, idxs] of studyByTopic.entries()) {
      const ct = topicById.get(topicId);
      const allSubs = ct ? parseStringList(ct.subtopics_json) : [];
      const doneSubs = new Set(ct ? parseStringList(ct.subtopics_done_json) : []);
      const rem = allSubs.filter((x) => !doneSubs.has(x));
      if (rem.length === 0) continue;
      if (idxs.length === 1) {
        pointsByIdx.set(idxs[0], JSON.stringify(rem));
      } else {
        const chunkSize = Math.ceil(rem.length / idxs.length);
        idxs.forEach((blockIdx, k) => {
          const slice = rem.slice(k * chunkSize, (k + 1) * chunkSize);
          pointsByIdx.set(blockIdx, JSON.stringify(slice));
        });
      }
    }

    const newBlocks: DbStudyBlockRow[] = plan.blocks.map((b, i) => {
      const ptsJson = pointsByIdx.get(i) ?? null;
      return {
        id: `ms_blk_${ms.id}_${i}_${now}`,
        workspace_id: s.activeWorkspaceId,
        day_index: baseDay + b.dayOffset,
        topic_id: b.topicId,
        title: b.title,
        subject: b.subject,
        mins: b.mins,
        status: 'PENDING',
        completed_at: null,
        pushed_from_day: null,
        block_kind: b.blockKind,
        track_kind: 'PRIMARY',
        is_custom: 1,
        points_json: ptsJson,
        target_subtopics_json: ptsJson,
      };
    });

    const replaced = replacePendingMilestoneBlocks(s.studyBlocks, ms.id, newBlocks);
    for (const oldId of replaced.removedIds) deleteStudyBlockRow(oldId);
    for (const b of newBlocks) insertStudyBlockRow(b);
    set({
      studyBlocks: replaced.blocks,
      toastMessage: `Scheduled ${newBlocks.length} blocks for ${ms.title}.`,
    });
    return {
      addedBlocks: newBlocks.length,
      daysRemaining: plan.daysRemaining,
      paceStatus: plan.paceStatus,
    };
  },

  startNursingClassTestMode: (payload) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) return { addedBlocks: 0, warning: null };
    const profile = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    if (!isNursingWorkspaceProfile(profile)) return { addedBlocks: 0, warning: null };

    const todayIso = getLogicalStudyDate(Date.now());
    const todayDay = Math.max(1, s.todayDayIndex);
    const prevActive = profile.activeClassTestMode ?? null;
    const topicById = new Map(s.canonicalTopics.map((ct) => [ct.id, ct]));
    const selectedTopics = payload.topicIds
      .map((id) => topicById.get(id))
      .filter((t): t is DbCanonicalTopicRow => Boolean(t))
      .map((ct) => {
        const prog = computeTopicProgress(ct);
        return {
          id: ct.id,
          subject: ct.subject,
          title: ct.title,
          estHours: ct.est_hours,
          isDone: prog.isStrictlyDone,
          doneSubtopics: prog.doneSubtopics,
          totalSubtopics: prog.totalSubtopics,
        };
      });

    const built = buildClassTestPlanBlocks({
      workspaceId: ws.id,
      milestoneId: payload.milestoneId,
      title: payload.title,
      testDate: payload.testDate,
      todayIso,
      todayDayIndex: todayDay,
      dailyMinutes: payload.dailyMinutes,
      selectedTopics,
      nowStamp: Date.now(),
    });

    const enrichedBlocks: DbStudyBlockRow[] = built.blocks.map((blk) => {
      if (!blk.topic_id || blk.block_kind === 'REVISION') return blk;
      const ct = topicById.get(blk.topic_id);
      if (!ct) return blk;
      const allSubs = parseStringList(ct.subtopics_json);
      const doneSubs = new Set(parseStringList(ct.subtopics_done_json));
      const rem = allSubs.filter((x) => !doneSubs.has(x));
      if (rem.length === 0) return blk;
      const ptsJson = JSON.stringify(rem);
      return { ...blk, points_json: ptsJson, target_subtopics_json: ptsJson };
    });

    const retainedBlocks = s.studyBlocks.filter((b) => {
      if (b.workspace_id !== ws.id) return true;
      if (b.status === 'DONE') return true;
      if (isClassTestBlock(b)) {
        if (payload.switchFromActive && prevActive) return false;
        if (isClassTestBlock(b, payload.milestoneId)) return false;
      }
      return true;
    });

    const nextStudyBlocks = [...retainedBlocks, ...enrichedBlocks].sort(
      (a, b) => a.day_index - b.day_index,
    );
    const cleanTitle = normalizeClassTestTitle(payload.title);
    const nextMode: ActiveClassTestMode = {
      milestoneId: payload.milestoneId,
      title: cleanTitle,
      kind: payload.kind,
      testDate: payload.testDate,
      startedAtDate:
        payload.switchFromActive && prevActive ? prevActive.startedAtDate : todayIso,
      pausedFromDayIndex:
        payload.switchFromActive && prevActive ? prevActive.pausedFromDayIndex : todayDay,
      topicIds: [...payload.topicIds],
      mainPlanBehavior: payload.mainPlanBehavior === 'HALF' ? 'HALF' : 'PAUSE',
    };
    const nextWs: DbWorkspaceRow = {
      ...ws,
      profile_json: JSON.stringify({
        ...profile,
        activeClassTestMode: nextMode,
      }),
    };

    insertWorkspaceRow(nextWs);
    upsertStudyBlocksForWorkspace(
      ws.id,
      nextStudyBlocks.filter((b) => b.workspace_id === ws.id),
    );
    setPref('selected_day', String(todayDay));

    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
      studyBlocks: nextStudyBlocks,
      selectedDayIndex: todayDay,
      toastMessage: `Class Test Mode started: ${payload.title}.`,
    });
    return { addedBlocks: enrichedBlocks.length, warning: built.warning };
  },

  finishNursingClassTestMode: (payload) => {
    const s = get();
    const ws = s.workspaces.find((w) => w.id === s.activeWorkspaceId);
    if (!ws) {
      return { pausedDays: 0, shiftedMainBlocks: 0, convertedToRevision: 0, skippedDone: 0 };
    }
    const profile = parseWorkspaceProfile(ws.profile_json, ws.typing_benchmark_wpm);
    const activeMode = profile.activeClassTestMode;
    if (!activeMode) {
      return { pausedDays: 0, shiftedMainBlocks: 0, convertedToRevision: 0, skippedDone: 0 };
    }

    const todayIso = getLogicalStudyDate(Date.now());
    const wsBlocks = s.studyBlocks.filter((b) => b.workspace_id === ws.id);
    const otherWsBlocks = s.studyBlocks.filter((b) => b.workspace_id !== ws.id);

    const doneTopicIds = new Set<string>();
    for (const id of activeMode.topicIds) {
      const ct = s.canonicalTopics.find((c) => c.id === id);
      if (ct && computeTopicProgress(ct).isStrictlyDone) {
        doneTopicIds.add(id);
      }
    }
    for (const b of wsBlocks) {
      if (b.status === 'DONE' && isClassTestBlock(b, activeMode.milestoneId) && b.topic_id) {
        doneTopicIds.add(b.topic_id);
      }
    }

    const resumed = resumeMainPlanAfterClassTest({
      existingBlocks: wsBlocks,
      activeMode,
      todayIso,
      lockedDays: payload.lockedDays,
      doneTopicIds,
      convertDoneToRevision: payload.convertDoneToRevision,
      cancelNoShift: payload.cancelNoShift,
    });

    const nextProfile: WorkspaceProfileConfig = {
      ...profile,
      activeClassTestMode: null,
    };
    const nextWs: DbWorkspaceRow = {
      ...ws,
      profile_json: JSON.stringify(nextProfile),
    };

    insertWorkspaceRow(nextWs);
    upsertStudyBlocksForWorkspace(ws.id, resumed.blocks);

    // Optional test score entry logged directly into Notes -> Revisions & Mocks
    let finalBlocks = [...otherWsBlocks, ...resumed.blocks];
    const cleanScore = payload.testScoreLabel?.trim();
    if (!payload.cancelNoShift && cleanScore) {
      const scoreBlk: DbStudyBlockRow = {
        id: `pcard_ctscore_${activeMode.milestoneId}_${Date.now()}`,
        workspace_id: ws.id,
        day_index: Math.max(1, s.todayDayIndex),
        topic_id: null,
        title: `${normalizeClassTestTitle(activeMode.title)} — Score: ${cleanScore}`,
        subject: 'Class Test',
        mins: 45,
        status: 'DONE',
        completed_at: Date.now(),
        pushed_from_day: null,
        class_number: null,
        is_custom: 1,
        block_kind: 'REVISION',
        revision_step: null,
        track_kind: 'PRIMARY',
      };
      insertStudyBlockRow(scoreBlk);
      finalBlocks = [...finalBlocks, scoreBlk];
    }

    set({
      workspaces: s.workspaces.map((w) => (w.id === ws.id ? nextWs : w)),
      studyBlocks: finalBlocks,
      toastMessage: payload.cancelNoShift
        ? 'Test cancelled. Main plan resumed.'
        : resumed.pausedDays > 0
          ? `Main plan shifted +${resumed.pausedDays}d (0 overdue).`
          : 'Main plan resumed.',
    });
    return {
      pausedDays: resumed.pausedDays,
      shiftedMainBlocks: resumed.shiftedMainBlocks,
      convertedToRevision: resumed.convertedToRevision,
      skippedDone: resumed.skippedDone,
    };
  },

  upsertNursingInternal: (payload) => {
    const s = get();
    const id = `${s.activeWorkspaceId}_s${payload.semester}_${payload.course_code.replace(/[^a-zA-Z0-9]/g, '_')}`;
    const row: DbNursingInternalRow = {
      ...payload,
      id,
      workspace_id: s.activeWorkspaceId,
      updated_at: Date.now(),
    };
    upsertNursingInternalRow(row);
    set((prev) => {
      const idx = prev.nursingInternals.findIndex((r) => r.id === id);
      const next = [...prev.nursingInternals];
      if (idx >= 0) next[idx] = row;
      else next.push(row);
      return { nursingInternals: next };
    });
  },

  updateNursingClinicalLog: (procedureId, patch) => {
    const s = get();
    const existing = s.nursingClinicalLogs.find(
      (r) => r.workspace_id === s.activeWorkspaceId && r.procedure_id === procedureId,
    );
    if (!existing) return;
    const nextRow: DbNursingClinicalLogRow = {
      ...existing,
      ...patch,
      updated_at: Date.now(),
    };
    upsertNursingClinicalLogRow(nextRow);
    set((prev) => ({
      nursingClinicalLogs: prev.nursingClinicalLogs.map((r) =>
        r.id === existing.id ? nextRow : r,
      ),
    }));
  },
}));
