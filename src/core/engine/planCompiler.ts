import type {
  CanonicalTopic,
  DailyTask,
  ExamTopicBinding,
  MockInventoryBank,
  PlanDaySlot,
  StudyDate,
  SubjectSection,
  WorkspaceProfile,
} from '../../types/schema';
import { addDays, diffDays, enumerateDateRange, getDayOfWeek } from '../time/studyDate';

export interface MockPacingSummary {
  totalAvailableMocks: number;
  reserveFloor: number;
  usableFullMocks: number;
  scheduledFullMocks: number;
  consolidationSundays: number;
  summaryText: string;
}

export function computeMockInventorySummary(params: {
  inventory: MockInventoryBank;
  horizonDays: number;
  scheduledFullMocks: number;
  consolidationSundays: number;
}): MockPacingSummary {
  const { inventory, horizonDays, scheduledFullMocks, consolidationSundays } = params;
  const totalAvailableMocks = Object.values(inventory.platformCounts).reduce((a, b) => a + b, 0);
  const usableFullMocks = Math.max(1, totalAvailableMocks - inventory.reserveFloor);

  const summaryText =
    horizonDays <= 48
      ? `Fast sprint · ${scheduledFullMocks} of ${totalAvailableMocks} full mocks scheduled (5h/day suggested).`
      : horizonDays <= 66
      ? `60-day plan · ${scheduledFullMocks} of ${totalAvailableMocks} full mocks scheduled (${Math.max(0, totalAvailableMocks - scheduledFullMocks)} kept in reserve).`
      : `${horizonDays}-day stretch · ${scheduledFullMocks} full mocks + ${consolidationSundays} revision Sundays so you never run out of mocks early.`;

  return {
    totalAvailableMocks,
    reserveFloor: inventory.reserveFloor,
    usableFullMocks,
    scheduledFullMocks,
    consolidationSundays,
    summaryText,
  };
}

/**
 * Compiles a brand-new N-day plan OR rebases an existing plan from `rebaseFromDate`
 * forward without modifying any past (< rebaseFromDate) slots or already completed tasks.
 * Mastered canonical topics from other exams get compact 25m brush-ups instead of full first-pass blocks!
 */
