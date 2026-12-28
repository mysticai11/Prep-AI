// Pure TypeScript single deterministic Living Personal Planner (zero RN / Expo / SQLite imports).
import { addDays, diffDays } from '../time/studyDate';
import type { StudyDate } from '../../types/schema';
import type {
  ActiveClassTestMode,
  ManualDayItem,
  PersonalRole,
  QuadExamId,
  TopicLivingState,
  TopicSizeTier,
} from '../onboarding/onboardingGuard';
import { inferDefaultTopicSizeTier } from '../../seeds/triExam/triExamSeed';

export type PaceStatus = 'BALANCED' | 'UNDERLOADED' | 'OVERLOADED';

export interface PlanPaceEvaluation {
  status: PaceStatus;
  topicCount: number;
  targetDays: number;
  availableStudyDays: number;
  totalRecommendedMins: number;
  dailySelfStudyMins: number;
  topicsPerStudyDay: number;
  recommendedDays: number;
  recommendedTopicCount: number;
  headline: string;
  suggestion: string;
}

export type PersonalCardKind =
  | 'LECTURE'
  | 'SELF_STUDY'
  | 'SEMESTER_TOPIC'
  | 'CLASS_TEST_TOPIC'
  | 'REVISION_MOCK'
  | 'HABIT'
  | 'SPACED_REVISION'
  | 'TYPING'
  | 'TIMED_MOCK';

export interface PersonalPlanCard {
  id: string;
  kind: PersonalCardKind;
  dateIso: string;
  subject: string;
  title: string;
  mins: number;
  topicId: string | null;
  isDone: boolean;
  note?: string;
  // Living planner metadata
  sizeTier?: TopicSizeTier;
  stage?: TopicLivingState['stage'];
  sessionsLogged?: number;
  minutesLogged?: number;
  practiceSetsDone?: number;
  isWeak?: boolean;
  isManualOverride?: boolean;
  manualItemId?: string;
  revisionFocus?: string;
}

export interface PersonalDayPlan {
  dateIso: string;
  weekday: number;
  label: string;
  isToday: boolean;
  isRevisionDay: boolean;
  isManualOverride?: boolean;
  cards: PersonalPlanCard[];
}

export interface ExamRoadmapPhase {
  id: 'CORE' | 'PYQ_WEAK' | 'FINAL_MOCK';
  label: string;
  startIso: string;
  endIso: string;
  isActive: boolean;
}

export interface ExamRoadmap {
  nearestExamDate: string | null;
  daysUntilExam: number | null;
  activePhaseIndex: 0 | 1 | 2;
  phases: [ExamRoadmapPhase, ExamRoadmapPhase, ExamRoadmapPhase];
}

export interface LivingPlannerStats {
  minutesLoggedToday: number;
  plannedMinutesToday: number;
  totalMinutesLogged: number;
  estimatedMinutesRemaining: number;
  learnedCount: number;
  totalChapters: number;
  learnedPercent: number;
  revisedCount: number;
  revisedPercent: number;
  weakCount: number;
  projectedFinishDate: string | null;
  behindExamDate: boolean;
}

export interface PersonalTopicInput {
  id: string;
  title: string;
  subject: string;
  recommendedMins?: number;
  exams?: readonly QuadExamId[];
  isDone: boolean;
  priorityOrder?: number;
}

export interface CompletedHistoryItem {
  id: string;
  dateIso: string;
  subject: string;
  title: string;
  topicId?: string | null;
  kind: PersonalCardKind;
  mins: number;
}

export interface PersonalScheduleInput {
  role: PersonalRole;
  todayIso: string;
  horizonDays?: number;
  // Shared schedule rules
  revisionWeekday?: number; // default 0 (Sunday)
  subjectWeekdays?: Record<string, number[]>;
  dailyMinutes?: number; // Her mode fixed daily slot budget (default 120m = 2-3 atomic topics/day)
  // Living planner state (all optional & additive for 2b923ad upgrade safety)
  topicStates?: Record<string, TopicLivingState>;
  manualDayOverrides?: Record<string, ManualDayItem[]>;
  lightDayDate?: string | null;
  todaySwappedOut?: { dateIso: string; topicIds: string[] } | null;
  // His mode
  lockedExamIds?: readonly QuadExamId[];
  examDates?: Record<string, string | null>;
  manualExamOrder?: readonly QuadExamId[];
  lectureSubjects?: readonly string[];
  mathsHeroLabel?: string;
  reasoningCourseLabel?: string;
  activeBatchTopicIds?: readonly string[] | null;
  activeBatchTargetDays?: number | null;
  // Her mode
  nursingSemester?: number;
  semesterExamDate?: string | null;
  nursingSubjectExamDates?: Record<string, string | null>;
  vacationPaused?: boolean;
  activeClassTestMode?: ActiveClassTestMode | null;
  // Data
  topics: readonly PersonalTopicInput[];
  completedHistory?: readonly CompletedHistoryItem[];
}

export interface PersonalScheduleResult {
  role: PersonalRole;
  todayIso: string;
  todayCards: PersonalPlanCard[];
  days: PersonalDayPlan[];
  batchComplete: boolean;
  pausedForTravel: boolean;
  mainPlanOnHold: boolean;
  classTestEndedPrompt: boolean;
  lightDayActive: boolean;
  summaryLine: string;
  pace: PlanPaceEvaluation;
  roadmap: ExamRoadmap;
  stats: LivingPlannerStats;
}

const DEFAULT_HIS_WEEKDAYS: Record<string, number[]> = {
  Maths: [1, 2, 4, 5],
  Reasoning: [1, 2, 4, 5],
  English: [1, 3, 5],
  'GA & J&K UT': [2, 4, 6],
  Computers: [3, 6],
};

const SELF_STUDY_SUBJECTS = ['English', 'GA & J&K UT', 'Computers'] as const;
const DEFAULT_EXAM_ORDER: readonly QuadExamId[] = [
  'jkbank_ba',
  'jkssb_ja',
  'jkpsi',
  'jkp_constable',
];

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

const NORMAL_REVISION_GAPS = [3, 7, 14, 30] as const;
const WEAK_REVISION_GAPS = [1, 3, 7, 14] as const;

const SIZE_TIER_EST_MINS: Record<Exclude<TopicSizeTier, 'HABIT'>, number> = {
  S: 45,
  M: 120,
  L: 240,
};

export function getWeekdayForIso(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0).getDay();
}

export function formatCalendarDayLabel(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  return `${WEEKDAY_SHORT[dt.getDay()]} ${d} ${MONTH_SHORT[m - 1]}`;
}

export function normalizeClassTestTitle(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'Class Test';
  const stripped = trimmed.replace(/^(class\s*test\s*[:\-]?\s*)+/i, '').trim();
  return stripped || 'Class Test';
}

export function isHisLectureSubject(
  subject: string,
  lectureSubjects: readonly string[] = ['Maths', 'Reasoning'],
): boolean {
  const norm = subject.trim().toLowerCase();
  if (norm === 'maths' || norm === 'quant & maths' || norm === 'quant' || norm === 'maths hero') {
    return lectureSubjects.some((s) => s.toLowerCase().includes('math') || s.toLowerCase().includes('quant'));
  }
  if (norm === 'reasoning') {
    return lectureSubjects.some((s) => s.toLowerCase().includes('reas'));
  }
  return lectureSubjects.some((s) => s.toLowerCase() === norm);
}

/**
 * Computes the next spaced revision date after completing a chapter or revision.
 * Normal: D+3 -> D+7 -> D+14 -> D+30
 * Weak:   D+1 -> D+3 -> D+7  -> D+14
 */
export function computeNextRevisionDate(
  todayIso: string,
  revisionCount: number,
  isWeak = false,
): string {
  const gaps = isWeak ? WEAK_REVISION_GAPS : NORMAL_REVISION_GAPS;
  const idx = Math.max(0, Math.min(gaps.length - 1, revisionCount));
  return addDays(todayIso as StudyDate, gaps[idx]);
}

/**
 * Safely resolves a topic's living state with smart defaults when upgrading from 2b923ad.
 */
