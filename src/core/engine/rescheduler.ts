import type {
  DailyTask,
  ExamTopicBinding,
  PlanDaySlot,
  StudyDate,
  WorkspaceProfile,
} from '../../types/schema';
import { addDays, getDayOfWeek } from '../time/studyDate';

const NON_BACKLOG_KINDS = new Set<DailyTask['kind']>(['TYPING_DRILL', 'VOCAB_IDIOM']);

export interface MissedTaskReport {
  missedTasks: DailyTask[];
  missedDates: StudyDate[];
  totalRemainingMinutes: number;
  canSafelyAbsorb: boolean;
}

export function detectMissedTasks(
  tasks: DailyTask[],
  bindingsByTopicId: Record<string, ExamTopicBinding>,
  today: StudyDate,
): MissedTaskReport {
  const missedTasks = tasks.filter((t) => {
    if (t.scheduledDate >= today) return false;
    if (t.status !== 'PENDING' && t.status !== 'PARTIAL') return false;
    if (NON_BACKLOG_KINDS.has(t.kind)) return false;
    if (
      t.topicIds.length > 0 &&
      t.topicIds.every((id) => bindingsByTopicId[id]?.courseFilter === 'SKIP')
    ) {
      return false;
    }
    const remaining = Math.max(0, t.plannedMinutes - t.loggedMinutes);
    return remaining >= 10;
  });

  const totalRemainingMinutes = missedTasks.reduce(
    (sum, t) => sum + Math.max(0, t.plannedMinutes - t.loggedMinutes),
    0,
  );
  const missedDates = Array.from(new Set(missedTasks.map((t) => t.scheduledDate))).sort();

  // Safe absorb budget: 3 weekday slots * 45m + 1 Saturday 60m buffer = 195m max
  return {
    missedTasks,
    missedDates,
    totalRemainingMinutes,
    canSafelyAbsorb: totalRemainingMinutes <= 195,
  };
}

export function absorbMissedTasks(params: {
  allTasks: DailyTask[];
  daySlots: Record<StudyDate, PlanDaySlot>;
  bindingsByTopicId: Record<string, ExamTopicBinding>;
  profile: WorkspaceProfile;
  today: StudyDate;
  batchId: string;
}): { updatedTasks: DailyTask[]; overflowMinutes: number; addedBlocks: number } {
  const { allTasks, daySlots, bindingsByTopicId, profile, today, batchId } = params;
  const report = detectMissedTasks(allTasks, bindingsByTopicId, today);
  if (report.missedTasks.length === 0) {
    return { updatedTasks: allTasks, overflowMinutes: 0, addedBlocks: 0 };
  }

  const candidateBuckets: Array<{ date: StudyDate; availableExtra: number }> = [];
  for (let offset = 0; offset <= 6; offset++) {
    const d = addDays(today, offset);
    const dow = getDayOfWeek(d);
    const slot = daySlots[d];
    if (dow === 0 || slot?.slotKind === 'SUNDAY_MOCK') continue;

    const existingMinutes = allTasks
      .filter((t) => t.scheduledDate === d && t.status !== 'RESCHEDULED' && t.status !== 'SKIPPED')
      .reduce((s, t) => s + Math.max(0, t.plannedMinutes - t.loggedMinutes), 0);

    const existingCatchUp = allTasks
      .filter((t) => t.scheduledDate === d && t.isCatchUp && t.status === 'PENDING')
      .reduce((s, t) => s + t.plannedMinutes, 0);

    const baseCap = dow === 6 ? 60 : profile.dailyMinutes.maxCatchUpExtra;
    const hardDayCeiling = profile.dailyMinutes.peak + 30;
    const roomByExtraCap = Math.max(0, baseCap - existingCatchUp);
    const roomByHardCeiling = Math.max(0, hardDayCeiling - existingMinutes);
    const availableExtra = Math.min(roomByExtraCap, roomByHardCeiling);

    if (availableExtra >= 1) {
      candidateBuckets.push({ date: d, availableExtra });
    }
  }

  // Highest exam-frequency topics get absorbed first
  const prioritized = [...report.missedTasks].sort((a, b) => {
    const yieldA = a.topicIds.reduce(
      (s, id) => s + (bindingsByTopicId[id]?.pyqStats?.totalQuestions ?? 1),
      0,
    );
    const yieldB = b.topicIds.reduce(
      (s, id) => s + (bindingsByTopicId[id]?.pyqStats?.totalQuestions ?? 1),
      0,
    );
    return yieldB - yieldA;
  });

  const missedIds = new Set(report.missedTasks.map((t) => t.id));
  const nextTasks: DailyTask[] = allTasks.map((t) =>
    missedIds.has(t.id) ? { ...t, status: 'RESCHEDULED', rescheduleBatchId: batchId } : t,
  );

  let overflowMinutes = 0;
  let chunkCounter = 0;

  for (const missed of prioritized) {
    const rawRem = Math.max(0, missed.plannedMinutes - missed.loggedMinutes);
    // Compress already-missed catch-up blocks by 25% so debt cannot compound endlessly
    let remainingToPlace = missed.isCatchUp ? Math.max(15, Math.round(rawRem * 0.75)) : rawRem;

    for (const bucket of candidateBuckets) {
      if (remainingToPlace <= 0) break;
      if (bucket.availableExtra <= 0) continue;

      const slice = Math.min(remainingToPlace, bucket.availableExtra);
      bucket.availableExtra -= slice;
      remainingToPlace -= slice;

      nextTasks.push({
        id: `catchup_${batchId}_${++chunkCounter}`,
        profileId: profile.id,
        scheduledDate: bucket.date,
        sectionId: missed.sectionId,
        topicIds: missed.topicIds,
        kind: 'CATCH_UP_BLOCK',
        title: `Catch-up: ${missed.title.replace(/^Catch-up:\s*/i, '')}`,
        detail: missed.detail,
        resourceLabel: missed.resourceLabel,
        resourceUrl: missed.resourceUrl,
        plannedMinutes: slice,
        loggedMinutes: 0,
        status: 'PENDING',
        isAnchored: false,
        isCatchUp: true,
        originTaskId: missed.originTaskId ?? missed.id,
        rescheduleBatchId: batchId,
      });
    }
    overflowMinutes += remainingToPlace;
  }

  return { updatedTasks: nextTasks, overflowMinutes, addedBlocks: chunkCounter };
}

