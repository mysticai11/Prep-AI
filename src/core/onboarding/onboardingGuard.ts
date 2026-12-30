// Pure TypeScript onboarding guard & adaptive workspace profile helper (zero RN / Expo imports).
import type { PhaseBreakdown, SyllabusDepth } from './durationRecommender';

export type WorkspaceGoalCategory = 'COMPETITIVE' | 'SEMESTER' | 'TECH_SKILL' | 'CUSTOM';

export type TriExamId = 'jkbank_ba' | 'jkssb_ja' | 'jkpsi' | 'jkp_constable';
export type QuadExamId = TriExamId;

export type PersonalRole = 'his_competitive' | 'her_nursing';

export type TopicSizeTier = 'S' | 'M' | 'L' | 'HABIT';
export type TopicStudyStage = 'UNTOUCHED' | 'IN_PROGRESS' | 'LEARNED' | 'HABIT_ACTIVE';
export type ClassTestMainPlanBehavior = 'PAUSE' | 'HALF';

export interface TopicLivingState {
  sizeTier: TopicSizeTier;
  stage: TopicStudyStage;
  sessionsLogged: number;
  minutesLogged: number;
  practiceSetsDone: number;
  lastStudiedDate: string | null; // YYYY-MM-DD
  learnedDate: string | null; // YYYY-MM-DD
  revisionCount: number;
  nextRevisionDate: string | null; // YYYY-MM-DD
  isWeak?: boolean;
  pinnedUpNext?: boolean;
}

export interface ManualDayItem {
  id: string;
  topicId?: string;
  title: string;
  subject: string;
  plannedMins: number;
  done?: boolean;
}

export interface PersonalProfileExtras {
  personalRole?: PersonalRole;
  displayName?: string;
  // His mode: lecture subjects & small-batch self-study
  lectureSubjects?: string[];
  mathsHeroLabel?: string;
  reasoningCourseLabel?: string;
  activeBatchTopicIds?: string[] | null;
  activeBatchTargetDays?: number | null;
  activeBatchStartedAt?: string | null; // YYYY-MM-DD
  classesOnlyToday?: boolean;
  // Her mode: travel/vacation pause & per-subject datesheets
  vacationPaused?: boolean;
  vacationPausedAt?: string | null; // YYYY-MM-DD
  semesterExamDate?: string | null; // YYYY-MM-DD
  nursingSubjectExamDates?: Record<string, string | null>;
  // Living planner (additive, zero SQLite schema migration)
  topicStates?: Record<string, TopicLivingState>;
  manualDayOverrides?: Record<string, ManualDayItem[]>;
  lightDayDate?: string | null; // YYYY-MM-DD
  todaySwappedOut?: { dateIso: string; topicIds: string[] } | null;
}

export type WeeklyStudyMode = 'WEEKLY_TIMETABLE' | 'SEQUENTIAL_SUBJECT' | 'ALL_DAILY';

export interface TriExamEnabledModules {
  typingLab: boolean;
  petPstChecklist: boolean;
  pyqMocks: boolean;
  speedDrills: boolean;
}

export interface ActiveClassTestMode {
  milestoneId: string;
  title: string;
  kind: 'CLASS_TEST' | 'SESSIONAL_1' | 'SESSIONAL_2' | 'PRE_SEM' | 'END_SEM';
  testDate: string; // YYYY-MM-DD
  startedAtDate: string; // YYYY-MM-DD (exact pause start date)
  pausedFromDayIndex: number;
  topicIds: string[];
  mainPlanBehavior?: ClassTestMainPlanBehavior;
}

