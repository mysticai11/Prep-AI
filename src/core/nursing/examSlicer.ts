// Pure TypeScript Test & Pre-Sem Unit Slicer engine (zero RN / Expo imports).
import { diffDays } from '../time/studyDate';
import type { StudyDate } from '../../types/schema';

export type ExamMilestoneKind =
  | 'CLASS_TEST'
  | 'SESSIONAL_1'
  | 'SESSIONAL_2'
  | 'PRE_SEM'
  | 'END_SEM';

export const MILESTONE_KIND_LABELS: Readonly<Record<ExamMilestoneKind, string>> = {
  CLASS_TEST: 'Class Test',
  SESSIONAL_1: 'Sessional 1',
  SESSIONAL_2: 'Sessional 2',
  PRE_SEM: 'Pre-Sem',
  END_SEM: 'End-Sem',
};

export interface MilestoneTopicRef {
  id: string;
  subject: string;
  title: string;
  estHours: number;
  isDone: boolean;
  doneSubtopics: number;
  totalSubtopics: number;
}

export interface MilestoneProgressSummary {
  totalUnits: number;
  doneUnits: number;
  doneSubtopics: number;
  totalSubtopics: number;
  remainingHours: number;
  readinessPct: number;
}

export interface PlannedMilestoneBlock {
  dayOffset: number; // 0 = today / startDay
  topicId: string | null;
  subject: string;
  title: string;
  mins: number;
  blockKind: 'STUDY' | 'REVISION';
}

export interface MilestoneStudyPlanResult {
  daysRemaining: number;
  requiredHours: number;
  availableHours: number;
  paceStatus: 'ON_TRACK' | 'TIGHT' | 'BEHIND';
  revisionDaysReserved: number;
  blocks: PlannedMilestoneBlock[];
}

export function computeMilestoneProgress(
  unitTopicIds: readonly string[],
  topics: readonly MilestoneTopicRef[],
): MilestoneProgressSummary {
  const byId = new Map<string, MilestoneTopicRef>();
  for (const tp of topics) byId.set(tp.id, tp);

  let totalUnits = 0;
  let doneUnits = 0;
  let doneSubtopics = 0;
  let totalSubtopics = 0;
  let remainingHours = 0;

  for (const id of unitTopicIds) {
    const tp = byId.get(id);
    if (!tp) continue;
    totalUnits += 1;
    if (tp.isDone) {
      doneUnits += 1;
    } else {
      remainingHours += Math.max(0.5, tp.estHours);
    }
    doneSubtopics += tp.doneSubtopics;
    totalSubtopics += tp.totalSubtopics;
  }

  const readinessPct =
    totalSubtopics > 0
      ? Math.round((doneSubtopics / totalSubtopics) * 100)
      : totalUnits > 0
        ? Math.round((doneUnits / totalUnits) * 100)
        : 0;

  return {
    totalUnits,
    doneUnits,
    doneSubtopics,
    totalSubtopics,
    remainingHours: Math.round(remainingHours * 10) / 10,
    readinessPct,
  };
}

/**
 * Builds a focused daily study spread covering ONLY the selected units for a Class Test /
 * Sessional / Pre-Sem / End-Sem exam, reserving final 1–2 days for targeted revision.
 */