export function resolveTopicLivingState(
  topic: PersonalTopicInput,
  saved: TopicLivingState | undefined,
  isNursing: boolean,
): TopicLivingState {
  if (saved) {
    // Keep legacy isDone synced if topic was marked done before living states existed
    if (topic.isDone && saved.sizeTier !== 'HABIT' && saved.stage !== 'LEARNED') {
      return { ...saved, stage: 'LEARNED' };
    }
    return saved;
  }
  const sizeTier = inferDefaultTopicSizeTier(
    topic.title,
    topic.recommendedMins ?? 45,
    isNursing,
  );
  if (sizeTier === 'HABIT') {
    return {
      sizeTier: 'HABIT',
      stage: 'HABIT_ACTIVE',
      sessionsLogged: 0,
      minutesLogged: 0,
      practiceSetsDone: 0,
      lastStudiedDate: null,
      learnedDate: null,
      revisionCount: 0,
      nextRevisionDate: null,
      isWeak: false,
      pinnedUpNext: false,
    };
  }
  return {
    sizeTier,
    stage: topic.isDone ? 'LEARNED' : 'UNTOUCHED',
    sessionsLogged: topic.isDone ? 1 : 0,
    minutesLogged: topic.isDone ? topic.recommendedMins ?? 45 : 0,
    practiceSetsDone: 0,
    lastStudiedDate: null,
    learnedDate: null,
    revisionCount: 0,
    nextRevisionDate: null,
    isWeak: false,
    pinnedUpNext: false,
  };
}

export function getEstimatedRemainingMinsForTopic(
  topic: PersonalTopicInput,
  state: TopicLivingState,
): number {
  if (state.sizeTier === 'HABIT' || state.stage === 'LEARNED') return 0;
  const target = Math.max(
    topic.recommendedMins ?? 40,
    SIZE_TIER_EST_MINS[state.sizeTier],
  );
  return Math.max(20, target - state.minutesLogged);
}

/**
 * Calm pace & feasibility evaluator used across BatchPlannerSheet,
 * ClassTest screen, and EditScheduleSheet.
 */
export function evaluatePlanPace(params: {
  role: PersonalRole;
  topicCount: number;
  totalRecommendedMins: number;
  targetDays: number;
  studyDaysPerWeek?: number;
}): PlanPaceEvaluation {
  const role = params.role;
  const topicCount = Math.max(0, Math.floor(params.topicCount));
  const targetDays = Math.max(1, Math.floor(params.targetDays));
  const studyDaysPerWeek = Math.max(1, Math.min(7, params.studyDaysPerWeek ?? 6));
  const totalRecommendedMins = Math.max(0, Math.round(params.totalRecommendedMins));

  const availableStudyDays = Math.max(1, Math.round(targetDays * (studyDaysPerWeek / 7)));
  const idealDailyMins = role === 'his_competitive' ? 75 : 120;
  const dailySelfStudyMins = totalRecommendedMins / availableStudyDays;
  const topicsPerStudyDay = topicCount / availableStudyDays;
  const recommendedDays =
    topicCount === 0
      ? 1
      : Math.max(2, Math.ceil(totalRecommendedMins / idealDailyMins) + Math.floor(topicCount / 6));
  const recommendedTopicCount = Math.max(1, Math.round(availableStudyDays * 1.25));

  if (topicCount > 0 && (topicsPerStudyDay < 0.45 || availableStudyDays > Math.ceil(topicCount * 2.2))) {
    const deltaTopics = Math.max(1, recommendedTopicCount - topicCount);
    return {
      status: 'UNDERLOADED',
      topicCount,
      targetDays,
      availableStudyDays,
      totalRecommendedMins,
      dailySelfStudyMins,
      topicsPerStudyDay,
      recommendedDays,
      recommendedTopicCount,
      headline: 'Plenty of spare days',
      suggestion: `You have room to add ${deltaTopics} more topics, or tighten this batch to ${recommendedDays} days.`,
    };
  }

  const maxDailyMins = role === 'his_competitive' ? 160 : 220;
  if (topicCount > 0 && (topicsPerStudyDay > 2.2 || dailySelfStudyMins > maxDailyMins)) {
    return {
      status: 'OVERLOADED',
      topicCount,
      targetDays,
      availableStudyDays,
      totalRecommendedMins,
      dailySelfStudyMins,
      topicsPerStudyDay,
      recommendedDays,
      recommendedTopicCount,
      headline: 'Tight pace — might feel heavy',
      suggestion: `That's ${topicsPerStudyDay.toFixed(1)} topics/day (~${Math.round(dailySelfStudyMins)}m/day). Trim to ${recommendedTopicCount} topics or extend to ${recommendedDays} days.`,
    };
  }

  return {
    status: 'BALANCED',
    topicCount,
    targetDays,
    availableStudyDays,
    totalRecommendedMins,
    dailySelfStudyMins,
    topicsPerStudyDay,
    recommendedDays,
    recommendedTopicCount,
    headline: 'Comfortable, steady pace',
    suggestion: `~${Math.round(dailySelfStudyMins)}m/day with spaced revision built in.`,
  };
}

function getRecentCompletedTitles(
  history: readonly CompletedHistoryItem[],
  todayIso: string,
  daysBack = 7,
): string[] {
  const cutoffIso = addDays(todayIso as StudyDate, -daysBack);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const h of history) {
    if (h.kind === 'REVISION_MOCK' || h.kind === 'SPACED_REVISION') continue;
    if (h.dateIso < cutoffIso || h.dateIso > todayIso) continue;
    const clean = h.title.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= 3) break;
  }
  return out;
}

function findNearestUpcomingDate(
  dates: readonly (string | null | undefined)[],
  todayIso: string,
): { dateIso: string | null; daysUntil: number | null } {
  let bestIso: string | null = null;
  let bestDays = Number.MAX_SAFE_INTEGER;
  for (const d of dates) {
    if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
    const diff = diffDays(todayIso as StudyDate, d as StudyDate);
    if (diff >= 0 && diff < bestDays) {
      bestDays = diff;
      bestIso = d;
    }
  }
  return {
    dateIso: bestIso,
    daysUntil: bestIso ? bestDays : null,
  };
}

export function buildExamRoadmap(
  todayIso: string,
  nearestExamDate: string | null,
): ExamRoadmap {
  const spanDays =
    nearestExamDate && /^\d{4}-\d{2}-\d{2}$/.test(nearestExamDate)
      ? Math.max(1, diffDays(todayIso as StudyDate, nearestExamDate as StudyDate))
      : 90;
  const isLong = spanDays >= 35;
  const phase3Days = isLong ? 10 : Math.max(1, Math.round(spanDays * 0.15));
  const phase2Days = isLong ? 14 : Math.max(1, Math.round(spanDays * 0.25));
  const phase1Days = Math.max(1, spanDays - phase2Days - phase3Days);

  const end1 = addDays(todayIso as StudyDate, phase1Days - 1);
  const start2 = addDays(todayIso as StudyDate, phase1Days);
  const end2 = addDays(todayIso as StudyDate, phase1Days + phase2Days - 1);
  const start3 = addDays(todayIso as StudyDate, phase1Days + phase2Days);
  const end3 =
    nearestExamDate && nearestExamDate >= start3
      ? nearestExamDate
      : addDays(todayIso as StudyDate, spanDays - 1);

  const activePhaseIndex: 0 | 1 | 2 =
    spanDays <= 7 ? 2 : spanDays <= 21 ? 1 : 0;

  return {
    nearestExamDate: nearestExamDate && /^\d{4}-\d{2}-\d{2}$/.test(nearestExamDate) ? nearestExamDate : null,
    daysUntilExam:
      nearestExamDate && /^\d{4}-\d{2}-\d{2}$/.test(nearestExamDate)
        ? Math.max(0, diffDays(todayIso as StudyDate, nearestExamDate as StudyDate))
        : null,
    activePhaseIndex,
    phases: [
      {
        id: 'CORE',
        label: 'Core Syllabus',
        startIso: todayIso,
        endIso: end1,
        isActive: activePhaseIndex === 0,
      },
      {
        id: 'PYQ_WEAK',
        label: 'PYQs & Weak Areas',
        startIso: start2,
        endIso: end2,
        isActive: activePhaseIndex === 1,
      },
      {
        id: 'FINAL_MOCK',
        label: 'Final Mocks & Revision',
        startIso: start3,
        endIso: end3,
        isActive: activePhaseIndex === 2,
      },
    ],
  };
}

