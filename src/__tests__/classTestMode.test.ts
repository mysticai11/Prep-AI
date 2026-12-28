import { describe, expect, it } from 'vitest';
import {
  buildClassTestPlanBlocks,
  isClassTestBlock,
  isClassTestEndedPromptDue,
  resumeMainPlanAfterClassTest,
} from '../core/nursing/classTestMode';
import type { MilestoneTopicRef } from '../core/nursing/examSlicer';
import {
  parseWorkspaceProfile,
  type ActiveClassTestMode,
} from '../core/onboarding/onboardingGuard';
import type { DbStudyBlockRow } from '../db/repository';

const SAMPLE_TOPICS: MilestoneTopicRef[] = [
  {
    id: 'n_ms1',
    subject: 'MSN-I',
    title: 'Unit 1 — Fluid & Electrolytes',
    estHours: 2,
    isDone: false,
    doneSubtopics: 0,
    totalSubtopics: 4,
  },
  {
    id: 'n_ms2',
    subject: 'MSN-I',
    title: 'Unit 2 — Shock Management',
    estHours: 2,
    isDone: false,
    doneSubtopics: 0,
    totalSubtopics: 3,
  },
];

function makeBlock(overrides: Partial<DbStudyBlockRow> & { id: string; day_index: number }): DbStudyBlockRow {
  return {
    workspace_id: 'ws_nurs',
    topic_id: null,
    title: 'Sample Block',
    subject: 'MSN-I',
    mins: 45,
    status: 'PENDING',
    completed_at: null,
    pushed_from_day: null,
    class_number: null,
    is_custom: 0,
    block_kind: 'STUDY',
    revision_step: null,
    track_kind: 'PRIMARY',
    ...overrides,
  };
}

const ACTIVE_MODE: ActiveClassTestMode = {
  milestoneId: 'ms_t1',
  title: 'MSN Class Test 1',
  kind: 'CLASS_TEST',
  testDate: '2026-12-31',
  startedAtDate: '2026-12-28',
  pausedFromDayIndex: 5,
  topicIds: ['n_ms1', 'n_ms2'],
};