export function compileOrRebasePlan(params: {
  profile: WorkspaceProfile;
  sections: SubjectSection[];
  bindings: ExamTopicBinding[];
  canonicalById: Record<string, CanonicalTopic>;
  existingSlots: PlanDaySlot[];
  existingTasks: DailyTask[];
  rebaseFromDate: StudyDate;
  targetDate: StudyDate;
}): {
  daySlots: PlanDaySlot[];
  tasks: DailyTask[];
  mockPacing: MockPacingSummary;
} {
  const {
    profile,
    sections,
    bindings,
    canonicalById,
    existingSlots,
    existingTasks,
    rebaseFromDate,
    targetDate,
  } = params;

  const keptSlots = existingSlots.filter((s) => s.date < rebaseFromDate);
  const keptTasks = existingTasks.filter(
    (t) => t.scheduledDate < rebaseFromDate || t.status === 'COMPLETED' || t.status === 'PARTIAL',
  );

  const alreadyScheduledTopicIds = new Set<string>();
  for (const t of keptTasks) {
    if (t.status === 'COMPLETED') {
      t.topicIds.forEach((id) => alreadyScheduledTopicIds.add(id));
    }
  }

  const dates = enumerateDateRange(rebaseFromDate, targetDate);
  const totalHorizonDays = Math.max(1, diffDays(profile.startDate, targetDate) + 1);

  const inventory: MockInventoryBank = profile.mockInventory ?? {
    platformCounts: { Testbook: 8, Anno: 3, Adda247: 6 },
    reserveFloor: 3,
  };
  const totalAvailable = Object.values(inventory.platformCounts).reduce((a, b) => a + b, 0);
  const usableMockCap = Math.max(1, totalAvailable - inventory.reserveFloor);

  // Build active topic queue (KEEP + SUPPLEMENT, sorted by PYQ yield descending)
  const queue = bindings
    .filter(
      (b) =>
        b.profileId === profile.id &&
        b.courseFilter !== 'SKIP' &&
        !alreadyScheduledTopicIds.has(b.canonicalTopicId),
    )
    .sort((a, b) => {
      const qa = a.pyqStats?.totalQuestions ?? 1;
      const qb = b.pyqStats?.totalQuestions ?? 1;
      return qb - qa;
    });

  let queueIdx = 0;
  let fullMockCount = 0;
  let consolidationSundayCount = 0;
  let taskCounter = 0;
  const newSlots: PlanDaySlot[] = [];
  const newTasks: DailyTask[] = [];
  const sectionById = Object.fromEntries(sections.map((s) => [s.id, s]));

  // Decide which Sundays are Full Mocks vs Consolidation Sundays (Mock-Inventory Pacing Guard)
  const sundays = dates.filter((d) => getDayOfWeek(d) === 0 && diffDays(d, targetDate) >= 3);
  const sundayStride = sundays.length > usableMockCap ? Math.ceil(sundays.length / usableMockCap) : 1;

  let sundayIdx = 0;
  for (let i = 0; i < dates.length; i++) {
    const date = dates[i];
    const dow = getDayOfWeek(date);
    const daysToEnd = diffDays(date, targetDate);
    const weekNumber = Math.max(1, Math.floor(diffDays(profile.startDate, date) / 7) + 1);
    const isPeak = Boolean(profile.peakStartDate && date >= profile.peakStartDate);
    const targetMinutes = profile.isMaintenanceMode
      ? profile.dailyMinutes.maintenance
      : isPeak
      ? profile.dailyMinutes.peak
      : profile.dailyMinutes.floor;

    if (daysToEnd < 3) {
      newSlots.push({
        date,
        profileId: profile.id,
        weekNumber,
        slotKind: 'TAPER_DAY',
        targetMinutes: 120,
        notes: 'Light revision only: formulas, shortcuts, key facts, and full sleep.',
      });
      newTasks.push({
        id: `rebase_${profile.id}_${date}_taper`,
        profileId: profile.id,
        scheduledDate: date,
        kind: 'REVISION_137',
        topicIds: [],
        title: 'Light formula & fact-sheet review',
        detail: 'No new topics during the final 3-day taper.',
        plannedMinutes: 90,
        loggedMinutes: 0,
        status: 'PENDING',
        isAnchored: false,
        isCatchUp: false,
      });
      continue;
    }

    if (dow === 0) {
      const assignFullMock = sundayIdx % sundayStride === 0 && fullMockCount < usableMockCap;
      sundayIdx++;
      if (assignFullMock) {
        fullMockCount++;
        newSlots.push({
          date,
          profileId: profile.id,
          weekNumber,
          slotKind: 'SUNDAY_MOCK',
          targetMinutes: 180,
          isGateCheckDay: weekNumber === 4,
          notes: `Full Mock #${fullMockCount} (80m OMR + 80m error review)`,
        });
        newTasks.push({
          id: `rebase_${profile.id}_${date}_mock_${fullMockCount}`,
          profileId: profile.id,
          scheduledDate: date,
          kind: 'FULL_MOCK',
          topicIds: [],
          title: `Full Mock #${fullMockCount} (${profile.examSpec?.durationMinutes ?? 80}m OMR)`,
          detail: 'Fill bubbles section-by-section, then log wrong answers into Mistake Practice.',
          plannedMinutes: profile.examSpec?.durationMinutes ?? 80,
          loggedMinutes: 0,
          status: 'PENDING',
          isAnchored: true,
          isCatchUp: false,
        });
      } else {
        consolidationSundayCount++;
        newSlots.push({
          date,
          profileId: profile.id,
          weekNumber,
          slotKind: 'CONSOLIDATION_SUNDAY',
          targetMinutes: 150,
          notes: 'Sectional speed drills & full week consolidation (saves full mocks in reserve).',
        });
        newTasks.push({
          id: `rebase_${profile.id}_${date}_consol`,
          profileId: profile.id,
          scheduledDate: date,
          kind: 'SPEED_SECTIONAL',
          topicIds: [],
          title: 'Timed sectional consolidation & review',
          detail: 'Preserves full-length mocks for peak weeks while keeping Sunday rhythm.',
          plannedMinutes: 90,
          loggedMinutes: 0,
          status: 'PENDING',
          isAnchored: true,
          isCatchUp: false,
        });
      }
      continue;
    }

    if (dow === 6) {
      newSlots.push({
        date,
        profileId: profile.id,
        weekNumber,
        slotKind: 'SATURDAY_RETEST',
        targetMinutes,
        notes: 'Closed-book Mistake Practice (solve twice without looking to clear).',
      });
      newTasks.push({
        id: `rebase_${profile.id}_${date}_retest`,
        profileId: profile.id,
        scheduledDate: date,
        kind: 'BLIND_RETEST',
        topicIds: [],
        title: 'Mistake Practice (closed-book retest)',
        detail: 'Clear items only after 2 consecutive blind solves.',
        plannedMinutes: 45,
        loggedMinutes: 0,
        status: 'PENDING',
        isAnchored: true,
        isCatchUp: false,
      });
      continue;
    }

    // Weekday study day: assign next topics with Cross-Exam Mastery Carryover
    newSlots.push({
      date,
      profileId: profile.id,
      weekNumber,
      slotKind: 'STUDY_DAY',
      targetMinutes,
    });

    let filledMinutes = 0;
    const weekdayCap = targetMinutes - 40; // Reserve 40m for daily words/typing
    while (queueIdx < queue.length && filledMinutes < weekdayCap) {
      const binding = queue[queueIdx++];
      const canonical = canonicalById[binding.canonicalTopicId];
      if (!canonical) continue;

      const isAlreadyMastered =
        canonical.status === 'MASTERED' || canonical.status === 'FIRST_PASS_DONE';
      const planned = isAlreadyMastered
        ? 25 // Cross-Exam Carryover brush-up instead of full first-pass!
        : Math.min(90, Math.max(35, binding.estimatedMinutes));

      const sec = sectionById[binding.sectionId];
      newTasks.push({
        id: `rebase_${profile.id}_${date}_t_${++taskCounter}`,
        profileId: profile.id,
        scheduledDate: date,
        sectionId: binding.sectionId,
        topicIds: [binding.canonicalTopicId],
        kind: 'STUDY_TOPIC',
        title: isAlreadyMastered ? `Quick brush-up: ${canonical.title}` : canonical.title,
        detail: isAlreadyMastered
          ? 'Already completed in another exam — short 25m quiz & recall refresh.'
          : canonical.subtopics.join(', '),
        resourceLabel: binding.resources[0]?.title,
        resourceUrl: binding.resources[0]?.url,
        plannedMinutes: planned,
        loggedMinutes: 0,
        status: 'PENDING',
        isAnchored: false,
        isCatchUp: false,
      });
      filledMinutes += planned;
    }

    if (dow === 3 || dow === 5) {
      newTasks.push({
        id: `rebase_${profile.id}_${date}_sec`,
        profileId: profile.id,
        scheduledDate: date,
        kind: 'SPEED_SECTIONAL',
        topicIds: [],
        title: dow === 3 ? 'Mid-week 20m speed sectional' : 'Friday 20m speed drill',
        detail: 'Timed sectional on PracticeMock or Testbook.',
        plannedMinutes: 20,
        loggedMinutes: 0,
        status: 'PENDING',
        isAnchored: false,
        isCatchUp: false,
      });
    }
  }

  return {
    daySlots: [...keptSlots, ...newSlots],
    tasks: [...keptTasks, ...newTasks],
    mockPacing: computeMockInventorySummary({
      inventory,
      horizonDays: totalHorizonDays,
      scheduledFullMocks: fullMockCount,
      consolidationSundays: consolidationSundayCount,
    }),
  };
}

