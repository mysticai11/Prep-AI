import { describe, expect, it } from 'vitest';
import {
  buildClassTestWeeklyDays,
  isClassTestCard,
  resumeMainPlanAfterClassTest,
  shouldPromptClassTestResume,
} from '../core/weekly/classTestWeeklyEngine';
import {
  buildDailyLoggedHistory,
  computeWeeklyProgressSummary,
} from '../core/weekly/progressLedger';
import {
  createEmptyMathsHeroLog,
  createEmptyReasoningTopicLog,
  type WeeklyCard,
} from '../core/weekly/types';

function makeCard(overrides: Partial<WeeklyCard> & { id: string; dateIso: string }): WeeklyCard {
  return {
    workspaceId: 'ws_her',
    position: 0,
    subject: 'AHN-I',
    title: 'Sample topic',
    mins: 45,
    state: 'PENDING',
    pinned: false,
    logBlockId: null,
    createdAt: 1000,
    updatedAt: 1000,
    ...overrides,
  };
}

describe('classTestWeeklyEngine', () => {
  it('preserves main-plan cards untouched while building tagged ctm_ Class Test cards and final review day', () => {
    const mainCard = makeCard({
      id: 'wk_main_1',
      dateIso: '2026-12-30',
      subject: 'Pharm-I',
      title: 'Beta blockers',
      topicId: 'inc_s3_pharm_u2_t1',
    });

    const result = buildClassTestWeeklyDays({
      workspaceId: 'ws_her',
      milestoneId: 'ms_path1',
      title: 'Pathology Test',
      testDateIso: '2027-01-03',
      todayIso: '2026-12-30',
      dailyTasks: 2,
      items: [
        { id: 't1', subject: 'Path-I', title: 'Cell injury', mins: 45 },
        { id: 't2', subject: 'Path-I', title: 'Necrosis', mins: 45 },
        { id: 't3', subject: 'Path-I', title: 'Inflammation', mins: 45 },
      ],
      existingCardsByDate: {
        '2026-12-30': [mainCard],
      },
      nowMs: 5000,
    });

    expect(result.days['2026-12-30'].some((c) => c.id === 'wk_main_1')).toBe(true);
    const todayCt = result.days['2026-12-30'].filter((c) => isClassTestCard(c, 'ms_path1'));
    expect(todayCt.length).toBeGreaterThan(0);

    // Day before test (2027-01-02) has the reserved Final review card.
    const reviewDay = result.days['2027-01-02'] ?? [];
    expect(reviewDay.some((c) => c.title === 'Final review: Pathology Test')).toBe(true);
    expect(result.cardCount).toBe(4); // 3 topics + 1 final review
  });

  it('shifts pending main-plan cards forward by exact pausedDays and removes unfinished ctm_ cards', () => {
    const cardsByDate: Record<string, WeeklyCard[]> = {
      '2026-12-29': [
        makeCard({ id: 'wk_past_done', dateIso: '2026-12-29', state: 'DONE', title: 'Done before pause' }),
      ],
      '2026-12-30': [
        makeCard({ id: 'wk_main_1', dateIso: '2026-12-30', title: 'Main pending 1', topicId: 'tp_a' }),
        makeCard({ id: 'ctm_ms1_2026-12-30_0_x', dateIso: '2026-12-30', state: 'DONE', title: 'Test done', topicId: 'tp_done' }),
        makeCard({ id: 'ctm_ms1_2026-12-30_1_x', dateIso: '2026-12-30', state: 'PENDING', title: 'Test unfinished', topicId: 'tp_left' }),
      ],
      '2026-12-31': [
        makeCard({ id: 'wk_main_2', dateIso: '2026-12-31', title: 'Main pending 2', topicId: 'tp_b' }),
      ],
    };

    const res = resumeMainPlanAfterClassTest({
      cardsByDate,
      activeMode: {
        milestoneId: 'ms1',
        title: 'Micro Test',
        kind: 'CLASS_TEST',
        testDate: '2027-01-01',
        startedAtDate: '2026-12-30',
        pausedFromDayIndex: 1,
        topicIds: ['tp_done', 'tp_left'],
      },
      todayIso: '2027-01-02', // 3 paused days from Dec 30
      doneTopicIds: new Set(['tp_done']),
      convertDoneToRevision: false,
      nowMs: 9000,
    });

    expect(res.pausedDays).toBe(3);
    expect(res.shiftedCount).toBe(2);
    expect(res.days['2026-12-29'].some((c) => c.id === 'wk_past_done')).toBe(true);
    expect(res.days['2026-12-30'].some((c) => c.id === 'ctm_ms1_2026-12-30_0_x')).toBe(true);
    // Unfinished Class Test card removed.
    expect(res.days['2026-12-30'].some((c) => c.id === 'ctm_ms1_2026-12-30_1_x')).toBe(false);
    // Pending regular cards shifted forward by 3 days (Dec 30 -> Jan 2, Dec 31 -> Jan 3).
    expect(res.days['2027-01-02'].some((c) => c.id === 'wk_main_1')).toBe(true);
    expect(res.days['2027-01-03'].some((c) => c.id === 'wk_main_2')).toBe(true);
  });

  it('auto-skips completed test topics when convertDoneToRevision is false and converts to 20m review when true', () => {
    const cardsByDate: Record<string, WeeklyCard[]> = {
      '2026-12-30': [
        makeCard({ id: 'wk_main_done_in_test', dateIso: '2026-12-30', title: 'Cell injury', mins: 60, topicId: 'tp_cell' }),
      ],
    };
    const activeMode = {
      milestoneId: 'ms1',
      title: 'Path Test',
      kind: 'CLASS_TEST' as const,
      testDate: '2026-12-31',
      startedAtDate: '2026-12-30',
      pausedFromDayIndex: 1,
      topicIds: ['tp_cell'],
    };

    const skipped = resumeMainPlanAfterClassTest({
      cardsByDate,
      activeMode,
      todayIso: '2027-01-01',
      doneTopicIds: new Set(['tp_cell']),
      convertDoneToRevision: false,
    });
    expect(skipped.skippedDoneCount).toBe(1);
    expect(skipped.convertedRevisionCount).toBe(0);
    expect(skipped.days['2027-01-01'] ?? []).toHaveLength(0);

    const converted = resumeMainPlanAfterClassTest({
      cardsByDate,
      activeMode,
      todayIso: '2027-01-01',
      doneTopicIds: new Set(['tp_cell']),
      convertDoneToRevision: true,
    });
    expect(converted.skippedDoneCount).toBe(0);
    expect(converted.convertedRevisionCount).toBe(1);
    expect(converted.days['2027-01-01'][0].mins).toBe(20);
    expect(converted.days['2027-01-01'][0].title).toBe('Quick review: Cell injury');
  });

  it('triggers resume prompt strictly after testDate has passed', () => {
    const mode = {
      milestoneId: 'ms1',
      title: 'Test',
      kind: 'CLASS_TEST' as const,
      testDate: '2026-12-30',
      startedAtDate: '2026-12-28',
      pausedFromDayIndex: 1,
      topicIds: ['t1'],
    };
    expect(shouldPromptClassTestResume(mode, '2026-12-29')).toBe(false);
    expect(shouldPromptClassTestResume(mode, '2026-12-30')).toBe(false);
    expect(shouldPromptClassTestResume(mode, '2026-12-31')).toBe(true);
    expect(shouldPromptClassTestResume(null, '2026-12-31')).toBe(false);
  });
});