function getNearestExamRank(
  exams: readonly QuadExamId[] | undefined,
  lockedExamIds: readonly QuadExamId[],
  examDates: Record<string, string | null> | undefined,
  manualExamOrder: readonly QuadExamId[],
  todayIso: string,
): { daysLeft: number; orderIdx: number; overlapCount: number } {
  const lockedSet = new Set(lockedExamIds);
  const matching = (exams ?? []).filter((e) => lockedSet.has(e));
  if (matching.length === 0) {
    return { daysLeft: Number.MAX_SAFE_INTEGER, orderIdx: 99, overlapCount: 0 };
  }

  let bestDays = Number.MAX_SAFE_INTEGER;
  let bestOrder = 99;
  for (const e of matching) {
    const rawDate = examDates?.[e] ?? null;
    if (rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
      const d = diffDays(todayIso as StudyDate, rawDate as StudyDate);
      if (d >= 0 && d < bestDays) {
        bestDays = d;
      }
    }
    const oIdx = manualExamOrder.indexOf(e);
    if (oIdx !== -1 && oIdx < bestOrder) bestOrder = oIdx;
  }
  return {
    daysLeft: bestDays,
    orderIdx: bestOrder,
    overlapCount: matching.length,
  };
}

function computeStats(params: {
  todayIso: string;
  todayCards: readonly PersonalPlanCard[];
  topics: readonly PersonalTopicInput[];
  stateById: Map<string, TopicLivingState>;
  completedHistory: readonly CompletedHistoryItem[];
  nearestExamDate: string | null;
  fallbackDailyMins: number;
}): LivingPlannerStats {
  const { todayIso, todayCards, topics, stateById, completedHistory, nearestExamDate, fallbackDailyMins } = params;
  const minutesLoggedToday = completedHistory
    .filter((h) => h.dateIso === todayIso)
    .reduce((sum, h) => sum + h.mins, 0);
  const plannedMinutesToday = todayCards.reduce((sum, c) => sum + c.mins, 0);

  let totalMinutesLogged = 0;
  let estimatedMinutesRemaining = 0;
  let totalChapters = 0;
  let learnedCount = 0;
  let revisedCount = 0;
  let weakCount = 0;

  for (const tp of topics) {
    const st = stateById.get(tp.id);
    if (!st) continue;
    totalMinutesLogged += st.minutesLogged;
    if (st.isWeak) weakCount += 1;
    if (st.sizeTier === 'HABIT') continue;
    totalChapters += 1;
    if (st.stage === 'LEARNED') {
      learnedCount += 1;
      if (st.revisionCount >= 1) revisedCount += 1;
    } else {
      estimatedMinutesRemaining += getEstimatedRemainingMinsForTopic(tp, st);
    }
  }

  // Rolling 7-day median when >= 3 distinct logged days exist; else weekly planned slot capacity
  const cutoffIso = addDays(todayIso as StudyDate, -6);
  const byDayMins = new Map<string, number>();
  for (const h of completedHistory) {
    if (h.dateIso >= cutoffIso && h.dateIso <= todayIso) {
      byDayMins.set(h.dateIso, (byDayMins.get(h.dateIso) ?? 0) + h.mins);
    }
  }
  const activeLoggedDays = byDayMins.size;
  let effectiveDailyMins = Math.min(180, Math.max(45, fallbackDailyMins));
  if (activeLoggedDays >= 3) {
    const sorted = Array.from(byDayMins.values()).sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    const median =
      sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
    effectiveDailyMins = Math.min(240, Math.max(30, median));
  }

  const projectedDays =
    estimatedMinutesRemaining === 0
      ? 0
      : Math.ceil(estimatedMinutesRemaining / effectiveDailyMins);
  const projectedFinishDate =
    estimatedMinutesRemaining === 0
      ? todayIso
      : addDays(todayIso as StudyDate, projectedDays);
  const behindExamDate = Boolean(
    nearestExamDate &&
      /^\d{4}-\d{2}-\d{2}$/.test(nearestExamDate) &&
      projectedFinishDate > nearestExamDate,
  );

  return {
    minutesLoggedToday,
    plannedMinutesToday,
    totalMinutesLogged,
    estimatedMinutesRemaining,
    learnedCount,
    totalChapters,
    learnedPercent: totalChapters > 0 ? Math.round((learnedCount / totalChapters) * 100) : 0,
    revisedCount,
    revisedPercent: totalChapters > 0 ? Math.round((revisedCount / totalChapters) * 100) : 0,
    weakCount,
    projectedFinishDate,
    behindExamDate,
  };
}

function mapManualOverrideCards(
  dateIso: string,
  items: readonly ManualDayItem[],
  stateById: Map<string, TopicLivingState>,
): PersonalPlanCard[] {
  return items.map((it) => {
    const st = it.topicId ? stateById.get(it.topicId) : undefined;
    return {
      id: `manual_${it.id}`,
      manualItemId: it.id,
      kind: st?.sizeTier === 'HABIT' ? 'HABIT' : 'SELF_STUDY',
      dateIso,
      subject: it.subject,
      title: it.title,
      mins: it.plannedMins,
      topicId: it.topicId ?? null,
      isDone: Boolean(it.done),
      isManualOverride: true,
      ...(st
        ? {
            sizeTier: st.sizeTier,
            stage: st.stage,
            sessionsLogged: st.sessionsLogged,
            minutesLogged: st.minutesLogged,
            practiceSetsDone: st.practiceSetsDone,
            isWeak: st.isWeak,
          }
        : {}),
    };
  });
}

function applyLightDayCap(cards: PersonalPlanCard[]): PersonalPlanCard[] {
  const done = cards.filter((c) => c.isDone);
  const pending = cards.filter((c) => !c.isDone);
  return [...done, ...pending.slice(0, 2)];
}

/**
 * Pure helper to expand Her Class Test units into realistic 60-75m sessions
 * and spread them evenly across every study day before testDate (zero Day-1 dumping).
 */
export function buildClassTestDaySessions(params: {
  milestoneId: string;
  testTitle: string;
  testDate: string;
  todayIso: string;
  topics: readonly PersonalTopicInput[];
  horizonDays: number;
  doneTodayByTopicId?: ReadonlySet<string>;
}): {
  sessionsByDay: Map<string, PersonalPlanCard[]>;
  totalSessions: number;
  totalDays: number;
  revDayIso: string | null;
  cleanTitle: string;
} {
  const cleanTitle = normalizeClassTestTitle(params.testTitle);
  const rawSpan = diffDays(params.todayIso as StudyDate, params.testDate as StudyDate);
  const totalDays = Math.max(1, rawSpan);
  const reserveRevDay = totalDays >= 3;
  const revDayIso = reserveRevDay
    ? addDays(params.testDate as StudyDate, -1)
    : totalDays === 2
      ? addDays(params.testDate as StudyDate, -1)
      : null;
  const studyDayCount = Math.max(1, reserveRevDay ? totalDays - 1 : totalDays);

  // Expand each unit into 60-75m sessions (capped at 4 sessions per unit)
  const expanded: Array<{ topic: PersonalTopicInput; sessionNum: number; sessionTotal: number; mins: number }> = [];
  for (const tp of params.topics) {
    if (tp.isDone) continue;
    if (params.doneTodayByTopicId?.has(tp.id)) continue;
    const estMins = Math.max(30, tp.recommendedMins ?? 60);
    const count = Math.min(4, Math.max(1, Math.round(estMins / 65)));
    const perSession = Math.max(30, Math.min(75, Math.round(estMins / count)));
    for (let s = 1; s <= count; s++) {
      expanded.push({ topic: tp, sessionNum: s, sessionTotal: count, mins: perSession });
    }
  }

  const sessionsByDay = new Map<string, PersonalPlanCard[]>();
  const totalSessions = expanded.length;

  if (totalSessions > 0) {
    if (totalSessions < studyDayCount) {
      // Spread sessions evenly across the full window (never dump all on Day 1!)
      expanded.forEach((item, idx) => {
        const dayOffset = Math.min(
          studyDayCount - 1,
          Math.floor((idx * studyDayCount) / totalSessions),
        );
        const dIso = addDays(params.todayIso as StudyDate, dayOffset);
        const suffix = item.sessionTotal > 1 ? ` (Part ${item.sessionNum}/${item.sessionTotal})` : '';
        const list = sessionsByDay.get(dIso) ?? [];
        list.push({
          id: `ctm_${params.milestoneId}_${item.topic.id}_s${item.sessionNum}`,
          kind: 'CLASS_TEST_TOPIC',
          dateIso: dIso,
          subject: item.topic.subject,
          title: `${item.topic.title}${suffix}`,
          mins: item.mins,
          topicId: item.topic.id,
          isDone: false,
          revisionFocus: 'PYQs · Diagrams · Short Notes',
        });
        sessionsByDay.set(dIso, list);
      });

      // Fill empty middle days with calm Quick Recap & PYQs instead of straight rest days
      const maxFill = Math.min(params.horizonDays, studyDayCount);
      for (let d = 0; d < maxFill; d++) {
        const dIso = addDays(params.todayIso as StudyDate, d);
        if (!sessionsByDay.has(dIso) || sessionsByDay.get(dIso)!.length === 0) {
          sessionsByDay.set(dIso, [
            {
              id: `ctm_recap_${params.milestoneId}_${dIso}`,
              kind: 'REVISION_MOCK',
              dateIso: dIso,
              subject: cleanTitle,
              title: 'Quick Recap & PYQs',
              mins: 40,
              topicId: null,
              isDone: false,
              revisionFocus: 'Recall diagrams & short notes',
            },
          ]);
        }
      }
    } else {
      // Balance K >= D sessions smoothly across all study days
      expanded.forEach((item, idx) => {
        const dayOffset = idx % studyDayCount;
        const dIso = addDays(params.todayIso as StudyDate, dayOffset);
        const suffix = item.sessionTotal > 1 ? ` (Part ${item.sessionNum}/${item.sessionTotal})` : '';
        const list = sessionsByDay.get(dIso) ?? [];
        list.push({
          id: `ctm_${params.milestoneId}_${item.topic.id}_s${item.sessionNum}`,
          kind: 'CLASS_TEST_TOPIC',
          dateIso: dIso,
          subject: item.topic.subject,
          title: `${item.topic.title}${suffix}`,
          mins: item.mins,
          topicId: item.topic.id,
          isDone: false,
          revisionFocus: 'PYQs · Diagrams · Short Notes',
        });
        sessionsByDay.set(dIso, list);
      });
    }
  }

  return { sessionsByDay, totalSessions, totalDays, revDayIso, cleanTitle };
}

