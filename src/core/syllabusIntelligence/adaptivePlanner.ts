// Pure TypeScript Adaptive Study Plan Generator (zero RN / Expo imports).
// Integrates with existing study_blocks without replacing the existing planner or overwriting locked/manual tasks.
import type { DbCanonicalTopicRow, DbStudyBlockRow } from '../../db/repository';
import type { WeeklyStudyMode } from '../onboarding/onboardingGuard';
import { addDays } from '../time/studyDate';
import type { StudyDate } from '../../types/schema';
import { computeTopicProgress } from '../trustAudit';
import { evaluateSubtopicState } from './masteryEngine';
import type {
  DbLearningConceptRow,
  DbLearningSubtopicRow,
  DbPracticeRecordRow,
  DifficultyLevel,
  LearningTaskType,
  MasteryThresholds,
  PriorityLevel,
} from './types';

export interface AdaptivePlanParams {
  workspaceId: string;
  canonicalTopics: DbCanonicalTopicRow[];
  workspaceTopicIds: string[];
  subtopics: DbLearningSubtopicRow[];
  concepts: DbLearningConceptRow[];
  practiceRecords: DbPracticeRecordRow[];
  existingBlocks: DbStudyBlockRow[];
  startDay: number;
  targetDays: number;
  dailyMinsBudget: number;
  studyWeekdays?: number[]; // 0=Sun..6=Sat
  startDateIso?: string | null;
  weeklyStudyMode?: WeeklyStudyMode;
  subjectWeekdays?: Record<string, number[]>;
  sequentialSubjectOrder?: string[];
  revisionWeekday?: number;
  enableDailyRecap?: boolean;
  lockedDays?: number[];
  thresholds?: MasteryThresholds;
  mode?: 'GENERATE' | 'REBALANCE_MISSED' | 'PULL_AHEAD';
  nowMs?: number;
}

export interface AdaptivePlanReport {
  scheduledLearningCount: number;
  scheduledPracticeCount: number;
  scheduledRevisionCount: number;
  preservedLockedCount: number;
  preservedDoneCount: number;
  preservedManualCount: number;
  overflowCount: number;
  unscheduledMinutes: number;
  endDay: number;
  warnings: string[];
}

export interface AdaptivePlanResult {
  blocks: DbStudyBlockRow[];
  report: AdaptivePlanReport;
}

interface SchedulableUnit {
  topicId: string;
  subtopicId: string | null;
  subject: string;
  title: string;
  estMins: number;
  taskType: LearningTaskType;
  difficulty: DifficultyLevel;
  priority: PriorityLevel;
  score: number;
  partLabel?: string;
}

const PRIORITY_WEIGHT: Record<PriorityLevel, number> = {
  HIGH: 30,
  MEDIUM: 15,
  LOW: 0,
};

const DIFFICULTY_WEIGHT: Record<DifficultyLevel, number> = {
  HARD: 20,
  MEDIUM: 10,
  EASY: 5,
};

function isProtectedBlock(b: DbStudyBlockRow, lockedDaySet: Set<number>): boolean {
  if (b.status === 'DONE') return true;
  if ((b.is_locked ?? 0) === 1) return true;
  if ((b.is_manual_edit ?? 0) === 1) return true;
  if ((b.is_custom ?? 0) === 1) return true;
  if (lockedDaySet.has(b.day_index)) return true;
  return false;
}

function splitLongDuration(totalMins: number, maxSessionMins: number): number[] {
  const safe = Math.max(15, Math.round(totalMins));
  if (safe <= maxSessionMins) return [safe];
  const parts = Math.ceil(safe / maxSessionMins);
  const base = Math.floor(safe / parts);
  let rem = safe - base * parts;
  const out: number[] = [];
  for (let i = 0; i < parts; i++) {
    out.push(base + (rem > 0 ? 1 : 0));
    if (rem > 0) rem--;
  }
  return out;
}

/**
 * 12-step workload-balanced subtopic scheduler.
 * - Schedules subtopics instead of indivisible parent syllabus points when a breakdown exists.
 * - Separates CONCEPT_LEARNING, QUESTION_PRACTICE, and REVISION tasks.
 * - Respects DONE, is_locked, is_manual_edit, is_custom, and lockedDays strictly.
 * - Never duplicates already scheduled protected tasks.
 */