export function rippleMissedTasks(params: {
  allTasks: DailyTask[];
  daySlots: PlanDaySlot[];
  today: StudyDate;
}): { updatedTasks: DailyTask[]; droppedPastHorizonCount: number; shiftedTaskCount: number } {
  const { allTasks, daySlots, today } = params;
  const sortedSlots = [...daySlots].sort((a, b) => a.date.localeCompare(b.date));

  const missedUnanchoredDates = Array.from(
    new Set(
      allTasks
        .filter(
          (t) =>
            t.scheduledDate < today &&
            (t.status === 'PENDING' || t.status === 'PARTIAL') &&
            !t.isAnchored &&
            !NON_BACKLOG_KINDS.has(t.kind),
        )
        .map((t) => t.scheduledDate),
    ),
  ).sort();

  if (missedUnanchoredDates.length === 0) {
    return { updatedTasks: allTasks, droppedPastHorizonCount: 0, shiftedTaskCount: 0 };
  }

  const earliestMissed = missedUnanchoredDates[0];

  const isEligible = (s: PlanDaySlot) =>
    s.slotKind === 'STUDY_DAY' || s.slotKind === 'TAPER_DAY' || s.slotKind === 'PRE_START';

  const movableSlotsFromMissed = sortedSlots.filter((s) => s.date >= earliestMissed && isEligible(s));
  const targetEligibleSlots = sortedSlots.filter((s) => s.date >= today && isEligible(s));

  const payloadQueue: DailyTask[][] = [];
  const movableTaskIds = new Set<string>();

  for (const slot of movableSlotsFromMissed) {
    const dayPayload = allTasks.filter(
      (t) =>
        t.scheduledDate === slot.date &&
        !t.isAnchored &&
        (t.status === 'PENDING' || t.status === 'PARTIAL') &&
        !NON_BACKLOG_KINDS.has(t.kind),
    );
    if (dayPayload.length === 0) continue;

    // Pure taper filler days at the very end yield gracefully to core study days
    const isPureTaperFiller =
      slot.slotKind === 'TAPER_DAY' && dayPayload.every((t) => t.kind === 'REVISION_137');
    if (!isPureTaperFiller) {
      payloadQueue.push(dayPayload);
      dayPayload.forEach((t) => movableTaskIds.add(t.id));
    }
  }

  const reassignedMap = new Map<string, StudyDate>();
  let droppedPastHorizonCount = 0;

  payloadQueue.forEach((payload, idx) => {
    const destSlot = targetEligibleSlots[idx];
    if (destSlot) {
      payload.forEach((t) => reassignedMap.set(t.id, destSlot.date));
    } else {
      const fallback = targetEligibleSlots[targetEligibleSlots.length - 1];
      if (fallback) {
        payload.forEach((t) => reassignedMap.set(t.id, fallback.date));
      }
      droppedPastHorizonCount += payload.length;
    }
  });

  let shiftedTaskCount = 0;
  const updatedTasks = allTasks.map((t) => {
    const nextDate = reassignedMap.get(t.id);
    if (movableTaskIds.has(t.id) && nextDate) {
      if (nextDate !== t.scheduledDate) shiftedTaskCount++;
      return { ...t, scheduledDate: nextDate };
    }
    return t;
  });

  return { updatedTasks, droppedPastHorizonCount, shiftedTaskCount };
}

/**
 * Proactive "Short Day (2h)" relief: keeps highest-priority tasks fitting within
 * targetMinutes on `today` and shifts remaining unstarted tasks to tomorrow cleanly.
 */
export function applyShortDayThrottle(params: {
  allTasks: DailyTask[];
  today: StudyDate;
  targetMinutes?: number;
}): { updatedTasks: DailyTask[]; deferredCount: number } {
  const { allTasks, today, targetMinutes = 120 } = params;
  const tomorrow = addDays(today, 1);

  const todayPending = allTasks
    .filter((t) => t.scheduledDate === today && t.status === 'PENDING' && !t.isAnchored)
    .sort((a, b) => {
      const priority = (k: DailyTask['kind']) =>
        k === 'REVISION_137' ? 0 : k === 'PC_COMBO_BLOCK' ? 1 : k === 'STUDY_TOPIC' ? 2 : 3;
      return priority(a.kind) - priority(b.kind);
    });

  let used = allTasks
    .filter((t) => t.scheduledDate === today && (t.status === 'COMPLETED' || t.status === 'PARTIAL'))
    .reduce((s, t) => s + Math.max(t.loggedMinutes, t.status === 'COMPLETED' ? t.plannedMinutes : 0), 0);

  const deferIds = new Set<string>();
  for (const task of todayPending) {
    if (used + task.plannedMinutes <= targetMinutes || used === 0) {
      used += task.plannedMinutes;
    } else {
      deferIds.add(task.id);
    }
  }

  const updatedTasks = allTasks.map((t) =>
    deferIds.has(t.id) ? { ...t, scheduledDate: tomorrow } : t,
  );

  return { updatedTasks, deferredCount: deferIds.size };
}