export function buildMilestoneStudyPlan(input: {
  title: string;
  examDateIso: string;
  todayIso: string;
  selectedTopics: readonly MilestoneTopicRef[];
  dailyMinutes: number;
  reserveRevisionDays?: number;
}): MilestoneStudyPlanResult {
  const rawDays = diffDays(input.todayIso as StudyDate, input.examDateIso as StudyDate);
  const daysRemaining = Math.max(1, rawDays);
  const safeDailyMins = Math.max(30, Math.min(480, Math.round(input.dailyMinutes)));

  const pendingTopics = input.selectedTopics.filter((tp) => !tp.isDone);
  const requiredHours = Math.round(
    pendingTopics.reduce((sum, tp) => sum + Math.max(0.5, tp.estHours), 0) * 10,
  ) / 10;
  const availableHours = Math.round(((daysRemaining * safeDailyMins) / 60) * 10) / 10;

  const paceStatus: 'ON_TRACK' | 'TIGHT' | 'BEHIND' =
    pendingTopics.length === 0 || availableHours >= requiredHours * 1.15
      ? 'ON_TRACK'
      : availableHours >= requiredHours * 0.85
        ? 'TIGHT'
        : 'BEHIND';

  const revDays =
    daysRemaining >= 4
      ? Math.min(input.reserveRevisionDays ?? 2, 2)
      : daysRemaining >= 2
        ? 1
        : 0;
  const studyDays = Math.max(1, daysRemaining - revDays);

  const blocks: PlannedMilestoneBlock[] = [];

  // Distribute pending units across studyDays in order
  if (pendingTopics.length > 0) {
    const minsPerTopic = (tp: MilestoneTopicRef) =>
      Math.max(30, Math.min(180, Math.round(tp.estHours * 60)));

    let dayCursor = 0;
    let usedMinsInDay = 0;

    for (const tp of pendingTopics) {
      const m = minsPerTopic(tp);
      if (usedMinsInDay > 0 && usedMinsInDay + m > safeDailyMins && dayCursor + 1 < studyDays) {
        dayCursor += 1;
        usedMinsInDay = 0;
      }
      blocks.push({
        dayOffset: dayCursor,
        topicId: tp.id,
        subject: tp.subject,
        title: `${input.title}: ${tp.title}`,
        mins: m,
        blockKind: 'STUDY',
      });
      usedMinsInDay += m;
      if (usedMinsInDay >= safeDailyMins && dayCursor + 1 < studyDays) {
        dayCursor += 1;
        usedMinsInDay = 0;
      }
    }
  }

  // Reserve final revision day(s) covering unique subjects in this test
  if (revDays > 0 && input.selectedTopics.length > 0) {
    const uniqueSubjects = Array.from(new Set(input.selectedTopics.map((tp) => tp.subject)));
    for (let r = 0; r < revDays; r++) {
      const offset = daysRemaining - revDays + r;
      const perSubMins = Math.max(30, Math.min(90, Math.round(safeDailyMins / Math.max(1, uniqueSubjects.length))));
      for (const sub of uniqueSubjects) {
        blocks.push({
          dayOffset: offset,
          topicId: null,
          subject: sub,
          title: `${input.title} Revision — ${sub} PYQs & Key Diagrams`,
          mins: perSubMins,
          blockKind: 'REVISION',
        });
      }
    }
  }

  return {
    daysRemaining,
    requiredHours,
    availableHours,
    paceStatus,
    revisionDaysReserved: revDays,
    blocks,
  };
}

export interface MilestoneBlockLike {
  id: string;
  status: 'PENDING' | 'DONE';
}

/**
 * Returns pending block IDs belonging to a milestone (`ms_blk_<milestoneId>_`).
 * Completed (`DONE`) blocks are always preserved.
 */
export function findPendingMilestoneBlockIds<T extends MilestoneBlockLike>(
  allBlocks: readonly T[],
  milestoneId: string,
): string[] {
  const prefix = `ms_blk_${milestoneId}_`;
  return allBlocks
    .filter((b) => b.status === 'PENDING' && b.id.startsWith(prefix))
    .map((b) => b.id);
}

/**
 * J10: Removes only PENDING blocks belonging to `milestoneId`, preserving all DONE history.
 */
export function removePendingMilestoneBlocks<T extends MilestoneBlockLike>(
  allBlocks: readonly T[],
  milestoneId: string,
): { remaining: T[]; removedIds: string[] } {
  const removedIds = findPendingMilestoneBlockIds(allBlocks, milestoneId);
  if (removedIds.length === 0) return { remaining: [...allBlocks], removedIds: [] };
  const dropSet = new Set(removedIds);
  return {
    remaining: allBlocks.filter((b) => !dropSet.has(b.id)),
    removedIds,
  };
}

/**
 * I4: Replaces any existing PENDING blocks for `milestoneId` with `newBlocks`,
 * keeping all DONE blocks and unrelated sessions intact.
 */
export function replacePendingMilestoneBlocks<T extends MilestoneBlockLike>(
  allBlocks: readonly T[],
  milestoneId: string,
  newBlocks: readonly T[],
): { blocks: T[]; removedIds: string[] } {
  const { remaining, removedIds } = removePendingMilestoneBlocks(allBlocks, milestoneId);
  return {
    blocks: [...remaining, ...newBlocks],
    removedIds,
  };
}
