// Pure TypeScript single deterministic personal planner (zero RN / Expo / SQLite imports).
import { addDays, diffDays } from '../time/studyDate';
import type { StudyDate } from '../../types/schema';
import type {
  ActiveClassTestMode,
  PersonalRole,
  QuadExamId,
} from '../onboarding/onboardingGuard';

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
  | 'REVISION_MOCK';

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
}

export interface PersonalDayPlan {
  dateIso: string;
  weekday: number;
  label: string;
  isToday: boolean;
  isRevisionDay: boolean;
  cards: PersonalPlanCard[];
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
  summaryLine: string;
  pace: PlanPaceEvaluation;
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

export function getWeekdayForIso(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0).getDay();
}

export function formatCalendarDayLabel(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  return `${WEEKDAY_SHORT[dt.getDay()]} ${d} ${MONTH_SHORT[m - 1]}`;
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
 * Calm pace & feasibility evaluator used across His BatchPlannerSheet,
 * Her ClassTestSheet, and EditScheduleSheet.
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
    if (h.kind === 'REVISION_MOCK') continue;
    if (h.dateIso < cutoffIso || h.dateIso > todayIso) continue;
    const clean = h.title.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= 3) break;
  }
  return out;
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

  const effectiveWeekdays: Record<string, number[]> = {
    ...DEFAULT_HIS_WEEKDAYS,
    ...(input.subjectWeekdays ?? {}),
  };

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

  const hasBatch = Boolean(input.activeBatchTopicIds && input.activeBatchTopicIds.length > 0);
  const batchSet = hasBatch ? new Set(input.activeBatchTopicIds!) : null;
  const batchPending = batchSet
    ? selfStudyAll.filter((tp) => batchSet.has(tp.id) && !tp.isDone)
    : [];
  const batchComplete = Boolean(hasBatch && batchPending.length === 0);

  const sourcePool =
    batchSet && !batchComplete
      ? batchPending
      : selfStudyAll.filter((tp) => !tp.isDone);

  // Sort each self-study subject by nearest upcoming exam date, then manual order, then overlap count
  const queuesBySubject = new Map<string, PersonalTopicInput[]>();
  for (const sub of SELF_STUDY_SUBJECTS) {
    const subTopics = sourcePool
      .filter((tp) => tp.subject === sub)
      .slice()
      .sort((a, b) => {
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

  const recentTitles = getRecentCompletedTitles(completedHistory, todayIso, 7);
  const days: PersonalDayPlan[] = [];

  for (let i = 0; i < horizonDays; i++) {
    const dateIso = addDays(todayIso as StudyDate, i);
    const weekday = getWeekdayForIso(dateIso);
    const isToday = i === 0;
    const isRevisionDay = weekday === revisionWeekday;
    const cards: PersonalPlanCard[] = [];

    if (isToday) {
      // Keep today's already-completed cards visible so progress counter stays accurate
      for (const h of todayDone) {
        if (h.kind === 'LECTURE') {
          cards.push({
            id: h.id,
            kind: 'LECTURE',
            dateIso,
            subject: h.subject,
            title: h.title,
            mins: h.mins,
            topicId: null,
            isDone: true,
          });
        } else if (h.kind === 'REVISION_MOCK') {
          cards.push({
            id: h.id,
            kind: 'REVISION_MOCK',
            dateIso,
            subject: h.subject,
            title: h.title,
            mins: h.mins,
            topicId: null,
            isDone: true,
          });
        } else {
          cards.push({
            id: h.id,
            kind: 'SELF_STUDY',
            dateIso,
            subject: h.subject,
            title: h.title,
            mins: h.mins,
            topicId: h.topicId ?? null,
            isDone: true,
          });
        }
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
          kind: 'REVISION_MOCK',
          dateIso,
          subject: 'Revision & Mock',
          title: 'Revision & Mock',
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

      // 2. Self-study subjects: exactly 1 whole atomic topic per assigned subject weekday
      for (const sub of SELF_STUDY_SUBJECTS) {
        const subDays = effectiveWeekdays[sub] ?? [];
        if (!subDays.includes(weekday)) continue;
        // Skip scheduling a second topic for this subject today if one was already finished today
        if (isToday && todayDone.some((h) => h.kind === 'SELF_STUDY' && h.subject === sub)) {
          continue;
        }
        const q = queuesBySubject.get(sub) ?? [];
        const cur = cursors.get(sub) ?? 0;
        let pickIdx = cur;
        while (pickIdx < q.length && doneTodayByTopicId.has(q[pickIdx].id)) {
          pickIdx += 1;
        }
        if (pickIdx < q.length) {
          const tp = q[pickIdx];
          cursors.set(sub, pickIdx + 1);
          cards.push({
            id: `self_${tp.id}`,
            kind: 'SELF_STUDY',
            dateIso,
            subject: sub,
            title: tp.title,
            mins: tp.recommendedMins ?? 40,
            topicId: tp.id,
            isDone: false,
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
      cards,
    });
  }

  const pacePool = batchSet && !batchComplete ? batchPending : sourcePool;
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

  const summaryLine = batchComplete
    ? 'Batch complete'
    : batchSet
      ? `Small Batch: ${batchPending.length} left · ${input.activeBatchTargetDays ?? 14}d`
      : `Full Syllabus · ${sourcePool.length} self-study topics left`;

  return {
    role: 'his_competitive',
    todayIso,
    todayCards: days[0]?.cards ?? [],
    days,
    batchComplete,
    pausedForTravel: false,
    mainPlanOnHold: false,
    classTestEndedPrompt: false,
    summaryLine,
    pace,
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
  const recentTitles = getRecentCompletedTitles(completedHistory, todayIso, 7);
  const semLabel = input.nursingSemester ? `Sem ${input.nursingSemester}` : 'Nursing';

  // Priority Gate 1: Class Test / Pre-Sem / Internal Mode (pauses Main Semester Plan)
  if (input.activeClassTestMode) {
    const ctm = input.activeClassTestMode;
    const daysUntilTest = diffDays(todayIso as StudyDate, ctm.testDate as StudyDate);
    const classTestEndedPrompt = todayIso > ctm.testDate;
    const topicById = new Map(input.topics.map((tp) => [tp.id, tp]));
    const unfinished = ctm.topicIds
      .map((id) => topicById.get(id))
      .filter((tp): tp is PersonalTopicInput => Boolean(tp && !tp.isDone && !doneTodayByTopicId.has(tp.id)));

    const totalTestDays = Math.max(1, daysUntilTest);
    const studyDaysCount = totalTestDays >= 2 ? totalTestDays - 1 : 1;
    const revDayIso = totalTestDays >= 2 ? addDays(ctm.testDate as StudyDate, -1) : todayIso;
    const showDays = Math.min(horizonDays, Math.max(1, totalTestDays));

    const byDay = new Map<string, PersonalTopicInput[]>();
    if (unfinished.length > 0) {
      unfinished.forEach((tp, idx) => {
        const offset = Math.min(
          studyDaysCount - 1,
          Math.floor((idx * studyDaysCount) / unfinished.length),
        );
        const dIso = addDays(todayIso as StudyDate, offset);
        const list = byDay.get(dIso) ?? [];
        list.push(tp);
        byDay.set(dIso, list);
      });
    }

    const days: PersonalDayPlan[] = [];
    for (let i = 0; i < showDays; i++) {
      const dateIso = addDays(todayIso as StudyDate, i);
      const weekday = getWeekdayForIso(dateIso);
      const isToday = i === 0;
      const isFinalRevDay = totalTestDays >= 2 && dateIso === revDayIso;
      const cards: PersonalPlanCard[] = [];

      if (isToday) {
        for (const h of todayDone) {
          cards.push({
            id: h.id,
            kind: h.kind === 'REVISION_MOCK' ? 'REVISION_MOCK' : 'CLASS_TEST_TOPIC',
            dateIso,
            subject: h.subject,
            title: h.title,
            mins: h.mins,
            topicId: h.topicId ?? null,
            isDone: true,
          });
        }
      }

      const dayTopics = byDay.get(dateIso) ?? [];
      for (const tp of dayTopics) {
        cards.push({
          id: `ctm_${ctm.milestoneId}_${tp.id}`,
          kind: 'CLASS_TEST_TOPIC',
          dateIso,
          subject: tp.subject,
          title: tp.title,
          mins: tp.recommendedMins ?? 45,
          topicId: tp.id,
          isDone: false,
        });
      }

      if (isFinalRevDay && !todayDone.some((h) => h.id === `ctm_rev_${ctm.milestoneId}_${dateIso}`)) {
        cards.push({
          id: `ctm_rev_${ctm.milestoneId}_${dateIso}`,
          kind: 'REVISION_MOCK',
          dateIso,
          subject: ctm.title,
          title: 'Final Revision & Practice',
          mins: 60,
          topicId: null,
          isDone: false,
          note: `Cover all ${ctm.topicIds.length} test topics before exam day`,
        });
      }

      days.push({
        dateIso,
        weekday,
        label: formatCalendarDayLabel(dateIso),
        isToday,
        isRevisionDay: isFinalRevDay,
        cards,
      });
    }

    const pace = evaluatePlanPace({
      role: 'her_nursing',
      topicCount: unfinished.length,
      totalRecommendedMins: unfinished.reduce((s, tp) => s + (tp.recommendedMins ?? 45), 0),
      targetDays: Math.max(1, totalTestDays),
      studyDaysPerWeek: 7,
    });

    const dLabel =
      daysUntilTest > 1
        ? `${daysUntilTest} days left`
        : daysUntilTest === 1
          ? 'Tomorrow'
          : daysUntilTest === 0
            ? 'Today'
            : 'Ended';

    return {
      role: 'her_nursing',
      todayIso,
      todayCards: days[0]?.cards ?? [],
      days,
      batchComplete: false,
      pausedForTravel: false,
      mainPlanOnHold: true,
      classTestEndedPrompt,
      summaryLine: `Class Test: ${ctm.title} · ${dLabel}`,
      pace,
    };
  }

  // Priority Gate 2: Travel / Vacation Pause
  if (input.vacationPaused) {
    const remaining = input.topics.filter((tp) => !tp.isDone);
    const daysLeft =
      input.semesterExamDate && /^\d{4}-\d{2}-\d{2}$/.test(input.semesterExamDate)
        ? Math.max(1, diffDays(todayIso as StudyDate, input.semesterExamDate as StudyDate))
        : 60;
    return {
      role: 'her_nursing',
      todayIso,
      todayCards: [],
      days: [],
      batchComplete: false,
      pausedForTravel: true,
      mainPlanOnHold: false,
      classTestEndedPrompt: false,
      summaryLine: 'Paused for travel — your semester plan is safe.',
      pace: evaluatePlanPace({
        role: 'her_nursing',
        topicCount: remaining.length,
        totalRecommendedMins: remaining.reduce((s, tp) => s + (tp.recommendedMins ?? 45), 0),
        targetDays: daysLeft,
        studyDaysPerWeek: 6,
      }),
    };
  }

  // Normal Main Semester Plan
  const unfinished = input.topics
    .filter((tp) => !tp.isDone && !doneTodayByTopicId.has(tp.id))
    .slice()
    .sort((a, b) => (a.priorityOrder ?? 100) - (b.priorityOrder ?? 100));

  const rawExamSpan =
    input.semesterExamDate && /^\d{4}-\d{2}-\d{2}$/.test(input.semesterExamDate)
      ? diffDays(todayIso as StudyDate, input.semesterExamDate as StudyDate)
      : 60;
  const totalHorizon = Math.max(1, rawExamSpan);
  const reserveDays =
    totalHorizon >= 20 ? 10 : Math.max(1, Math.round(totalHorizon * 0.2));
  const studySpanDays = Math.max(1, totalHorizon - reserveDays);

  const studyDayIsos: string[] = [];
  for (let i = 0; i < studySpanDays; i++) {
    const dIso = addDays(todayIso as StudyDate, i);
    if (getWeekdayForIso(dIso) !== revisionWeekday) {
      studyDayIsos.push(dIso);
    }
  }
  if (studyDayIsos.length === 0) studyDayIsos.push(todayIso);

  const byDay = new Map<string, PersonalTopicInput[]>();
  unfinished.forEach((tp, idx) => {
    const bucketIdx = Math.min(
      studyDayIsos.length - 1,
      Math.floor((idx * studyDayIsos.length) / unfinished.length),
    );
    const dIso = studyDayIsos[bucketIdx];
    const list = byDay.get(dIso) ?? [];
    list.push(tp);
    byDay.set(dIso, list);
  });

  const finalRevStartIso = addDays(todayIso as StudyDate, studySpanDays);
  const days: PersonalDayPlan[] = [];
  for (let i = 0; i < horizonDays; i++) {
    const dateIso = addDays(todayIso as StudyDate, i);
    const weekday = getWeekdayForIso(dateIso);
    const isToday = i === 0;
    const isRevWeekday = weekday === revisionWeekday;
    const isFinalWindow = totalHorizon > reserveDays && dateIso >= finalRevStartIso;
    const cards: PersonalPlanCard[] = [];

    if (isToday) {
      for (const h of todayDone) {
        cards.push({
          id: h.id,
          kind: h.kind === 'REVISION_MOCK' ? 'REVISION_MOCK' : 'SEMESTER_TOPIC',
          dateIso,
          subject: h.subject,
          title: h.title,
          mins: h.mins,
          topicId: h.topicId ?? null,
          isDone: true,
        });
      }
    }

    if (isFinalWindow) {
      const fId = `sem_final_${dateIso}`;
      if (!todayDone.some((h) => h.id === fId)) {
        cards.push({
          id: fId,
          kind: 'REVISION_MOCK',
          dateIso,
          subject: semLabel,
          title: 'Full Revision & Mock Practice',
          mins: 90,
          topicId: null,
          isDone: false,
        });
      }
    } else if (isRevWeekday) {
      const rId = `sem_rev_${dateIso}`;
      if (!todayDone.some((h) => h.id === rId)) {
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
        });
      }
    } else {
      const dayTopics = byDay.get(dateIso) ?? [];
      for (const tp of dayTopics) {
        cards.push({
          id: `sem_${tp.id}`,
          kind: 'SEMESTER_TOPIC',
          dateIso,
          subject: tp.subject,
          title: tp.title,
          mins: tp.recommendedMins ?? 45,
          topicId: tp.id,
          isDone: false,
        });
      }
    }

    days.push({
      dateIso,
      weekday,
      label: formatCalendarDayLabel(dateIso),
      isToday,
      isRevisionDay: isRevWeekday || isFinalWindow,
      cards,
    });
  }

  const pace = evaluatePlanPace({
    role: 'her_nursing',
    topicCount: unfinished.length,
    totalRecommendedMins: unfinished.reduce((s, tp) => s + (tp.recommendedMins ?? 45), 0),
    targetDays: totalHorizon,
    studyDaysPerWeek: 6,
  });

  const examSuffix =
    input.semesterExamDate && /^\d{4}-\d{2}-\d{2}$/.test(input.semesterExamDate)
      ? ` · Exam ${formatCalendarDayLabel(input.semesterExamDate).slice(4)}`
      : '';

  return {
    role: 'her_nursing',
    todayIso,
    todayCards: days[0]?.cards ?? [],
    days,
    batchComplete: false,
    pausedForTravel: false,
    mainPlanOnHold: false,
    classTestEndedPrompt: false,
    summaryLine: `${semLabel}${examSuffix}`,
    pace,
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
    const kind: PersonalCardKind =
      b.block_kind === 'REVISION' || b.subject === 'Revision & Mock'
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
