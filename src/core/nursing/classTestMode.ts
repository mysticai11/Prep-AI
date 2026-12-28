// Pure TypeScript Nursing Class Test Mode engine (zero RN / Expo imports).
// Zero SQLite migration: tags Class Test blocks cleanly via `ctm_<milestoneId>_` ID prefix.
import type { DbStudyBlockRow } from '../../db/repository';
import type { ActiveClassTestMode } from '../onboarding/onboardingGuard';
import { diffDays } from '../time/studyDate';
import type { StudyDate } from '../../types/schema';
import { buildMilestoneStudyPlan, type MilestoneTopicRef } from './examSlicer';

export const CLASS_TEST_BLOCK_PREFIX = 'ctm_';

/**
 * Exact prefix matcher so Class Test blocks stay cleanly separated from main-plan blocks.
 */
export function isClassTestBlock(
  block: { id: string },
  milestoneId?: string | null,
): boolean {
  if (milestoneId) {
    return block.id.startsWith(`${CLASS_TEST_BLOCK_PREFIX}${milestoneId}_`);
  }
  return block.id.startsWith(CLASS_TEST_BLOCK_PREFIX);
}

/**
 * Days from today until testDate (`0` = today, negative = ended).
 */
export function getClassTestDaysUntil(testDate: string, todayIso: string): number {
  return diffDays(todayIso as StudyDate, testDate as StudyDate);
}

/**
 * True strictly on the morning after `testDate` (`todayIso > testDate`).
 */
export function isClassTestEndedPromptDue(
  activeMode: ActiveClassTestMode | null | undefined,
  todayIso: string,
): boolean {
  if (!activeMode) return false;
  return todayIso > activeMode.testDate;
}

export interface BuildClassTestBlocksParams {
  workspaceId: string;
  milestoneId: string;
  title: string;
  testDate: string;
  todayIso: string;
  todayDayIndex: number;
  dailyMinutes: number;
  selectedTopics: readonly MilestoneTopicRef[];
  nowStamp?: number;
}

export interface BuildClassTestBlocksResult {
  blocks: DbStudyBlockRow[];
  daysUntilTest: number;
  revisionDaysReserved: number;
  warning: string | null;
}

/**
 * Builds calm, separate Class Test blocks spread strictly before `testDate`
 * (reserving the last day before the test for light revision when `>= 3` days remain).
 * If the test is today or tomorrow (`<= 1` day left), puts all units on Today with a calm warning.
 */
export function buildClassTestPlanBlocks(
  params: BuildClassTestBlocksParams,
): BuildClassTestBlocksResult {
  const {
    workspaceId,
    milestoneId,
    title,
    testDate,
    todayIso,
    dailyMinutes,
    selectedTopics,
    nowStamp = Date.now(),
  } = params;
  const startDay = Math.max(1, Math.floor(params.todayDayIndex));
  const daysUntilTest = getClassTestDaysUntil(testDate, todayIso);
  const safeDailyMins = Math.max(45, Math.min(480, Math.round(dailyMinutes)));

  // If test is today or tomorrow, keep everything on Today with a calm warning.
  if (daysUntilTest <= 1) {
    const pending = selectedTopics.filter((tp) => !tp.isDone);
    const items = pending.length > 0 ? pending : selectedTopics;
    const blocks: DbStudyBlockRow[] = items.map((tp, idx) => ({
      id: `${CLASS_TEST_BLOCK_PREFIX}${milestoneId}_d${startDay}_${idx + 1}_${nowStamp}`,
      workspace_id: workspaceId,
      day_index: startDay,
      topic_id: tp.id,
      title: `${title}: ${tp.title}`,
      subject: tp.subject,
      mins: Math.max(30, Math.min(90, Math.round(tp.estHours * 45))),
      status: 'PENDING',
      completed_at: null,
      pushed_from_day: null,
      class_number: null,
      is_custom: 0,
      block_kind: pending.length > 0 ? 'STUDY' : 'REVISION',
      revision_step: null,
      track_kind: 'PRIMARY',
    }));
    return {
      blocks,
      daysUntilTest,
      revisionDaysReserved: 0,
      warning: 'Test is today or tomorrow — selected units placed on Today.',
    };
  }

  // Spread across days strictly BEFORE testDate (dayOffset 0..daysUntilTest-1 -> today .. testDate - 1)
  const reserveRev = daysUntilTest >= 3 ? 1 : 0;
  const plan = buildMilestoneStudyPlan({
    title,
    examDateIso: testDate,
    todayIso,
    selectedTopics,
    dailyMinutes: safeDailyMins,
    reserveRevisionDays: reserveRev,
  });

  // When reserveRev === 0 on 2-day tests, examSlicer still reserves 1 day internally -> keep study blocks on Days 0..1.
  const blocks: DbStudyBlockRow[] = plan.blocks
    .filter((pb) => reserveRev > 0 || pb.blockKind === 'STUDY')
    .map((pb, idx) => {
      const dayIndex = startDay + Math.max(0, Math.min(daysUntilTest - 1, pb.dayOffset));
      return {
        id: `${CLASS_TEST_BLOCK_PREFIX}${milestoneId}_d${dayIndex}_${idx + 1}_${nowStamp}`,
        workspace_id: workspaceId,
        day_index: dayIndex,
        topic_id: pb.topicId,
        title: pb.title,
        subject: pb.subject,
        mins: Math.max(20, Math.min(120, Math.round(pb.mins))),
        status: 'PENDING',
        completed_at: null,
        pushed_from_day: null,
        class_number: null,
        is_custom: 0,
        block_kind: pb.blockKind,
        revision_step: null,
        track_kind: 'PRIMARY',
      };
    });

  return {
    blocks,
    daysUntilTest,
    revisionDaysReserved: reserveRev,
    warning: null,
  };
}