export function stretchOrCompressPlan(params: {
  profile: WorkspaceProfile;
  horizonDays: 45 | 60 | 90 | 120;
  sections: SubjectSection[];
  bindings: ExamTopicBinding[];
  canonicalById: Record<string, CanonicalTopic>;
  existingSlots: PlanDaySlot[];
  existingTasks: DailyTask[];
  today: StudyDate;
}) {
  const newTargetDate = addDays(params.profile.startDate, params.horizonDays - 1);
  const rebaseFrom = params.today > params.profile.startDate ? params.today : params.profile.startDate;
  return {
    newTargetDate,
    ...compileOrRebasePlan({
      profile: { ...params.profile, horizonDays: params.horizonDays, targetDate: newTargetDate },
      sections: params.sections,
      bindings: params.bindings,
      canonicalById: params.canonicalById,
      existingSlots: params.existingSlots,
      existingTasks: params.existingTasks,
      rebaseFromDate: rebaseFrom,
      targetDate: newTargetDate,
    }),
  };
}

export function computeCrossExamReadiness(
  profileId: string,
  bindings: ExamTopicBinding[],
  canonicalById: Record<string, CanonicalTopic>,
): { readinessPct: number; masteredCount: number; totalKeepCount: number } {
  const keep = bindings.filter((b) => b.profileId === profileId && b.courseFilter !== 'SKIP');
  if (keep.length === 0) return { readinessPct: 0, masteredCount: 0, totalKeepCount: 0 };

  let weightedDone = 0;
  let masteredCount = 0;
  for (const b of keep) {
    const c = canonicalById[b.canonicalTopicId];
    if (!c) continue;
    if (c.status === 'MASTERED') {
      weightedDone += 1;
      masteredCount++;
    } else if (c.status === 'FIRST_PASS_DONE') {
      weightedDone += 0.75;
      masteredCount++;
    } else if (c.status === 'IN_PROGRESS') {
      weightedDone += 0.35;
    }
  }
  return {
    readinessPct: Math.round((weightedDone / keep.length) * 100),
    masteredCount,
    totalKeepCount: keep.length,
  };
}