export function buildAdaptiveStudyPlan(params: AdaptivePlanParams): AdaptivePlanResult {
  const {
    workspaceId,
    canonicalTopics,
    workspaceTopicIds,
    subtopics,
    concepts,
    practiceRecords,
    existingBlocks,
    startDay,
    targetDays,
    dailyMinsBudget,
    lockedDays = [],
    startDateIso,
    weeklyStudyMode,
    subjectWeekdays,
    sequentialSubjectOrder,
    revisionWeekday = 0,
    enableDailyRecap = false,
    thresholds,
    mode = 'GENERATE',
    nowMs = Date.now(),
  } = params;

  const safeStart = Math.max(1, Math.floor(startDay));
  const safeDays = Math.max(1, Math.min(365, Math.floor(targetDays)));
  const safeBudget = Math.max(20, Math.min(600, Math.round(dailyMinsBudget)));
  const maxSessionMins = Math.min(60, Math.max(25, Math.floor(safeBudget * 0.6)));
  const lockedDaySet = new Set(lockedDays.map((d) => Math.max(1, Math.floor(d))));
  const linkedSet = new Set(workspaceTopicIds);

  const wsBlocks = existingBlocks.filter((b) => b.workspace_id === workspaceId);
  const otherWsBlocks = existingBlocks.filter((b) => b.workspace_id !== workspaceId);

  const protectedBlocks: DbStudyBlockRow[] = [];
  for (const b of wsBlocks) {
    if (isProtectedBlock(b, lockedDaySet)) {
      protectedBlocks.push(b);
    }
  }

  // Track already-protected work so we never duplicate it.
  const protectedSubtopicKeys = new Set<string>();
  const protectedTopicOnlyIds = new Set<string>();
  const usedMinsByDay = new Map<number, number>();
  const lastSubjectByDay = new Map<number, string>();

  let preservedLockedCount = 0;
  let preservedDoneCount = 0;
  let preservedManualCount = 0;

  for (const b of protectedBlocks) {
    if (b.status === 'DONE') preservedDoneCount++;
    else if ((b.is_locked ?? 0) === 1 || lockedDaySet.has(b.day_index)) preservedLockedCount++;
    else preservedManualCount++;

    if (b.status === 'PENDING' && b.day_index >= safeStart) {
      usedMinsByDay.set(b.day_index, (usedMinsByDay.get(b.day_index) ?? 0) + b.mins);
      lastSubjectByDay.set(b.day_index, b.subject);
    }
    if (b.status === 'PENDING') {
      if (b.subtopic_id) {
        protectedSubtopicKeys.add(`${b.subtopic_id}:${b.task_type ?? 'CONCEPT_LEARNING'}`);
      } else if (b.topic_id && (b.block_kind ?? 'STUDY') !== 'REVISION') {
        protectedTopicOnlyIds.add(b.topic_id);
      }
    }
  }

  // Steps 1–5: Gather incomplete units & prioritize by urgency, weak mastery, priority, difficulty.
  const queue: SchedulableUnit[] = [];
  const activeTopics = canonicalTopics
    .filter((t) => linkedSet.has(t.id) && t.skipped !== 1)
    .sort((a, b) => (a.priority_order ?? 100) - (b.priority_order ?? 100));

  for (const topic of activeTopics) {
    const topicSubs = subtopics
      .filter((s) => s.workspace_id === workspaceId && s.syllabus_point_id === topic.id)
      .sort((a, b) => a.order_index - b.order_index);

    if (topicSubs.length > 0) {
      for (const sub of topicSubs) {
        const evalState = evaluateSubtopicState({
          subtopic: sub,
          concepts,
          practiceRecords,
          thresholds,
        });
        if (evalState.learningStatus === 'MASTERED') continue;

        const baseScore =
          PRIORITY_WEIGHT[sub.priority] +
          DIFFICULTY_WEIGHT[sub.difficulty] +
          (evalState.needsAttention ? 40 : 0) +
          (mode === 'REBALANCE_MISSED' ? 10 : 0);

        if (evalState.completionPct < 100) {
          const learnKey = `${sub.id}:CONCEPT_LEARNING`;
          if (!protectedSubtopicKeys.has(learnKey)) {
            const chunks = splitLongDuration(sub.est_mins, maxSessionMins);
            chunks.forEach((mins, cIdx) => {
              queue.push({
                topicId: topic.id,
                subtopicId: sub.id,
                subject: topic.subject,
                title: `${topic.title} — ${sub.title}`,
                estMins: mins,
                taskType: 'CONCEPT_LEARNING',
                difficulty: sub.difficulty,
                priority: sub.priority,
                score: baseScore + 5 - cIdx * 0.1,
                partLabel: chunks.length > 1 ? `Part ${cIdx + 1}/${chunks.length}` : undefined,
              });
            });
          }
        }

        // Needs practice or unpracticed completed subtopic -> schedule QUESTION_PRACTICE separately.
        if (evalState.needsAttention || (evalState.completionPct >= 100 && evalState.attemptedCount < 5)) {
          const pracKey = `${sub.id}:QUESTION_PRACTICE`;
          if (!protectedSubtopicKeys.has(pracKey)) {
            queue.push({
              topicId: topic.id,
              subtopicId: sub.id,
              subject: topic.subject,
              title: `Practice: ${topic.title} — ${sub.title}`,
              estMins: Math.min(35, Math.max(15, sub.practice_target > 0 ? sub.practice_target * 1.5 : 20)),
              taskType: 'QUESTION_PRACTICE',
              difficulty: sub.difficulty,
              priority: evalState.needsAttention ? 'HIGH' : sub.priority,
              score: baseScore + (evalState.needsAttention ? 25 : -5),
            });
          }
        }
      }
      continue;
    }

    // Fallback: syllabus point without learning breakdown behaves as a standard topic block.
    const prog = computeTopicProgress(topic);
    if (prog.isStrictlyDone || protectedTopicOnlyIds.has(topic.id)) continue;
    const totalMins = Math.max(25, Math.round((topic.est_hours || 1) * 45));
    const chunks = splitLongDuration(totalMins, maxSessionMins);
    chunks.forEach((mins, cIdx) => {
      queue.push({
        topicId: topic.id,
        subtopicId: null,
        subject: topic.subject,
        title: topic.title,
        estMins: mins,
        taskType: 'CONCEPT_LEARNING',
        difficulty: 'MEDIUM',
        priority: (topic.is_high_yield ?? 0) === 1 ? 'HIGH' : 'MEDIUM',
        score: (topic.is_high_yield ?? 0) === 1 ? 25 : 10 - cIdx * 0.1,
        partLabel: chunks.length > 1 ? `Part ${cIdx + 1}/${chunks.length}` : undefined,
      });
    });
  }

  // Sort high-priority & weak units earlier; keep pull-ahead eager while avoiding same-day duplicates.
  queue.sort((a, b) => b.score - a.score || a.subject.localeCompare(b.subject));

  // Steps 6–11: Distribute across unlocked available days respecting dailyMinsBudget & interleaving.
  const endHorizon = safeStart + safeDays - 1;
  const generated: DbStudyBlockRow[] = [];
  let overflowCount = 0;
  let unscheduledMinutes = 0;
  let scheduledLearningCount = 0;
  let scheduledPracticeCount = 0;
  let scheduledRevisionCount = 0;
  let maxAssignedDay = safeStart;

  const candidateDays: number[] = [];
  for (let d = safeStart; d <= endHorizon; d++) {
    if (!lockedDaySet.has(d)) candidateDays.push(d);
  }
  if (candidateDays.length === 0) candidateDays.push(safeStart);

  const remainingItems = [...queue];
  const activeTopicBySubject = new Map<string, string>();
  const getWeekdayForDay = (dayIndex: number): number => {
    if (startDateIso && /^\d{4}-\d{2}-\d{2}$/.test(startDateIso)) {
      const iso = addDays(startDateIso as StudyDate, Math.max(0, dayIndex - safeStart));
      const [y, m, dt] = iso.split('-').map(Number);
      return new Date(y, m - 1, dt, 12, 0, 0).getDay();
    }
    return (1 + Math.max(0, dayIndex - 1)) % 7;
  };
  const seqOrder = (sequentialSubjectOrder ?? []).filter((sub) => sub !== 'Maths Hero');
  const getCurrentSeqSubject = (): string | null => {
    for (const sub of seqOrder) {
      if (remainingItems.some((it) => it.subject === sub)) return sub;
    }
    return remainingItems[0]?.subject ?? null;
  };
  const isSubjectAllowed = (sub: string, weekday: number, focusSub: string | null): boolean => {
    if (!weeklyStudyMode || weeklyStudyMode === 'ALL_DAILY') return true;
    if (weeklyStudyMode === 'SEQUENTIAL_SUBJECT') return focusSub === null || sub === focusSub;
    const allowed = subjectWeekdays?.[sub];
    if (!allowed) return true;
    return allowed.includes(weekday);
  };

  for (const day of candidateDays) {
    if (remainingItems.length === 0) break;
    const weekday = getWeekdayForDay(day);
    // Respect Weekly Revision & Mock Day (skip new chapters when user timetable is active)
    if (weeklyStudyMode && weekday === revisionWeekday) continue;
    const focusSub = weeklyStudyMode === 'SEQUENTIAL_SUBJECT' ? getCurrentSeqSubject() : null;
    let used = usedMinsByDay.get(day) ?? 0;
    const usedSubjectsToday = new Set<string>();
    for (const b of protectedBlocks) {
      if (b.status === 'PENDING' && b.day_index === day && (b.block_kind ?? 'STUDY') === 'STUDY') {
        usedSubjectsToday.add(b.subject);
      }
    }
    let scheduledAnyToday = false;
    let guard = 0;
    while (remainingItems.length > 0 && guard < 12) {
      guard++;
      const avail = safeBudget - used;
      if (avail < 15) break;

      // HARD RULE: strict max 1 active topic per subject per day; finish started topic before opening another in that subject!
      const isEligible = (it: SchedulableUnit, checkAvail: boolean) => {
        if (!isSubjectAllowed(it.subject, weekday, focusSub)) return false;
        if (checkAvail && it.estMins > avail) return false;
        if (usedSubjectsToday.has(it.subject)) return false;
        const lockedTopic = activeTopicBySubject.get(it.subject);
        if (lockedTopic && lockedTopic !== it.topicId) return false;
        return true;
      };

      let pickIdx = remainingItems.findIndex((it) => isEligible(it, true));
      if (pickIdx < 0 && used === 0) {
        pickIdx = remainingItems.findIndex((it) => isEligible(it, false));
      }
      if (pickIdx < 0) break;

      const item = remainingItems.splice(pickIdx, 1)[0];
      const titleWithPart = item.partLabel ? `${item.title} (${item.partLabel})` : item.title;
      generated.push({
        id: `adp_${workspaceId}_d${day}_${generated.length}_${nowMs}`,
        workspace_id: workspaceId,
        day_index: day,
        topic_id: item.topicId,
        subtopic_id: item.subtopicId,
        concept_id: null,
        task_type: item.taskType,
        title: titleWithPart,
        subject: item.subject,
        mins: Math.round(item.estMins),
        status: 'PENDING',
        completed_at: null,
        pushed_from_day: null,
        class_number: null,
        is_custom: 0,
        block_kind: 'STUDY',
        revision_step: null,
        is_locked: 0,
        is_manual_edit: 0,
        actual_mins: null,
      });

      used += Math.round(item.estMins);
      usedMinsByDay.set(day, used);
      usedSubjectsToday.add(item.subject);
      lastSubjectByDay.set(day, item.subject);
      scheduledAnyToday = true;
      const stillHasPartsForTopic = remainingItems.some((it) => it.topicId === item.topicId);
      if (stillHasPartsForTopic) {
        activeTopicBySubject.set(item.subject, item.topicId);
      } else {
        activeTopicBySubject.delete(item.subject);
      }
      if (day > maxAssignedDay) maxAssignedDay = day;
      if (item.taskType === 'QUESTION_PRACTICE') scheduledPracticeCount++;
      else scheduledLearningCount++;
    }
    if (scheduledAnyToday && enableDailyRecap && weekday !== revisionWeekday) {
      generated.push({
        id: `adp_recap_${workspaceId}_d${day}_${nowMs}`,
        workspace_id: workspaceId,
        day_index: day,
        topic_id: null,
        subtopic_id: null,
        concept_id: null,
        task_type: 'REVISION',
        title: '15m daily recap',
        subject: 'Daily Recap',
        mins: 15,
        status: 'PENDING',
        completed_at: null,
        pushed_from_day: null,
        class_number: null,
        is_custom: 0,
        block_kind: 'REVISION',
        revision_step: null,
        is_locked: 0,
        is_manual_edit: 0,
        actual_mins: null,
      });
      scheduledRevisionCount++;
    }
  }

  // Keep existing unlocked pending revisions (preventing deletion of revision history!).
  for (const b of wsBlocks) {
    if (
      !isProtectedBlock(b, lockedDaySet) &&
      b.status === 'PENDING' &&
      b.block_kind === 'REVISION'
    ) {
      generated.push(b);
      scheduledRevisionCount++;
      if (b.day_index > maxAssignedDay) maxAssignedDay = b.day_index;
    }
  }

  if (remainingItems.length > 0) {
    overflowCount = remainingItems.length;
    unscheduledMinutes = remainingItems.reduce((sum, it) => sum + Math.round(it.estMins), 0);
  }

  const warnings: string[] = [];
  if (overflowCount > 0) {
    warnings.push(
      `${overflowCount} learning task${overflowCount === 1 ? '' : 's'} (${unscheduledMinutes}m) exceed the ${safeDays}-day budget. Extend target days or increase daily minutes.`,
    );
  }
  if (lockedDays.length > 0) {
    warnings.push(`Skipped ${lockedDays.length} locked day${lockedDays.length === 1 ? '' : 's'}.`);
  }

  return {
    blocks: [...otherWsBlocks, ...protectedBlocks, ...generated].sort(
      (a, b) => a.day_index - b.day_index || (a.sort_order ?? 999) - (b.sort_order ?? 999),
    ),
    report: {
      scheduledLearningCount,
      scheduledPracticeCount,
      scheduledRevisionCount,
      preservedLockedCount,
      preservedDoneCount,
      preservedManualCount,
      overflowCount,
      unscheduledMinutes,
      endDay: maxAssignedDay,
      warnings,
    },
  };
}