export interface ResumeClassTestParams {
  existingBlocks: readonly DbStudyBlockRow[];
  activeMode: ActiveClassTestMode;
  todayIso: string;
  lockedDays?: readonly number[];
  doneTopicIds?: ReadonlySet<string>;
  convertDoneToRevision?: boolean;
  cancelNoShift?: boolean;
}

export interface ResumeClassTestResult {
  blocks: DbStudyBlockRow[];
  pausedDays: number;
  droppedPendingTestBlocks: number;
  shiftedMainBlocks: number;
  convertedToRevision: number;
  skippedDone: number;
}

function advancePastLockedDays(dayIndex: number, lockedSet: ReadonlySet<number>): number {
  let d = Math.max(1, dayIndex);
  let guard = 0;
  while (lockedSet.has(d) && guard < 365) {
    d += 1;
    guard += 1;
  }
  return d;
}

/**
 * Cleanly ends Class Test Mode and resumes the main semester plan with zero overdue pile-up:
 * - Preserves ALL DONE blocks (both main-plan and Class Test history).
 * - Drops remaining PENDING `ctm_<milestoneId>_` blocks.
 * - If `cancelNoShift` is true, unpauses main plan without shifting any day.
 * - Otherwise shifts pending main-plan blocks (`day_index >= pausedFromDayIndex`) forward by
 *   exact `pausedDays` (skipping `lockedDays`), converting or skipping topics finished during the test.
 */
export function resumeMainPlanAfterClassTest(
  params: ResumeClassTestParams,
): ResumeClassTestResult {
  const {
    existingBlocks,
    activeMode,
    todayIso,
    lockedDays = [],
    doneTopicIds = new Set<string>(),
    convertDoneToRevision = true,
    cancelNoShift = false,
  } = params;

  const lockedSet = new Set(lockedDays.map((d) => Math.max(1, Math.floor(d))));
  const pausedDays = cancelNoShift
    ? 0
    : Math.max(0, diffDays(activeMode.startedAtDate as StudyDate, todayIso as StudyDate));

  let droppedPendingTestBlocks = 0;
  let shiftedMainBlocks = 0;
  let convertedToRevision = 0;
  let skippedDone = 0;

  const out: DbStudyBlockRow[] = [];

  for (const b of existingBlocks) {
    const isThisTest = isClassTestBlock(b, activeMode.milestoneId);

    // 1. Always keep ALL DONE history (main-plan and Class Test)
    if (b.status === 'DONE') {
      out.push(b);
      continue;
    }

    // 2. Drop remaining uncompleted Class Test blocks
    if (isThisTest || isClassTestBlock(b)) {
      droppedPendingTestBlocks += 1;
      continue;
    }

    // 3. Main-plan pending blocks before pause day stay untouched
    if (cancelNoShift || b.day_index < activeMode.pausedFromDayIndex) {
      out.push(b);
      continue;
    }

    // 4. Main-plan pending block during/after pause day -> shift forward past lockedDays
    const shiftedDay =
      pausedDays > 0
        ? advancePastLockedDays(b.day_index + pausedDays, lockedSet)
        : b.day_index;

    const finishedInTest = Boolean(b.topic_id && doneTopicIds.has(b.topic_id));
    if (finishedInTest && (b.block_kind ?? 'STUDY') === 'STUDY') {
      if (convertDoneToRevision) {
        const cleanTitle = b.title.startsWith('Revise: ') ? b.title : `Revise: ${b.title}`;
        out.push({
          ...b,
          day_index: shiftedDay,
          title: cleanTitle,
          mins: 20,
          block_kind: 'REVISION',
          pushed_from_day: b.day_index,
        });
        convertedToRevision += 1;
        if (shiftedDay !== b.day_index) shiftedMainBlocks += 1;
      } else {
        skippedDone += 1;
      }
      continue;
    }

    if (shiftedDay !== b.day_index) {
      out.push({
        ...b,
        day_index: shiftedDay,
        pushed_from_day: b.day_index,
      });
      shiftedMainBlocks += 1;
    } else {
      out.push(b);
    }
  }

  out.sort((a, b) => a.day_index - b.day_index);

  return {
    blocks: out,
    pausedDays,
    droppedPendingTestBlocks,
    shiftedMainBlocks,
    convertedToRevision,
    skippedDone,
  };
}