function buildHisSchedule(input: PersonalScheduleInput): PersonalScheduleResult {
  const todayIso = input.todayIso;
  const horizonDays = Math.max(1, Math.min(30, input.horizonDays ?? 14));
  const revisionWeekday = input.revisionWeekday ?? 0;
  const lockedExamIds =
    input.lockedExamIds && input.lockedExamIds.length > 0
      ? input.lockedExamIds
      : DEFAULT_EXAM_ORDER;
  const manualExamOrder =
    input.manualExamOrder && input.manualExamOrder.length > 0
      ? input.manualExamOrder
      : DEFAULT_EXAM_ORDER;
  const lectureSubjects =
    input.lectureSubjects && input.lectureSubjects.length > 0
      ? input.lectureSubjects
      : ['Maths', 'Reasoning'];
  const mathsHeroLabel = input.mathsHeroLabel ?? 'Maths Hero';
  const reasoningCourseLabel = input.reasoningCourseLabel ?? 'Reasoning — Sachin Sir';
  const completedHistory = input.completedHistory ?? [];
  const lockedSet = new Set(lockedExamIds);
  const manualOverrides = input.manualDayOverrides ?? {};
  const hasJa = lockedSet.has('jkssb_ja');
  const lightDayActive = input.lightDayDate === todayIso;
  const swappedOutToday =
    input.todaySwappedOut && input.todaySwappedOut.dateIso === todayIso
      ? new Set(input.todaySwappedOut.topicIds)
      : new Set<string>();

  const effectiveWeekdays: Record<string, number[]> = {
    ...DEFAULT_HIS_WEEKDAYS,
    ...(input.subjectWeekdays ?? {}),
  };

  // Resolve living state for EVERY topic cleanly (zero data loss on upgrade)
  const stateById = new Map<string, TopicLivingState>();
  for (const tp of input.topics) {
    stateById.set(
      tp.id,
      resolveTopicLivingState(tp, input.topicStates?.[tp.id], false),
    );
  }

  const todayDone = completedHistory.filter((h) => h.dateIso === todayIso);
  const doneTodayByCardId = new Set(todayDone.map((h) => h.id));
  const doneTodayByTopicId = new Set(
    todayDone.map((h) => h.topicId).filter((id): id is string => Boolean(id)),
  );

  // Filter self-study topics ONLY (never Maths or Reasoning topics on Today/Plan!)
  const selfStudyAll = input.topics.filter((tp) => {
    if (isHisLectureSubject(tp.subject, lectureSubjects)) return false;
    if (tp.exams && tp.exams.length > 0 && !tp.exams.some((e) => lockedSet.has(e))) {
      return false;
    }
    return true;
  });

  const chaptersOnly = selfStudyAll.filter(
    (tp) => (stateById.get(tp.id)?.sizeTier ?? 'S') !== 'HABIT',
  );
  const habitsOnly = selfStudyAll.filter(
    (tp) => stateById.get(tp.id)?.sizeTier === 'HABIT',
  );

  const hasBatch = Boolean(input.activeBatchTopicIds && input.activeBatchTopicIds.length > 0);
  const batchSet = hasBatch ? new Set(input.activeBatchTopicIds!) : null;
  const batchPending = batchSet
    ? chaptersOnly.filter(
        (tp) => batchSet.has(tp.id) && stateById.get(tp.id)?.stage !== 'LEARNED',
      )
    : [];
  const batchComplete = Boolean(hasBatch && batchPending.length === 0);

  const chapterPool =
    batchSet && !batchComplete
      ? batchPending
      : chaptersOnly.filter((tp) => stateById.get(tp.id)?.stage !== 'LEARNED');

  // Sort each subject queue: pinnedUpNext -> IN_PROGRESS (sticky #1!) -> nearest exam -> manual order -> overlap
  const queuesBySubject = new Map<string, PersonalTopicInput[]>();
  for (const sub of SELF_STUDY_SUBJECTS) {
    const subTopics = chapterPool
      .filter((tp) => tp.subject === sub)
      .slice()
      .sort((a, b) => {
        const sa = stateById.get(a.id)!;
        const sb = stateById.get(b.id)!;
        if (Boolean(sa.pinnedUpNext) !== Boolean(sb.pinnedUpNext)) {
          return sa.pinnedUpNext ? -1 : 1;
        }
        const aInProg = sa.stage === 'IN_PROGRESS';
        const bInProg = sb.stage === 'IN_PROGRESS';
        if (aInProg !== bInProg) return aInProg ? -1 : 1;
        const ra = getNearestExamRank(a.exams, lockedExamIds, input.examDates, manualExamOrder, todayIso);
        const rb = getNearestExamRank(b.exams, lockedExamIds, input.examDates, manualExamOrder, todayIso);
        if (ra.daysLeft !== rb.daysLeft) return ra.daysLeft - rb.daysLeft;
        if (ra.orderIdx !== rb.orderIdx) return ra.orderIdx - rb.orderIdx;
        if (ra.overlapCount !== rb.overlapCount) return rb.overlapCount - ra.overlapCount;
        return (a.priorityOrder ?? 100) - (b.priorityOrder ?? 100);
      });
    queuesBySubject.set(sub, subTopics);
  }
  const cursors = new Map<string, number>();

  // Rotate HABIT topics smoothly (least recently practiced first; max 1/weekday!)
  const sortedHabits = habitsOnly.slice().sort((a, b) => {
    const sa = stateById.get(a.id)!;
    const sb = stateById.get(b.id)!;
    const da = sa.lastStudiedDate ?? '0000-00-00';
    const db = sb.lastStudiedDate ?? '0000-00-00';
    if (da !== db) return da.localeCompare(db);
    return sa.practiceSetsDone - sb.practiceSetsDone;
  });
  let habitCursor = 0;

  // Due spaced revisions (weak topics prioritized first!)
  const dueRevisions = chaptersOnly
    .filter((tp) => {
      const st = stateById.get(tp.id)!;
      return st.stage === 'LEARNED' && Boolean(st.nextRevisionDate && st.nextRevisionDate <= todayIso);
    })
    .sort((a, b) => {
      const sa = stateById.get(a.id)!;
      const sb = stateById.get(b.id)!;
      if (Boolean(sa.isWeak) !== Boolean(sb.isWeak)) return sa.isWeak ? -1 : 1;
      return (sa.nextRevisionDate ?? '').localeCompare(sb.nextRevisionDate ?? '');
    });

  const nearest = findNearestUpcomingDate(
    lockedExamIds.map((id) => input.examDates?.[id] ?? null),
    todayIso,
  );
  const roadmap = buildExamRoadmap(todayIso, nearest.dateIso);
  const isFinal21d = nearest.daysUntil !== null && nearest.daysUntil <= 21;
  const recentTitles = getRecentCompletedTitles(completedHistory, todayIso, 7);
  const days: PersonalDayPlan[] = [];

  for (let i = 0; i < horizonDays; i++) {
    const dateIso = addDays(todayIso as StudyDate, i);
    const weekday = getWeekdayForIso(dateIso);
    const isToday = i === 0;
    const isRevisionDay = weekday === revisionWeekday;
    const override = manualOverrides[dateIso];

    if (override) {
      const overrideCards = mapManualOverrideCards(dateIso, override, stateById);
      days.push({
        dateIso,
        weekday,
        label: formatCalendarDayLabel(dateIso),
        isToday,
        isRevisionDay,
        isManualOverride: true,
        cards: isToday && lightDayActive ? applyLightDayCap(overrideCards) : overrideCards,
      });
      continue;
    }

    const cards: PersonalPlanCard[] = [];

    if (isToday) {
      // Strict His lecture rule: NEVER render Maths/Reasoning syllabus topics on Today/Plan
      // Keep completed lectures, revisions, habits, typing, and self-study chapters.
      for (const h of todayDone) {
        if (
          isHisLectureSubject(h.subject, lectureSubjects) &&
          h.kind !== 'LECTURE'
        ) {
          continue;
        }
        const st = h.topicId ? stateById.get(h.topicId) : undefined;
        cards.push({
          id: h.id,
          kind: h.kind,
          dateIso,
          subject: h.subject,
          title: h.title,
          mins: h.mins,
          topicId: h.topicId ?? null,
          isDone: true,
          ...(st
            ? {
                sizeTier: st.sizeTier,
                stage: st.stage,
                sessionsLogged: st.sessionsLogged,
                minutesLogged: st.minutesLogged,
                practiceSetsDone: st.practiceSetsDone,
                isWeak: st.isWeak,
              }
            : {}),
        });
      }
    }

    if (isRevisionDay) {
      const revId = `rev_${dateIso}`;
      if (!doneTodayByCardId.has(revId)) {
        const revNote =
          recentTitles.length > 0
            ? `Review: ${recentTitles.join(', ')}`
            : 'Revise recent self-study topics & take a mock';
        cards.push({
          id: revId,
          kind: isFinal21d ? 'TIMED_MOCK' : 'REVISION_MOCK',
          dateIso,
          subject: isFinal21d ? 'Timed Mock' : 'Revision & Mock',
          title: isFinal21d ? 'Full Timed Mock & Analysis' : 'Revision & Mock',
          mins: 60,
          topicId: null,
          isDone: false,
          note: revNote,
        });
      }
    } else {
      // 1. Clean Maths & Reasoning lecture cards ONLY (never subtopics/topics!)
      const mathsDays = effectiveWeekdays.Maths ?? DEFAULT_HIS_WEEKDAYS.Maths;
      if (mathsDays.includes(weekday)) {
        const lecId = `lec_maths_${dateIso}`;
        const alreadyDone = isToday && todayDone.some((h) => h.id === lecId || (h.kind === 'LECTURE' && h.subject === 'Maths'));
        if (!alreadyDone) {
          cards.push({
            id: lecId,
            kind: 'LECTURE',
            dateIso,
            subject: 'Maths',
            title: mathsHeroLabel,
            mins: 60,
            topicId: null,
            isDone: false,
          });
        }
      }

      const reasDays = effectiveWeekdays.Reasoning ?? DEFAULT_HIS_WEEKDAYS.Reasoning;
      if (reasDays.includes(weekday)) {
        const lecId = `lec_reasoning_${dateIso}`;
        const alreadyDone = isToday && todayDone.some((h) => h.id === lecId || (h.kind === 'LECTURE' && h.subject === 'Reasoning'));
        if (!alreadyDone) {
          cards.push({
            id: lecId,
            kind: 'LECTURE',
            dateIso,
            subject: 'Reasoning',
            title: reasoningCourseLabel,
            mins: 60,
            topicId: null,
            isDone: false,
          });
        }
      }

      // 2. Spaced Revision (max 2 due on Today, weak topics first)
      if (isToday && dueRevisions.length > 0) {
        const picks = dueRevisions.slice(0, 2);
        for (const rev of picks) {
          const cardId = `sprev_${rev.id}_${dateIso}`;
          if (doneTodayByCardId.has(cardId) || doneTodayByTopicId.has(rev.id)) continue;
          const st = stateById.get(rev.id)!;
          cards.push({
            id: cardId,
            kind: 'SPACED_REVISION',
            dateIso,
            subject: rev.subject,
            title: `Revise: ${rev.title}`,
            mins: st.isWeak ? 20 : 15,
            topicId: rev.id,
            isDone: false,
            sizeTier: st.sizeTier,
            stage: st.stage,
            isWeak: st.isWeak,
            revisionFocus: st.isWeak ? 'Weak area · Active recall' : 'Quick spaced recall',
          });
        }
      }

      // 3. Self-study chapters: 1 whole chapter per assigned subject weekday
      // IN_PROGRESS chapters stay sticky #1 across weekdays until Finished!
      for (const sub of SELF_STUDY_SUBJECTS) {
        const subDays = effectiveWeekdays[sub] ?? [];
        if (!subDays.includes(weekday)) continue;
        if (
          isToday &&
          todayDone.some((h) => h.kind === 'SELF_STUDY' && h.subject === sub)
        ) {
          continue;
        }
        const q = queuesBySubject.get(sub) ?? [];
        const cur = cursors.get(sub) ?? 0;
        let pickIdx = cur;
        while (
          pickIdx < q.length &&
          ((isToday && doneTodayByTopicId.has(q[pickIdx].id)) ||
            (isToday && swappedOutToday.has(q[pickIdx].id)))
        ) {
          pickIdx += 1;
        }
        if (pickIdx < q.length) {
          const tp = q[pickIdx];
          const st = stateById.get(tp.id)!;
          // If IN_PROGRESS, keep sticky at cursor on future weekdays too!
          if (st.stage !== 'IN_PROGRESS') {
            cursors.set(sub, pickIdx + 1);
          }
          const sessionDay = st.sessionsLogged + (st.stage === 'IN_PROGRESS' ? 1 : 0);
          const mins = tp.recommendedMins ?? (st.sizeTier === 'L' ? 60 : 45);
          cards.push({
            id: `self_${tp.id}`,
            kind: 'SELF_STUDY',
            dateIso,
            subject: sub,
            title: tp.title,
            mins,
            topicId: tp.id,
            isDone: false,
            sizeTier: st.sizeTier,
            stage: st.stage,
            sessionsLogged: st.sessionsLogged,
            minutesLogged: st.minutesLogged,
            isWeak: st.isWeak,
            note: sessionDay > 0 ? `Day ${sessionDay} · ${st.minutesLogged}m logged` : undefined,
          });
        }
      }

      // 4. Max 1 rotating Practice Habit card per weekday, STRICTLY respecting subjectWeekdays
      if (sortedHabits.length > 0) {
        const alreadyHabitToday = isToday && todayDone.some((h) => h.kind === 'HABIT');
        if (!alreadyHabitToday) {
          const allowedHabits = sortedHabits.filter((hTp) => {
            const daysForSub = effectiveWeekdays[hTp.subject];
            if (!daysForSub) return true;
            return daysForSub.includes(weekday);
          });
          if (allowedHabits.length > 0) {
            const hTp = allowedHabits[habitCursor % allowedHabits.length];
            habitCursor += 1;
            const st = stateById.get(hTp.id)!;
            cards.push({
              id: `habit_${hTp.id}_${dateIso}`,
              kind: 'HABIT',
              dateIso,
              subject: hTp.subject,
              title: hTp.title,
              mins: Math.min(30, hTp.recommendedMins ?? 25),
              topicId: hTp.id,
              isDone: false,
              sizeTier: 'HABIT',
              stage: 'HABIT_ACTIVE',
              practiceSetsDone: st.practiceSetsDone,
              minutesLogged: st.minutesLogged,
              isWeak: st.isWeak,
              note: st.practiceSetsDone > 0 ? `${st.practiceSetsDone} sets done` : 'Ongoing daily practice',
            });
          }
        }
      }

      // 5. Optional 15m Typing Practice when jkssb_ja is active (Mon/Wed/Fri)
      if (hasJa && (weekday === 1 || weekday === 3 || weekday === 5)) {
        const typId = `typing_${dateIso}`;
        if (!doneTodayByCardId.has(typId)) {
          cards.push({
            id: typId,
            kind: 'TYPING',
            dateIso,
            subject: 'Typing (JA)',
            title: 'Typing Practice (NIELIT)',
            mins: 15,
            topicId: null,
            isDone: false,
            note: '15m speed drill · 20M merit',
          });
        }
      }
    }

    days.push({
      dateIso,
      weekday,
      label: formatCalendarDayLabel(dateIso),
      isToday,
      isRevisionDay,
      cards: isToday && lightDayActive ? applyLightDayCap(cards) : cards,
    });
  }

  const pacePool = batchSet && !batchComplete ? batchPending : chapterPool;
  const paceTargetDays =
    batchSet && !batchComplete
      ? Math.max(1, input.activeBatchTargetDays ?? 14)
      : Math.max(7, input.activeBatchTargetDays ?? 30);
  const pace = evaluatePlanPace({
    role: 'his_competitive',
    topicCount: pacePool.length,
    totalRecommendedMins: pacePool.reduce((sum, tp) => sum + (tp.recommendedMins ?? 40), 0),
    targetDays: paceTargetDays,
    studyDaysPerWeek: 6,
  });

  // Compute weekly planned slot capacity for calm ETA fallback when < 3 logged days
  const weeklyPlannedMins = (() => {
    let sum = 60; // weekly revision day
    for (const key of ['Maths', 'Reasoning', ...SELF_STUDY_SUBJECTS]) {
      const cnt = (effectiveWeekdays[key] ?? []).filter((d) => d !== revisionWeekday).length;
      sum += cnt * (key === 'Maths' || key === 'Reasoning' ? 60 : 45);
    }
    return sum;
  })();

  const stats = computeStats({
    todayIso,
    todayCards: days[0]?.cards ?? [],
    topics: selfStudyAll,
    stateById,
    completedHistory,
    nearestExamDate: nearest.dateIso,
    fallbackDailyMins: Math.min(180, Math.max(45, weeklyPlannedMins / 7)),
  });

  const summaryLine = batchComplete
    ? 'Batch complete'
    : batchSet
      ? `Small Batch: ${batchPending.length} left · ${input.activeBatchTargetDays ?? 14}d`
      : `Full Syllabus · ${chapterPool.length} chapters left`;

  return {
    role: 'his_competitive',
    todayIso,
    todayCards: days[0]?.cards ?? [],
    days,
    batchComplete,
    pausedForTravel: false,
    mainPlanOnHold: false,
    classTestEndedPrompt: false,
    lightDayActive,
    summaryLine,
    pace,
    roadmap,
    stats,
  };
}