export interface WorkspaceProfileConfig extends PersonalProfileExtras {
  goalCategory: WorkspaceGoalCategory;
  enableMocks: boolean;
  enableSpeedDrills: boolean;
  enableTyping: boolean;
  dailyMinutes: number;
  sideTrackDailyMinutes: number;
  studyDaysPerWeek: 5 | 6 | 7;
  sideTrackSubjects: string[];
  totalPlannedDays: number;
  depth: SyllabusDepth;
  phases?: PhaseBreakdown;
  nursingSemester?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  enableNursingTestSlicer?: boolean;
  enableNursingPyqVault?: boolean;
  enableNursingInternals?: boolean;
  enableNursingClinicalLogbook?: boolean;
  activeClassTestMode?: ActiveClassTestMode | null;
  // Hybrid 3-exam planner & strict profile lock-in (all optional & additive)
  profileLocked?: boolean;
  lockedExamIds?: TriExamId[];
  examDates?: Record<string, string | null>;
  manualExamOrder?: TriExamId[];
  mathsHeroEnabled?: boolean;
  mathsHeroWeekdays?: number[];
  mathsHeroStartClass?: number;
  enabledModules?: TriExamEnabledModules;
  // User-controlled weekly timetable (optional & additive, zero DB migration)
  weeklyStudyMode?: WeeklyStudyMode;
  subjectWeekdays?: Record<string, number[]>;
  sequentialSubjectOrder?: string[];
  revisionWeekday?: number;
  enableDailyRecap?: boolean;
}

export function isNursingWorkspaceProfile(profile: WorkspaceProfileConfig): boolean {
  return Boolean(profile.nursingSemester);
}

export function defaultWorkspaceProfile(
  fallbackTypingWpm?: number | null,
): WorkspaceProfileConfig {
  return {
    goalCategory: 'COMPETITIVE',
    enableMocks: true,
    enableSpeedDrills: true,
    enableTyping: (fallbackTypingWpm ?? 0) > 0,
    dailyMinutes: 240,
    sideTrackDailyMinutes: 0,
    studyDaysPerWeek: 7,
    sideTrackSubjects: [],
    totalPlannedDays: 60,
    depth: 'STANDARD',
  };
}