describe('progressLedger', () => {
  it('returns strictly zero metrics and empty history when nothing is logged', () => {
    const summary = computeWeeklyProgressSummary({
      todayIso: '2026-12-30',
      cardsByDate: {},
      mathsHero: createEmptyMathsHeroLog(),
      reasoning: createEmptyReasoningTopicLog(),
      studyBlocks: [],
      workspaceId: 'ws_1',
    });
    expect(summary.totalMinsThisWeek).toBe(0);
    expect(summary.activeDaysThisWeek).toBe(0);
    expect(summary.completedSessionsThisWeek).toBe(0);
    expect(summary.weekActiveDates).toEqual([]);

    const history = buildDailyLoggedHistory({
      cardsByDate: {},
      mathsHero: createEmptyMathsHeroLog(),
      reasoning: createEmptyReasoningTopicLog(),
      studyBlocks: [],
      workspaceId: 'ws_1',
    });
    expect(history).toEqual([]);
  });

  it('aggregates real cards, Maths Hero, and Reasoning without double-counting paired study_blocks', () => {
    const summary = computeWeeklyProgressSummary({
      todayIso: '2026-12-30',
      cardsByDate: {
        '2026-12-30': [
          makeCard({
            id: 'c1',
            dateIso: '2026-12-30',
            subject: 'English',
            title: 'Tenses',
            mins: 45,
            state: 'DONE',
            logBlockId: 'blk_c1',
          }),
        ],
      },
      mathsHero: {
        classesDone: 18,
        history: [{ classNumber: 18, dateIso: '2026-12-29', loggedAt: 1000, blockId: 'blk_mh18' }],
      },
      reasoning: {
        activeTopicId: 'rs_syllogism',
        activeTopicTitle: 'Syllogism',
        activeClassesDone: 3,
        completedTopics: [],
        history: [{ topicId: 'rs_syllogism', topicTitle: 'Syllogism', classNumber: 3, dateIso: '2026-12-30', loggedAt: 1000, blockId: 'blk_rs3' }],
      },
      studyBlocks: [
        // Paired rows (MUST be deduplicated!)
        { id: 'blk_c1', workspace_id: 'ws_1', title: 'Tenses', subject: 'English', duration_mins: 45, status: 'DONE', completed_at: new Date(2026, 11, 30, 10, 0).getTime() },
        { id: 'blk_mh18', workspace_id: 'ws_1', title: 'Maths Hero', subject: 'Maths Hero', duration_mins: 120, status: 'DONE', completed_at: new Date(2026, 11, 29, 10, 0).getTime() },
        { id: 'blk_rs3', workspace_id: 'ws_1', title: 'Reasoning', subject: 'Reasoning', duration_mins: 45, status: 'DONE', completed_at: new Date(2026, 11, 30, 12, 0).getTime() },
      ],
      workspaceId: 'ws_1',
    });

    // 45 (English) + 120 (Maths Hero) + 45 (Reasoning) = 210 mins across 2 days (Dec 29 & Dec 30)
    expect(summary.totalMinsThisWeek).toBe(210);
    expect(summary.activeDaysThisWeek).toBe(2);
    expect(summary.completedSessionsThisWeek).toBe(3);
    expect(summary.weekActiveDates).toEqual(['2026-12-29', '2026-12-30']);
  });
});