function buildHerSchedule(input: PersonalScheduleInput): PersonalScheduleResult {
  const todayIso = input.todayIso;
  const horizonDays = Math.max(1, Math.min(30, input.horizonDays ?? 14));
  const revisionWeekday = input.revisionWeekday ?? 0;
  const completedHistory = input.completedHistory ?? [];
  const todayDone = completedHistory.filter((h) => h.dateIso === todayIso);
  const doneTodayByTopicId = new Set(
    todayDone.map((h) => h.topicId).filter((id): id is string => Boolean(id)),
  );
  const doneTodayByCardId = new Set(todayDone.map((h) => h.id));
  const recentTitles = getRecentCompletedTitles(completedHistory, todayIso, 7);
  const semLabel = input.nursingSemester ? `Sem ${input.nursingSemester}` : 'Nursing';
  const manualOverrides = input.manualDayOverrides ?? {};
  const lightDayActive = input.lightDayDate === todayIso;
  const subjectExamDates = input.nursingSubjectExamDates ?? {};

  const stateById = new Map<string, TopicLivingState>();
  for (const tp of input.topics) {
    stateById.set(
      tp.id,
      resolveTopicLivingState(tp, input.topicStates?.[tp.id], true),
    );
  }

  const nearestPaper = findNearestUpcomingDate(
    [input.semesterExamDate, ...Object.values(subjectExamDates)],
    todayIso,
  );
  const roadmap = buildExamRoadmap(todayIso, nearestPaper.dateIso);

  const dueRevisions = input.topics
    .filter((tp) => {
      const st = stateById.get(tp.id)!;
      return st.stage === 'LEARNED' && Boolean(st.nextRevisionDate && st.nextRevisionDate <= todayIso);
    })
    .sort((a, b) => {
      const sa = stateById.get(a.id)!;
      const sb = stateById.get(b.id)!;
      if (Boolean(sa.isWeak) !== Boolean(sb.isWeak)) return sa.isWeak ? -1 : 1;
      return (sa.nextRevisionDate ?? '').localeCompare(sb.nextRevisionDate ?? '');
    });

  // Priority Gate 1: Class Test / Pre-Sem / Internal Mode
  if (input.activeClassTestMode) {
    const ctm = input.activeClassTestMode;
    const cleanTitle = normalizeClassTestTitle(ctm.title);
    const classTestEndedPrompt = todayIso > ctm.testDate;
    const behavior = ctm.mainPlanBehavior === 'HALF' ? 'HALF' : 'PAUSE';
    const topicById = new Map(input.topics.map((tp) => [tp.id, tp]));
    const ctmIdSet = new Set(ctm.topicIds);
    const selectedTopics = ctm.topicIds
      .map((id) => topicById.get(id))
      .filter((tp): tp is PersonalTopicInput => Boolean(tp));

    const ctSpread = buildClassTestDaySessions({
      milestoneId: ctm.milestoneId,
      testTitle: cleanTitle,
      testDate: ctm.testDate,
      todayIso,
      topics: selectedTopics,
      horizonDays,
      doneTodayByTopicId,
    });

    // If HALF mode, surface 1 light main-semester topic on alternate days
    const halfPool =
      behavior === 'HALF'
        ? input.topics.filter(
            (tp) =>
              !ctmIdSet.has(tp.id) &&
              stateById.get(tp.id)?.stage !== 'LEARNED' &&
              !doneTodayByTopicId.has(tp.id),
          )
        : [];
    let halfCursor = 0;

    // Fix #8: When PAUSE mode is active, isolate Today strictly to Class Test cards
    const visibleTodayDone =
      behavior === 'PAUSE'
        ? todayDone.filter(
            (h) =>
              h.id.startsWith(`ctm_`) ||
              h.id.startsWith(`pcard_ctm_`) ||
              (h.topicId ? ctmIdSet.has(h.topicId) : h.subject === cleanTitle),
          )
        : todayDone;

    const showDays = Math.min(horizonDays, Math.max(1, ctSpread.totalDays));
    const days: PersonalDayPlan[] = [];
    for (let i = 0; i < showDays; i++) {
      const dateIso = addDays(todayIso as StudyDate, i);
      const weekday = getWeekdayForIso(dateIso);
      const isToday = i === 0;
      const isFinalRevDay = Boolean(ctSpread.revDayIso && dateIso === ctSpread.revDayIso);
      const override = manualOverrides[dateIso];

      if (override) {
        const overrideCards = mapManualOverrideCards(dateIso, override, stateById);
        days.push({
          dateIso,
          weekday,
          label: formatCalendarDayLabel(dateIso),
          isToday,
          isRevisionDay: isFinalRevDay,
          isManualOverride: true,
          cards: isToday && lightDayActive ? applyLightDayCap(overrideCards) : overrideCards,
        });
        continue;
      }

      const cards: PersonalPlanCard[] = [];
      if (isToday) {
        for (const h of visibleTodayDone) {
          cards.push({
            id: h.id,
            kind:
              h.kind === 'REVISION_MOCK' || h.kind === 'SPACED_REVISION'
                ? h.kind
                : 'CLASS_TEST_TOPIC',
            dateIso,
            subject: h.subject,
            title: h.title,
            mins: h.mins,
            topicId: h.topicId ?? null,
            isDone: true,
          });
        }
      }

      if (isFinalRevDay) {
        const revId = `ctm_rev_${ctm.milestoneId}_${dateIso}`;
        if (!doneTodayByCardId.has(revId)) {
          cards.push({
            id: revId,
            kind: 'REVISION_MOCK',
            dateIso,
            subject: cleanTitle,
            title: 'Final Revision & Practice',
            mins: 60,
            topicId: null,
            isDone: false,
            note: `Cover all ${ctm.topicIds.length} test topics before exam day`,
            revisionFocus: 'PYQs · Diagrams · Short Notes',
          });
        }
      } else {
        const daySessions = ctSpread.sessionsByDay.get(dateIso) ?? [];
        for (const sess of daySessions) {
          if (doneTodayByCardId.has(sess.id)) continue;
          const st = sess.topicId ? stateById.get(sess.topicId) : undefined;
          cards.push({
            ...sess,
            ...(st
              ? {
                  sizeTier: st.sizeTier,
                  stage: st.stage,
                  sessionsLogged: st.sessionsLogged,
                  minutesLogged: st.minutesLogged,
                  isWeak: st.isWeak,
                }
              : {}),
          });
        }

        if (behavior === 'HALF' && i % 2 === 0 && halfCursor < halfPool.length) {
          const hp = halfPool[halfCursor];
          halfCursor += 1;
          const st = stateById.get(hp.id)!;
          cards.push({
            id: `sem_half_${hp.id}`,
            kind: 'SEMESTER_TOPIC',
            dateIso,
            subject: hp.subject,
            title: hp.title,
            mins: Math.min(45, hp.recommendedMins ?? 40),
            topicId: hp.id,
            isDone: false,
            sizeTier: st.sizeTier,
            stage: st.stage,
            isWeak: st.isWeak,
            note: 'Light main plan slot (50%)',
          });
        }
      }

      days.push({
        dateIso,
        weekday,
        label: formatCalendarDayLabel(dateIso),
        isToday,
        isRevisionDay: isFinalRevDay,
        cards: isToday && lightDayActive ? applyLightDayCap(cards) : cards,
      });
    }

    const unfinished = selectedTopics.filter((tp) => stateById.get(tp.id)?.stage !== 'LEARNED');
    const pace = evaluatePlanPace({
      role: 'her_nursing',
      topicCount: ctSpread.totalSessions,
      totalRecommendedMins: unfinished.reduce((s, tp) => s + (tp.recommendedMins ?? 45), 0),
      targetDays: ctSpread.totalDays,
      studyDaysPerWeek: 7,
    });

    const stats = computeStats({
      todayIso,
      todayCards: days[0]?.cards ?? [],
      topics: input.topics,
      stateById,
      completedHistory,
      nearestExamDate: ctm.testDate,
      fallbackDailyMins: 120,
    });

    const dLabel =
      ctSpread.totalDays > 1 && !classTestEndedPrompt
        ? `${ctSpread.totalDays} days left`
        : classTestEndedPrompt
          ? 'Ended'
          : 'Today';

    return {
      role: 'her_nursing',
      todayIso,
      todayCards: days[0]?.cards ?? [],
      days,
      batchComplete: false,
      pausedForTravel: false,
      mainPlanOnHold: behavior === 'PAUSE',
      classTestEndedPrompt,
      lightDayActive,
      summaryLine: `${cleanTitle} · ${dLabel}${behavior === 'HALF' ? ' · 50% Main' : ''}`,
      pace,
      roadmap,
      stats,
    };
  }

  // Priority Gate 2: Travel / Vacation Pause
  if (input.vacationPaused) {
    const remaining = input.topics.filter((tp) => stateById.get(tp.id)?.stage !== 'LEARNED');
    const daysLeft = nearestPaper.daysUntil ?? 60;
    const stats = computeStats({
      todayIso,
      todayCards: [],
      topics: input.topics,
      stateById,
      completedHistory,
      nearestExamDate: nearestPaper.dateIso,
      fallbackDailyMins: 120,
    });
    return {
      role: 'her_nursing',
      todayIso,
      todayCards: [],
      days: [],
      batchComplete: false,
      pausedForTravel: true,
      mainPlanOnHold: false,
      classTestEndedPrompt: false,
      lightDayActive: false,
      summaryLine: 'Paused for travel — your semester plan is safe.',
      pace: evaluatePlanPace({
        role: 'her_nursing',
        topicCount: remaining.length,
        totalRecommendedMins: remaining.reduce((s, tp) => s + (tp.recommendedMins ?? 45), 0),
        targetDays: Math.max(1, daysLeft),
        studyDaysPerWeek: 6,
      }),
      roadmap,
      stats,
    };
  }

  // Normal Main Semester Plan: support optional Custom Batch (Her Plan Builder) + subject interleaving
  const hasBatch = Boolean(input.activeBatchTopicIds && input.activeBatchTopicIds.length > 0);
  const batchSet = hasBatch ? new Set(input.activeBatchTopicIds!) : null;
  const batchPending = batchSet
    ? input.topics.filter((tp) => batchSet.has(tp.id) && stateById.get(tp.id)?.stage !== 'LEARNED')
    : [];
  const batchComplete = Boolean(hasBatch && batchPending.length === 0);

  const sourcePool =
    batchSet && !batchComplete
      ? batchPending
      : input.topics.filter((tp) => stateById.get(tp.id)?.stage !== 'LEARNED');

  // Sort within each subject: pinnedUpNext -> IN_PROGRESS -> priority
  const bySubjectQueues = new Map<string, PersonalTopicInput[]>();
  for (const tp of sourcePool) {
    const list = bySubjectQueues.get(tp.subject) ?? [];
    list.push(tp);
    bySubjectQueues.set(tp.subject, list);
  }
  for (const [sub, list] of bySubjectQueues.entries()) {
    list.sort((a, b) => {
      const sa = stateById.get(a.id)!;
      const sb = stateById.get(b.id)!;
      if (Boolean(sa.pinnedUpNext) !== Boolean(sb.pinnedUpNext)) return sa.pinnedUpNext ? -1 : 1;
      if ((sa.stage === 'IN_PROGRESS') !== (sb.stage === 'IN_PROGRESS')) {
        return sa.stage === 'IN_PROGRESS' ? -1 : 1;
      }
      return (a.priorityOrder ?? 100) - (b.priorityOrder ?? 100);
    });
    bySubjectQueues.set(sub, list);
  }
  const orderedSubjects = Array.from(bySubjectQueues.keys()).sort((a, b) => {
    const da = subjectExamDates[a] ?? null;
    const db = subjectExamDates[b] ?? null;
    if (da && db && da !== db) return da.localeCompare(db);
    if (da && !db) return -1;
    if (!da && db) return 1;
    return a.localeCompare(b);
  });

  // Interleave subjects cleanly round-robin so she never gets 11 straight days of 1 subject!
  const herDailyMins = Math.max(60, Math.min(240, input.dailyMinutes ?? 120));
  const dailyTarget = Math.max(2, Math.min(4, Math.round(herDailyMins / 45)));
  const customWeekdays = input.subjectWeekdays ?? {};
  const hasCustomWeekdays = Object.values(customWeekdays).some((arr) => arr.length > 0);
  const doneMainTodayCount = todayDone.filter(
    (h) => h.kind !== 'SPACED_REVISION' && h.kind !== 'REVISION_MOCK',
  ).length;

  const subjectCursors = new Map<string, number>();
  let rrIdx = 0;

  const pickNextForDay = (weekday: number, isToday: boolean): PersonalTopicInput | null => {
    const attempts = orderedSubjects.length;
    for (let k = 0; k < attempts; k++) {
      const sub = orderedSubjects[(rrIdx + k) % orderedSubjects.length];
      if (hasCustomWeekdays && customWeekdays[sub] && !customWeekdays[sub].includes(weekday)) {
        continue;
      }
      const q = bySubjectQueues.get(sub) ?? [];
      let cur = subjectCursors.get(sub) ?? 0;
      while (cur < q.length && isToday && doneTodayByTopicId.has(q[cur].id)) {
        cur += 1;
      }
      if (cur < q.length) {
        const picked = q[cur];
        const st = stateById.get(picked.id)!;
        // Fix #4: IN_PROGRESS stays sticky #1 across future weekdays too!
        if (st.stage !== 'IN_PROGRESS') {
          subjectCursors.set(sub, cur + 1);
        }
        rrIdx = (rrIdx + k + 1) % Math.max(1, orderedSubjects.length);
        return picked;
      }
    }
    return null;
  };

  const totalHorizon = Math.max(1, nearestPaper.daysUntil ?? 60);
  const reserveDays =
    totalHorizon >= 20 ? 10 : Math.max(1, Math.round(totalHorizon * 0.2));
  const studySpanDays = Math.max(1, totalHorizon - reserveDays);
  const finalRevStartIso = addDays(todayIso as StudyDate, studySpanDays);
  const days: PersonalDayPlan[] = [];
  for (let i = 0; i < horizonDays; i++) {
    const dateIso = addDays(todayIso as StudyDate, i);
    const weekday = getWeekdayForIso(dateIso);
    const isToday = i === 0;
    const isRevWeekday = weekday === revisionWeekday;
    const isFinalWindow = totalHorizon > reserveDays && dateIso >= finalRevStartIso;
    const override = manualOverrides[dateIso];

    if (override) {
      const overrideCards = mapManualOverrideCards(dateIso, override, stateById);
      days.push({
        dateIso,
        weekday,
        label: formatCalendarDayLabel(dateIso),
        isToday,
        isRevisionDay: isRevWeekday || isFinalWindow,
        isManualOverride: true,
        cards: isToday && lightDayActive ? applyLightDayCap(overrideCards) : overrideCards,
      });
      continue;
    }

    const cards: PersonalPlanCard[] = [];

    if (isToday) {
      for (const h of todayDone) {
        const st = h.topicId ? stateById.get(h.topicId) : undefined;
        cards.push({
          id: h.id,
          kind:
            h.kind === 'REVISION_MOCK' || h.kind === 'SPACED_REVISION'
              ? h.kind
              : 'SEMESTER_TOPIC',
          dateIso,
          subject: h.subject,
          title: h.title,
          mins: h.mins,
          topicId: h.topicId ?? null,
          isDone: true,
          ...(st
            ? {
                sizeTier: st.sizeTier,
                stage: st.stage,
                sessionsLogged: st.sessionsLogged,
                minutesLogged: st.minutesLogged,
                isWeak: st.isWeak,
              }
            : {}),
        });
      }
    }

    if (isFinalWindow) {
      const fId = `sem_final_${dateIso}`;
      if (!doneTodayByCardId.has(fId)) {
        cards.push({
          id: fId,
          kind: 'TIMED_MOCK',
          dateIso,
          subject: semLabel,
          title: 'Full Revision & Mock Practice',
          mins: 90,
          topicId: null,
          isDone: false,
          revisionFocus: 'PYQs · Diagrams · Short Notes',
        });
      }
    } else if (isRevWeekday) {
      const rId = `sem_rev_${dateIso}`;
      if (!doneTodayByCardId.has(rId)) {
        cards.push({
          id: rId,
          kind: 'REVISION_MOCK',
          dateIso,
          subject: 'Revision & Mock',
          title: 'Weekly Revision & Mock',
          mins: 60,
          topicId: null,
          isDone: false,
          note:
            recentTitles.length > 0
              ? `Review: ${recentTitles.join(', ')}`
              : 'Review topics finished this week',
          revisionFocus: 'PYQs · Diagrams · Short Notes',
        });
      }
    } else {
      if (isToday && dueRevisions.length > 0) {
        for (const rev of dueRevisions.slice(0, 2)) {
          const revCardId = `sprev_${rev.id}_${dateIso}`;
          if (doneTodayByCardId.has(revCardId) || doneTodayByTopicId.has(rev.id)) continue;
          const st = stateById.get(rev.id)!;
          cards.push({
            id: revCardId,
            kind: 'SPACED_REVISION',
            dateIso,
            subject: rev.subject,
            title: `Revise: ${rev.title}`,
            mins: st.isWeak ? 20 : 15,
            topicId: rev.id,
            isDone: false,
            sizeTier: st.sizeTier,
            stage: st.stage,
            isWeak: st.isWeak,
            revisionFocus: 'PYQs · Diagrams · Short Notes',
          });
        }
      }

      // Fix #3: Fixed daily slot budget (Today denominator never grows when ticking!)
      const slotsLeft = isToday ? Math.max(0, dailyTarget - doneMainTodayCount) : dailyTarget;
      const pickedIdsToday = new Set<string>();
      for (let sIdx = 0; sIdx < slotsLeft; sIdx++) {
        const tp = pickNextForDay(weekday, isToday);
        if (!tp || pickedIdsToday.has(tp.id)) break;
        pickedIdsToday.add(tp.id);
        const st = stateById.get(tp.id)!;
        cards.push({
          id: `sem_${tp.id}`,
          kind: 'SEMESTER_TOPIC',
          dateIso,
          subject: tp.subject,
          title: tp.title,
          mins: Math.min(60, tp.recommendedMins ?? 45),
          topicId: tp.id,
          isDone: false,
          sizeTier: st.sizeTier,
          stage: st.stage,
          sessionsLogged: st.sessionsLogged,
          minutesLogged: st.minutesLogged,
          isWeak: st.isWeak,
          note:
            st.stage === 'IN_PROGRESS' && st.minutesLogged > 0
              ? `Day ${st.sessionsLogged + 1} · ${st.minutesLogged}m logged`
              : undefined,
        });
      }
    }

    days.push({
      dateIso,
      weekday,
      label: formatCalendarDayLabel(dateIso),
      isToday,
      isRevisionDay: isRevWeekday || isFinalWindow,
      cards: isToday && lightDayActive ? applyLightDayCap(cards) : cards,
    });
  }

  const pace = evaluatePlanPace({
    role: 'her_nursing',
    topicCount: sourcePool.length,
    totalRecommendedMins: sourcePool.reduce((s, tp) => s + (tp.recommendedMins ?? 45), 0),
    targetDays: hasBatch && !batchComplete ? Math.max(1, input.activeBatchTargetDays ?? 14) : totalHorizon,
    studyDaysPerWeek: 6,
  });

  const stats = computeStats({
    todayIso,
    todayCards: days[0]?.cards ?? [],
    topics: input.topics,
    stateById,
    completedHistory,
    nearestExamDate: nearestPaper.dateIso,
    fallbackDailyMins: herDailyMins,
  });

  const examSuffix =
    nearestPaper.dateIso
      ? ` · Exam ${formatCalendarDayLabel(nearestPaper.dateIso).slice(4)}`
      : '';

  return {
    role: 'her_nursing',
    todayIso,
    todayCards: days[0]?.cards ?? [],
    days,
    batchComplete,
    pausedForTravel: false,
    mainPlanOnHold: false,
    classTestEndedPrompt: false,
    lightDayActive,
    summaryLine: batchComplete
      ? 'Custom plan complete'
      : batchSet
        ? `Custom Plan: ${batchPending.length} left · ${input.activeBatchTargetDays ?? 14}d`
        : `${semLabel}${examSuffix}`,
    pace,
    roadmap,
    stats,
  };
}