export function parseWorkspaceProfile(
  rawJson: string | null | undefined,
  fallbackTypingWpm?: number | null,
): WorkspaceProfileConfig {
  const base = defaultWorkspaceProfile(fallbackTypingWpm);
  if (!rawJson) return base;
  try {
    const parsed = JSON.parse(rawJson) as Partial<WorkspaceProfileConfig>;
    if (!parsed || typeof parsed !== 'object') return base;
    const goalCategory: WorkspaceGoalCategory =
      parsed.goalCategory === 'SEMESTER' ||
      parsed.goalCategory === 'TECH_SKILL' ||
      parsed.goalCategory === 'CUSTOM' ||
      parsed.goalCategory === 'COMPETITIVE'
        ? parsed.goalCategory
        : base.goalCategory;
    const depth: SyllabusDepth =
      parsed.depth === 'LIGHT' || parsed.depth === 'VAST' || parsed.depth === 'STANDARD'
        ? parsed.depth
        : base.depth;
    const studyDaysPerWeek: 5 | 6 | 7 =
      parsed.studyDaysPerWeek === 5 ||
      parsed.studyDaysPerWeek === 6 ||
      parsed.studyDaysPerWeek === 7
        ? parsed.studyDaysPerWeek
        : base.studyDaysPerWeek;

    const rawSem = parsed.nursingSemester;
    const nursingSemester =
      typeof rawSem === 'number' && Number.isInteger(rawSem) && rawSem >= 1 && rawSem <= 8
        ? (rawSem as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8)
        : undefined;
    const isNursing = nursingSemester !== undefined;

    const validMilestoneKind = (
      v: unknown,
    ): v is ActiveClassTestMode['kind'] =>
      v === 'CLASS_TEST' ||
      v === 'SESSIONAL_1' ||
      v === 'SESSIONAL_2' ||
      v === 'PRE_SEM' ||
      v === 'END_SEM';
    const rawCtm = parsed.activeClassTestMode;
    const activeClassTestMode: ActiveClassTestMode | null =
      isNursing &&
      rawCtm &&
      typeof rawCtm === 'object' &&
      typeof rawCtm.milestoneId === 'string' &&
      rawCtm.milestoneId.trim().length > 0 &&
      typeof rawCtm.title === 'string' &&
      rawCtm.title.trim().length > 0 &&
      validMilestoneKind(rawCtm.kind) &&
      typeof rawCtm.testDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(rawCtm.testDate) &&
      typeof rawCtm.startedAtDate === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(rawCtm.startedAtDate) &&
      typeof rawCtm.pausedFromDayIndex === 'number' &&
      Number.isInteger(rawCtm.pausedFromDayIndex) &&
      rawCtm.pausedFromDayIndex >= 1 &&
      Array.isArray(rawCtm.topicIds)
        ? {
            milestoneId: rawCtm.milestoneId.trim(),
            title: rawCtm.title.trim(),
            kind: rawCtm.kind,
            testDate: rawCtm.testDate,
            startedAtDate: rawCtm.startedAtDate,
            pausedFromDayIndex: rawCtm.pausedFromDayIndex,
            topicIds: rawCtm.topicIds.filter(
              (id): id is string => typeof id === 'string' && id.trim().length > 0,
            ),
            ...(rawCtm.mainPlanBehavior === 'HALF' || rawCtm.mainPlanBehavior === 'PAUSE'
              ? { mainPlanBehavior: rawCtm.mainPlanBehavior }
              : {}),
          }
        : null;

    const validExamId = (v: unknown): v is TriExamId =>
      v === 'jkbank_ba' || v === 'jkssb_ja' || v === 'jkpsi' || v === 'jkp_constable';
    const lockedExamIds = Array.isArray(parsed.lockedExamIds)
      ? parsed.lockedExamIds.filter(validExamId)
      : undefined;
    const manualExamOrder = Array.isArray(parsed.manualExamOrder)
      ? parsed.manualExamOrder.filter(validExamId)
      : undefined;
    const examDates =
      parsed.examDates && typeof parsed.examDates === 'object'
        ? Object.fromEntries(
            Object.entries(parsed.examDates).filter(
              ([k, v]) =>
                validExamId(k) &&
                (v === null || (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v))),
            ),
          )
        : undefined;
    const mathsHeroWeekdays = Array.isArray(parsed.mathsHeroWeekdays)
      ? parsed.mathsHeroWeekdays.filter(
          (d): d is number => typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6,
        )
      : undefined;
    const enabledModules =
      parsed.enabledModules && typeof parsed.enabledModules === 'object'
        ? {
            typingLab: Boolean(parsed.enabledModules.typingLab),
            petPstChecklist: Boolean(parsed.enabledModules.petPstChecklist),
            pyqMocks: Boolean(parsed.enabledModules.pyqMocks),
            speedDrills: Boolean(parsed.enabledModules.speedDrills),
          }
        : undefined;
    const weeklyStudyMode: WeeklyStudyMode | undefined =
      parsed.weeklyStudyMode === 'WEEKLY_TIMETABLE' ||
      parsed.weeklyStudyMode === 'SEQUENTIAL_SUBJECT' ||
      parsed.weeklyStudyMode === 'ALL_DAILY'
        ? parsed.weeklyStudyMode
        : undefined;
    const subjectWeekdays =
      parsed.subjectWeekdays && typeof parsed.subjectWeekdays === 'object'
        ? Object.fromEntries(
            Object.entries(parsed.subjectWeekdays)
              .filter(([, v]) => Array.isArray(v))
              .map(([k, v]) => [
                k,
                Array.from(
                  new Set(
                    (v as unknown[]).filter(
                      (d): d is number =>
                        typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6,
                    ),
                  ),
                ).sort((a, b) => a - b),
              ]),
          )
        : undefined;
    const sequentialSubjectOrder = Array.isArray(parsed.sequentialSubjectOrder)
      ? parsed.sequentialSubjectOrder.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
      : undefined;
    const revisionWeekday =
      typeof parsed.revisionWeekday === 'number' &&
      Number.isInteger(parsed.revisionWeekday) &&
      parsed.revisionWeekday >= 0 &&
      parsed.revisionWeekday <= 6
        ? parsed.revisionWeekday
        : undefined;
    const enableDailyRecap =
      typeof parsed.enableDailyRecap === 'boolean' ? parsed.enableDailyRecap : undefined;
    const personalRole: PersonalRole | undefined =
      parsed.personalRole === 'his_competitive' || parsed.personalRole === 'her_nursing'
        ? parsed.personalRole
        : undefined;
    const displayName =
      typeof parsed.displayName === 'string' && parsed.displayName.trim().length > 0
        ? parsed.displayName.trim()
        : undefined;
    const lectureSubjects = Array.isArray(parsed.lectureSubjects)
      ? parsed.lectureSubjects.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
      : undefined;
    const mathsHeroLabel =
      typeof parsed.mathsHeroLabel === 'string' && parsed.mathsHeroLabel.trim().length > 0
        ? parsed.mathsHeroLabel.trim()
        : undefined;
    const reasoningCourseLabel =
      typeof parsed.reasoningCourseLabel === 'string' && parsed.reasoningCourseLabel.trim().length > 0
        ? parsed.reasoningCourseLabel.trim()
        : undefined;
    const activeBatchTopicIds =
      parsed.activeBatchTopicIds === null
        ? null
        : Array.isArray(parsed.activeBatchTopicIds)
          ? parsed.activeBatchTopicIds.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
          : undefined;
    const activeBatchTargetDays =
      parsed.activeBatchTargetDays === null
        ? null
        : typeof parsed.activeBatchTargetDays === 'number' &&
            Number.isFinite(parsed.activeBatchTargetDays)
          ? Math.max(1, Math.min(365, Math.round(parsed.activeBatchTargetDays)))
          : undefined;
    const activeBatchStartedAt =
      parsed.activeBatchStartedAt === null
        ? null
        : typeof parsed.activeBatchStartedAt === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(parsed.activeBatchStartedAt)
          ? parsed.activeBatchStartedAt
          : undefined;
    const vacationPaused =
      typeof parsed.vacationPaused === 'boolean' ? parsed.vacationPaused : undefined;
    const classesOnlyToday =
      typeof parsed.classesOnlyToday === 'boolean' ? parsed.classesOnlyToday : undefined;
    const vacationPausedAt =
      parsed.vacationPausedAt === null
        ? null
        : typeof parsed.vacationPausedAt === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(parsed.vacationPausedAt)
          ? parsed.vacationPausedAt
          : undefined;
    const semesterExamDate =
      parsed.semesterExamDate === null
        ? null
        : typeof parsed.semesterExamDate === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(parsed.semesterExamDate)
          ? parsed.semesterExamDate
          : undefined;
    const isIso = (v: unknown): v is string =>
      typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
    const validSizeTier = (v: unknown): v is TopicSizeTier =>
      v === 'S' || v === 'M' || v === 'L' || v === 'HABIT';
    const validStage = (v: unknown): v is TopicStudyStage =>
      v === 'UNTOUCHED' || v === 'IN_PROGRESS' || v === 'LEARNED' || v === 'HABIT_ACTIVE';
    const topicStates =
      parsed.topicStates && typeof parsed.topicStates === 'object'
        ? Object.fromEntries(
            Object.entries(parsed.topicStates)
              .filter(([, st]) => st && typeof st === 'object' && validSizeTier((st as TopicLivingState).sizeTier))
              .map(([k, stRaw]) => {
                const st = stRaw as Partial<TopicLivingState>;
                const clean: TopicLivingState = {
                  sizeTier: validSizeTier(st.sizeTier) ? st.sizeTier : 'S',
                  stage: validStage(st.stage) ? st.stage : 'UNTOUCHED',
                  sessionsLogged:
                    typeof st.sessionsLogged === 'number' && Number.isFinite(st.sessionsLogged)
                      ? Math.max(0, Math.round(st.sessionsLogged))
                      : 0,
                  minutesLogged:
                    typeof st.minutesLogged === 'number' && Number.isFinite(st.minutesLogged)
                      ? Math.max(0, Math.round(st.minutesLogged))
                      : 0,
                  practiceSetsDone:
                    typeof st.practiceSetsDone === 'number' && Number.isFinite(st.practiceSetsDone)
                      ? Math.max(0, Math.round(st.practiceSetsDone))
                      : 0,
                  lastStudiedDate: isIso(st.lastStudiedDate) ? st.lastStudiedDate : null,
                  learnedDate: isIso(st.learnedDate) ? st.learnedDate : null,
                  revisionCount:
                    typeof st.revisionCount === 'number' && Number.isFinite(st.revisionCount)
                      ? Math.max(0, Math.round(st.revisionCount))
                      : 0,
                  nextRevisionDate: isIso(st.nextRevisionDate) ? st.nextRevisionDate : null,
                  ...(typeof st.isWeak === 'boolean' ? { isWeak: st.isWeak } : {}),
                  ...(typeof st.pinnedUpNext === 'boolean' ? { pinnedUpNext: st.pinnedUpNext } : {}),
                };
                return [k, clean];
              }),
          )
        : undefined;
    const manualDayOverrides =
      parsed.manualDayOverrides && typeof parsed.manualDayOverrides === 'object'
        ? Object.fromEntries(
            Object.entries(parsed.manualDayOverrides)
              .filter(([d, items]) => isIso(d) && Array.isArray(items))
              .map(([d, items]) => [
                d,
                (items as unknown[])
                  .filter(
                    (it): it is ManualDayItem =>
                      Boolean(it) &&
                      typeof it === 'object' &&
                      typeof (it as ManualDayItem).id === 'string' &&
                      typeof (it as ManualDayItem).title === 'string' &&
                      (it as ManualDayItem).title.trim().length > 0,
                  )
                  .map((it) => ({
                    id: it.id,
                    ...(typeof it.topicId === 'string' && it.topicId.trim().length > 0
                      ? { topicId: it.topicId.trim() }
                      : {}),
                    title: it.title.trim(),
                    subject: typeof it.subject === 'string' && it.subject.trim().length > 0 ? it.subject.trim() : 'General',
                    plannedMins:
                      typeof it.plannedMins === 'number' && Number.isFinite(it.plannedMins)
                        ? Math.max(5, Math.min(300, Math.round(it.plannedMins)))
                        : 45,
                    ...(typeof it.done === 'boolean' ? { done: it.done } : {}),
                  })),
              ]),
          )
        : undefined;
    const nursingSubjectExamDates =
      parsed.nursingSubjectExamDates && typeof parsed.nursingSubjectExamDates === 'object'
        ? Object.fromEntries(
            Object.entries(parsed.nursingSubjectExamDates).filter(
              ([k, v]) => k.trim().length > 0 && (v === null || isIso(v)),
            ),
          )
        : undefined;
    const lightDayDate =
      parsed.lightDayDate === null
        ? null
        : isIso(parsed.lightDayDate)
          ? parsed.lightDayDate
          : undefined;
    const rawSwap = parsed.todaySwappedOut;
    const todaySwappedOut =
      rawSwap === null
        ? null
        : rawSwap &&
            typeof rawSwap === 'object' &&
            isIso(rawSwap.dateIso) &&
            Array.isArray(rawSwap.topicIds)
          ? {
              dateIso: rawSwap.dateIso,
              topicIds: rawSwap.topicIds.filter(
                (id): id is string => typeof id === 'string' && id.trim().length > 0,
              ),
            }
          : undefined;

    return {
      goalCategory,
      enableMocks: typeof parsed.enableMocks === 'boolean' ? parsed.enableMocks : base.enableMocks,
      enableSpeedDrills:
        typeof parsed.enableSpeedDrills === 'boolean'
          ? parsed.enableSpeedDrills
          : base.enableSpeedDrills,
      enableTyping:
        typeof parsed.enableTyping === 'boolean' ? parsed.enableTyping : base.enableTyping,
      dailyMinutes:
        typeof parsed.dailyMinutes === 'number' && Number.isFinite(parsed.dailyMinutes)
          ? Math.max(60, Math.min(720, Math.round(parsed.dailyMinutes)))
          : base.dailyMinutes,
      sideTrackDailyMinutes:
        typeof parsed.sideTrackDailyMinutes === 'number' &&
        Number.isFinite(parsed.sideTrackDailyMinutes)
          ? Math.max(0, Math.min(240, Math.round(parsed.sideTrackDailyMinutes)))
          : base.sideTrackDailyMinutes,
      studyDaysPerWeek,
      sideTrackSubjects: Array.isArray(parsed.sideTrackSubjects)
        ? parsed.sideTrackSubjects.filter((s): s is string => typeof s === 'string')
        : [],
      totalPlannedDays:
        typeof parsed.totalPlannedDays === 'number' && Number.isFinite(parsed.totalPlannedDays)
          ? Math.max(1, Math.min(365, Math.round(parsed.totalPlannedDays)))
          : base.totalPlannedDays,
      depth,
      phases: parsed.phases,
      ...(typeof parsed.profileLocked === 'boolean'
        ? { profileLocked: parsed.profileLocked }
        : {}),
      ...(lockedExamIds && lockedExamIds.length > 0 ? { lockedExamIds } : {}),
      ...(examDates ? { examDates } : {}),
      ...(manualExamOrder && manualExamOrder.length > 0 ? { manualExamOrder } : {}),
      ...(typeof parsed.mathsHeroEnabled === 'boolean'
        ? { mathsHeroEnabled: parsed.mathsHeroEnabled }
        : {}),
      ...(mathsHeroWeekdays && mathsHeroWeekdays.length > 0 ? { mathsHeroWeekdays } : {}),
      ...(typeof parsed.mathsHeroStartClass === 'number' &&
      Number.isInteger(parsed.mathsHeroStartClass) &&
      parsed.mathsHeroStartClass >= 1 &&
      parsed.mathsHeroStartClass <= 83
        ? { mathsHeroStartClass: parsed.mathsHeroStartClass }
        : {}),
      ...(enabledModules ? { enabledModules } : {}),
      ...(weeklyStudyMode ? { weeklyStudyMode } : {}),
      ...(subjectWeekdays ? { subjectWeekdays } : {}),
      ...(sequentialSubjectOrder && sequentialSubjectOrder.length > 0
        ? { sequentialSubjectOrder }
        : {}),
      ...(revisionWeekday !== undefined ? { revisionWeekday } : {}),
      ...(enableDailyRecap !== undefined ? { enableDailyRecap } : {}),
      ...(personalRole ? { personalRole } : {}),
      ...(displayName ? { displayName } : {}),
      ...(lectureSubjects && lectureSubjects.length > 0 ? { lectureSubjects } : {}),
      ...(mathsHeroLabel ? { mathsHeroLabel } : {}),
      ...(reasoningCourseLabel ? { reasoningCourseLabel } : {}),
      ...(activeBatchTopicIds !== undefined ? { activeBatchTopicIds } : {}),
      ...(activeBatchTargetDays !== undefined ? { activeBatchTargetDays } : {}),
      ...(activeBatchStartedAt !== undefined ? { activeBatchStartedAt } : {}),
      ...(vacationPaused !== undefined ? { vacationPaused } : {}),
      ...(classesOnlyToday !== undefined ? { classesOnlyToday } : {}),
      ...(vacationPausedAt !== undefined ? { vacationPausedAt } : {}),
      ...(semesterExamDate !== undefined ? { semesterExamDate } : {}),
      ...(topicStates ? { topicStates } : {}),
      ...(manualDayOverrides ? { manualDayOverrides } : {}),
      ...(nursingSubjectExamDates ? { nursingSubjectExamDates } : {}),
      ...(lightDayDate !== undefined ? { lightDayDate } : {}),
      ...(todaySwappedOut !== undefined ? { todaySwappedOut } : {}),
      ...(isNursing
        ? {
            nursingSemester,
            enableNursingTestSlicer:
              typeof parsed.enableNursingTestSlicer === 'boolean'
                ? parsed.enableNursingTestSlicer
                : true,
            enableNursingPyqVault:
              typeof parsed.enableNursingPyqVault === 'boolean'
                ? parsed.enableNursingPyqVault
                : true,
            enableNursingInternals:
              typeof parsed.enableNursingInternals === 'boolean'
                ? parsed.enableNursingInternals
                : true,
            enableNursingClinicalLogbook:
              typeof parsed.enableNursingClinicalLogbook === 'boolean'
                ? parsed.enableNursingClinicalLogbook
                : true,
            ...(activeClassTestMode ? { activeClassTestMode } : {}),
          }
        : {}),
    };
  } catch {
    return base;
  }
}

export interface OnboardingStartupCheckInput {
  onboardingCompletedPref: string;
  studyBlocks: ReadonlyArray<{ status: string }>;
  telemetrySessions: readonly unknown[];
  drillSessions: readonly unknown[];
  typingSessions: readonly unknown[];
  mockAttempts: readonly unknown[];
  workspaces: ReadonlyArray<{ is_custom?: number }>;
}

/**
 * Returns true ONLY on a genuinely fresh install with zero existing user progress.
 * Existing users are NEVER interrupted by onboarding on app update.
 */
export function shouldLaunchOnboardingOnStartup(input: OnboardingStartupCheckInput): boolean {
  if (input.onboardingCompletedPref === '1') return false;
  if (input.studyBlocks.some((b) => b.status === 'DONE')) return false;
  if (input.telemetrySessions.length > 0) return false;
  if (input.drillSessions.length > 0) return false;
  if (input.typingSessions.length > 0) return false;
  if (input.mockAttempts.length > 0) return false;
  if (input.workspaces.some((w) => (w.is_custom ?? 0) === 1)) return false;
  return true;
}
