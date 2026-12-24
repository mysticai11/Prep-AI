import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  type Card,
  type Grade,
} from 'ts-fsrs';
import type {
  ExamTopicBinding,
  MistakeEntry,
  RecallGrade,
  RevisionCheckpoint,
  StudyDate,
  VocabCard,
  WorkspaceMode,
} from '../../types/schema';
import { addDays } from '../time/studyDate';

const params = generatorParameters({
  request_retention: 0.92,
  enable_fuzz: false,
});

const scheduler = fsrs(params);

export function createNewFsrsCard(nowMs: number = Date.now()): Card {
  return createEmptyCard(new Date(nowMs));
}

export function getCardRetrievability(card: Card, nowMs: number = Date.now()): number {
  const r = scheduler.get_retrievability(card, new Date(nowMs), false);
  return typeof r === 'number' && Number.isFinite(r) ? r : 1;
}

/**
 * Schedules fixed macro topic checkpoints (1-3-7 days, plus D+21 in Open Mastery).
 * Resetting a topic clears older pending rows so duplicates never pile up.
 */
export function schedule137Checkpoints(paramsInput: {
  existing: RevisionCheckpoint[];
  profileId: string;
  canonicalTopicId: string;
  sectionId: string;
  completedDate: StudyDate;
  mode: WorkspaceMode;
}): RevisionCheckpoint[] {
  const { existing, profileId, canonicalTopicId, sectionId, completedDate, mode } = paramsInput;
  const intervals = mode === 'OPEN_MASTERY' ? [1, 3, 7, 21] : [1, 3, 7];

  const cleaned = existing.filter(
    (r) => !(r.canonicalTopicId === canonicalTopicId && r.status === 'PENDING'),
  );
  const created: RevisionCheckpoint[] = intervals.map((days, idx) => ({
    id: `rev_${canonicalTopicId}_${completedDate}_${days}`,
    profileId,
    canonicalTopicId,
    sectionId,
    stageIndex: idx,
    intervalDays: days,
    dueDate: addDays(completedDate, days),
    status: 'PENDING',
  }));
  return [...cleaned, ...created];
}

/**
 * Grades a 1-3-7 memory check. If the user marks "Forgot" (FRAGILE),
 * injects an extra review in +2 days.
 */
export function completeRevisionWithGrade(paramsInput: {
  existing: RevisionCheckpoint[];
  checkpointId: string;
  grade: RecallGrade;
  today: StudyDate;
}): RevisionCheckpoint[] {
  const { existing, checkpointId, grade, today } = paramsInput;
  const target = existing.find((r) => r.id === checkpointId);
  if (!target) return existing;

  const updated = existing.map((r) =>
    r.id === checkpointId ? { ...r, status: 'DONE' as const, completedDate: today } : r,
  );

  if (grade === 'FRAGILE') {
    updated.push({
      id: `rev_rescue_${target.canonicalTopicId}_${today}`,
      profileId: target.profileId,
      canonicalTopicId: target.canonicalTopicId,
      sectionId: target.sectionId,
      stageIndex: target.stageIndex,
      intervalDays: 2,
      dueDate: addDays(today, 2),
      status: 'PENDING',
    });
  }
  return updated;
}

/**
 * Deduplicates overdue checkpoints: if both Day 1 and Day 3 for the same topic
 * are due today, shows only the highest stage so your morning strip stays calm.
 */
export function getDueCheckpointsForToday(
  items: RevisionCheckpoint[],
  today: StudyDate,
): RevisionCheckpoint[] {
  const bestByTopic = new Map<string, RevisionCheckpoint>();
  for (const item of items) {
    if (item.status !== 'PENDING' || item.dueDate > today) continue;
    const prev = bestByTopic.get(item.canonicalTopicId);
    if (!prev || item.stageIndex > prev.stageIndex) {
      bestByTopic.set(item.canonicalTopicId, item);
    }
  }
  return Array.from(bestByTopic.values());
}

/**
 * Dual-Loop FSRS Review: updates FSRS-6 card state.
 * In Saturday Mistake Practice (closed-book mode), Good/Easy increments
 * `saturdayStreak` (0 -> 1 -> 2 = CLEARED); Again/Hard resets to 0.
 */
export function gradeMistakeReview(paramsInput: {
  entry: MistakeEntry;
  rating: Grade;
  isSaturdayBlindMode: boolean;
  today: StudyDate;
  nowMs?: number;
}): MistakeEntry {
  const { entry, rating, isSaturdayBlindMode, today, nowMs = Date.now() } = paramsInput;
  const result = scheduler.next(entry.fsrsCard, new Date(nowMs), rating);

  let nextStreak: 0 | 1 | 2 = entry.saturdayStreak;
  let nextStatus: MistakeEntry['status'] = entry.status;

  if (isSaturdayBlindMode) {
    if (rating === Rating.Good || rating === Rating.Easy) {
      nextStreak = Math.min(2, entry.saturdayStreak + 1) as 0 | 1 | 2;
      if (nextStreak >= 2) {
        nextStatus = 'CLEARED';
      }
    } else {
      nextStreak = 0;
      nextStatus = 'ACTIVE';
    }
  } else if (rating === Rating.Again) {
    nextStreak = 0;
    nextStatus = 'ACTIVE';
  }

  return {
    ...entry,
    fsrsCard: result.card,
    saturdayStreak: nextStreak,
    status: nextStatus,
    lastRetestedDate: today,
  };
}

export function gradeVocabReview(
  card: VocabCard,
  rating: Grade,
  nowMs: number = Date.now(),
): VocabCard {
  const result = scheduler.next(card.fsrsCard, new Date(nowMs), rating);
  return { ...card, fsrsCard: result.card };
}

export function getSaturdayBossGauntlet(
  mistakes: MistakeEntry[],
  bindingsByTopicId: Record<string, ExamTopicBinding>,
  nowMs: number = Date.now(),
): MistakeEntry[] {
  return mistakes
    .filter((m) => m.status === 'ACTIVE')
    .sort((a, b) => {
      const ra = getCardRetrievability(a.fsrsCard, nowMs);
      const rb = getCardRetrievability(b.fsrsCard, nowMs);
      const yieldA = (a.canonicalTopicId && bindingsByTopicId[a.canonicalTopicId]?.pyqStats?.totalQuestions) || 1;
      const yieldB = (b.canonicalTopicId && bindingsByTopicId[b.canonicalTopicId]?.pyqStats?.totalQuestions) || 1;
      // Lower retrievability + higher PYQ yield surfaces first
      return ra / Math.sqrt(yieldA) - rb / Math.sqrt(yieldB);
    });
}