/**
 * Single pure deterministic schedule builder for both His and Her modes.
 */
export function buildPersonalSchedule(input: PersonalScheduleInput): PersonalScheduleResult {
  if (input.role === 'her_nursing') {
    return buildHerSchedule(input);
  }
  return buildHisSchedule(input);
}

/**
 * Pure mapper converting persisted study_blocks rows into CompletedHistoryItem[]
 * so Today, Plan, and Notes share identical completion & revision history logic.
 */
export function mapStudyBlocksToCompletedHistory(
  blocks: ReadonlyArray<{
    id: string;
    workspace_id: string;
    topic_id: string | null;
    title: string;
    subject: string;
    mins: number;
    status: string;
    completed_at: number | null;
    block_kind?: string | null;
  }>,
  workspaceId: string,
  toDateIso: (timestampMs: number) => string,
  lectureSubjects: readonly string[] = ['Maths', 'Reasoning'],
): CompletedHistoryItem[] {
  const out: CompletedHistoryItem[] = [];
  for (const b of blocks) {
    if (b.workspace_id !== workspaceId || b.status !== 'DONE') continue;
    const dateIso = b.completed_at ? toDateIso(b.completed_at) : toDateIso(Date.now());
    const kind: PersonalCardKind = b.id.startsWith('pcard_habit_')
      ? 'HABIT'
      : b.id.startsWith('sprev_')
        ? 'SPACED_REVISION'
        : b.id.startsWith('typing_')
          ? 'TYPING'
          : b.id.startsWith('pcard_mock_')
            ? 'TIMED_MOCK'
            : b.block_kind === 'REVISION' || b.subject === 'Revision & Mock'
              ? 'REVISION_MOCK'
              : isHisLectureSubject(b.subject, lectureSubjects)
                ? 'LECTURE'
                : 'SELF_STUDY';
    out.push({
      id: b.id,
      dateIso,
      subject: b.subject,
      title: b.title,
      topicId: b.topic_id ?? null,
      kind,
      mins: b.mins,
    });
  }
  return out;
}