describe('Nursing Class Test Mode engine', () => {
  it('parses and preserves valid activeClassTestMode only on Nursing workspaces and drops malformed data', () => {
    const valid = parseWorkspaceProfile(
      JSON.stringify({
        goalCategory: 'SEMESTER',
        nursingSemester: 3,
        activeClassTestMode: ACTIVE_MODE,
      }),
    );
    expect(valid.activeClassTestMode).toEqual(ACTIVE_MODE);

    const nonNursing = parseWorkspaceProfile(
      JSON.stringify({
        goalCategory: 'COMPETITIVE',
        activeClassTestMode: ACTIVE_MODE,
      }),
    );
    expect(nonNursing.activeClassTestMode).toBeUndefined();

    const badDate = parseWorkspaceProfile(
      JSON.stringify({
        goalCategory: 'SEMESTER',
        nursingSemester: 3,
        activeClassTestMode: { ...ACTIVE_MODE, testDate: 'not-a-date' },
      }),
    );
    expect(badDate.activeClassTestMode).toBeUndefined();
  });

  it('matches Class Test block IDs strictly on ctm_<milestoneId>_ boundary', () => {
    expect(isClassTestBlock({ id: 'ctm_ms_t1_d5_1_99' }, 'ms_t1')).toBe(true);
    expect(isClassTestBlock({ id: 'ctm_ms_t10_d5_1_99' }, 'ms_t1')).toBe(false);
    expect(isClassTestBlock({ id: 'ctm_ms_t2_d5_1_99' })).toBe(true);
    expect(isClassTestBlock({ id: 'main_d5_1' })).toBe(false);
  });

  it('reserves the day before the test for revision when >= 3 days remain', () => {
    const res = buildClassTestPlanBlocks({
      workspaceId: 'ws_nurs',
      milestoneId: 'ms_t1',
      title: 'MSN Class Test 1',
      testDate: '2026-12-31', // 3 days away from 28th -> Days 5, 6 study + Day 7 rev
      todayIso: '2026-12-28',
      todayDayIndex: 5,
      dailyMinutes: 120,
      selectedTopics: SAMPLE_TOPICS,
      nowStamp: 1234,
    });

    expect(res.warning).toBeNull();
    expect(res.daysUntilTest).toBe(3);
    expect(res.revisionDaysReserved).toBe(1);
    expect(res.blocks.every((b) => isClassTestBlock(b, 'ms_t1'))).toBe(true);
    expect(res.blocks.every((b) => b.day_index <= 7)).toBe(true); // strictly before test day (Day 8)
    expect(res.blocks.some((b) => b.day_index === 7 && b.block_kind === 'REVISION')).toBe(true);
  });

  it('places all units on Today with a calm warning when test is today or tomorrow', () => {
    const res = buildClassTestPlanBlocks({
      workspaceId: 'ws_nurs',
      milestoneId: 'ms_t1',
      title: 'Quick Test',
      testDate: '2026-12-29',
      todayIso: '2026-12-28',
      todayDayIndex: 5,
      dailyMinutes: 120,
      selectedTopics: SAMPLE_TOPICS,
      nowStamp: 1234,
    });

    expect(res.warning).toBeTruthy();
    expect(res.revisionDaysReserved).toBe(0);
    expect(res.blocks.every((b) => b.day_index === 5)).toBe(true);
  });

  it('shifts pending main-plan blocks forward by exact pausedDays, skips lockedDays, keeps DONE history, and converts done test topics to 20m revision', () => {
    const existing: DbStudyBlockRow[] = [
      makeBlock({ id: 'main_done_d4', day_index: 4, topic_id: 'n_old', status: 'DONE' }),
      makeBlock({ id: 'ctm_ms_t1_d5_1_1', day_index: 5, topic_id: 'n_ms1', status: 'DONE' }),
      makeBlock({ id: 'ctm_ms_t1_d6_2_1', day_index: 6, topic_id: 'n_ms2', status: 'PENDING' }),
      makeBlock({ id: 'main_p_d5', day_index: 5, topic_id: 'n_ms1', title: 'Fluid & Electrolytes' }),
      makeBlock({ id: 'main_p_d6', day_index: 6, topic_id: 'n_other', title: 'Renal System' }),
    ];

    // Started Dec 28, finished Dec 31 -> pausedDays = 3; Day 8 is locked so 5+3=8 shifts to 9!
    const res = resumeMainPlanAfterClassTest({
      existingBlocks: existing,
      activeMode: ACTIVE_MODE,
      todayIso: '2026-12-31',
      lockedDays: [8],
      doneTopicIds: new Set(['n_ms1']),
      convertDoneToRevision: true,
    });

    expect(res.pausedDays).toBe(3);
    expect(res.droppedPendingTestBlocks).toBe(1);
    expect(res.convertedToRevision).toBe(1);
    expect(res.blocks.some((b) => b.id === 'main_done_d4' && b.status === 'DONE')).toBe(true);
    expect(res.blocks.some((b) => b.id === 'ctm_ms_t1_d5_1_1' && b.status === 'DONE')).toBe(true);
    expect(res.blocks.some((b) => b.id === 'ctm_ms_t1_d6_2_1')).toBe(false);

    const revBlock = res.blocks.find((b) => b.id === 'main_p_d5')!;
    expect(revBlock.day_index).toBe(9); // skipped locked Day 8
    expect(revBlock.block_kind).toBe('REVISION');
    expect(revBlock.mins).toBe(20);
    expect(revBlock.title).toBe('Revise: Fluid & Electrolytes');

    const renalBlock = res.blocks.find((b) => b.id === 'main_p_d6')!;
    expect(renalBlock.day_index).toBe(9);
  });

  it('skips already-completed test topics in main plan when convertDoneToRevision is false', () => {
    const existing: DbStudyBlockRow[] = [
      makeBlock({ id: 'main_p_d5', day_index: 5, topic_id: 'n_ms1', title: 'Fluid & Electrolytes' }),
      makeBlock({ id: 'main_p_d6', day_index: 6, topic_id: 'n_other', title: 'Renal System' }),
    ];

    const res = resumeMainPlanAfterClassTest({
      existingBlocks: existing,
      activeMode: ACTIVE_MODE,
      todayIso: '2026-12-30', // 2 paused days
      doneTopicIds: new Set(['n_ms1']),
      convertDoneToRevision: false,
    });

    expect(res.skippedDone).toBe(1);
    expect(res.blocks.some((b) => b.id === 'main_p_d5')).toBe(false);
    expect(res.blocks.find((b) => b.id === 'main_p_d6')?.day_index).toBe(8);
  });

  it('cancels test cleanly without shifting main-plan days when cancelNoShift is true', () => {
    const existing: DbStudyBlockRow[] = [
      makeBlock({ id: 'ctm_ms_t1_d5_1_1', day_index: 5, topic_id: 'n_ms1', status: 'PENDING' }),
      makeBlock({ id: 'main_p_d5', day_index: 5, topic_id: 'n_ms1', title: 'Fluid & Electrolytes' }),
    ];

    const res = resumeMainPlanAfterClassTest({
      existingBlocks: existing,
      activeMode: ACTIVE_MODE,
      todayIso: '2026-12-30',
      cancelNoShift: true,
    });

    expect(res.pausedDays).toBe(0);
    expect(res.shiftedMainBlocks).toBe(0);
    expect(res.droppedPendingTestBlocks).toBe(1);
    expect(res.blocks.find((b) => b.id === 'main_p_d5')?.day_index).toBe(5);
  });

  it('triggers morning-after prompt strictly when todayIso > testDate', () => {
    expect(isClassTestEndedPromptDue(ACTIVE_MODE, '2026-12-30')).toBe(false);
    expect(isClassTestEndedPromptDue(ACTIVE_MODE, '2026-12-31')).toBe(false);
    expect(isClassTestEndedPromptDue(ACTIVE_MODE, '2027-01-01')).toBe(true);
    expect(isClassTestEndedPromptDue(null, '2027-01-01')).toBe(false);
  });
});
