import { describe, expect, it } from 'vitest';
import { compileHybridTriExamPlan } from '../core/onboarding/intelligentSpreader';
import { TRI_EXAM_TOPICS } from '../seeds/triExam/triExamSeed';

describe('70/20/10 proportional full-horizon stretching', () => {
  it('stretches 2 Reasoning + 2 Quant chapters cleanly across all 20 days with zero dead trailing days', () => {
    const slice = ['tri_r_syllogism', 'tri_r_coding', 'tri_q_pct', 'tri_q_pl'];
    const res = compileHybridTriExamPlan({
      workspaceId: 'tri_exam_hybrid',
      lockedExamIds: ['jkbank_ba', 'jkssb_ja'],
      todayIso: '2026-12-28', // Monday
      startDateIso: '2026-12-28',
      topics: TRI_EXAM_TOPICS,
      selectedTopicIds: slice,
      totalDays: 20,
      dailyMinutes: 180,
      mathsHeroEnabled: false,
      weeklyStudyMode: 'ALL_DAILY',
      revisionWeekday: 0,
      enableDailyRecap: true,
      includeMocks: true,
    });

    expect(res.trustReport.isZeroDrop).toBe(true);
    expect(res.scheduledTopicIds.sort()).toEqual(slice.sort());

    // Zero dead empty days across ALL 20 days!
    for (let d = 1; d <= 20; d++) {
      expect(res.blocks.filter((b) => b.day_index === d).length).toBeGreaterThan(0);
    }

    // Reasoning topics are stretched across multiple parts (NOT dumped in Day 1–2!)
    const sylBlocks = res.blocks.filter((b) => b.topic_id === 'tri_r_syllogism' && b.block_kind === 'STUDY');
    const codBlocks = res.blocks.filter((b) => b.topic_id === 'tri_r_coding' && b.block_kind === 'STUDY');
    expect(sylBlocks.length).toBeGreaterThanOrEqual(4);
    expect(codBlocks.length).toBeGreaterThanOrEqual(4);
    expect(sylBlocks[0].title).toContain('Part 1/');

    // Strict max 1 active topic per subject per day
    for (let d = 1; d <= 20; d++) {
      const reasTopicsToday = new Set(
        res.blocks
          .filter((b) => b.day_index === d && b.subject === 'Reasoning' && b.block_kind === 'STUDY' && b.topic_id)
          .map((b) => b.topic_id),
      );
      expect(reasTopicsToday.size).toBeLessThanOrEqual(1);
    }

    // Practice & Review phase AND final Timed Test/Mock wrap-up exist!
    expect(res.blocks.some((b) => b.title.startsWith('Practice & Review:'))).toBe(true);
    expect(res.blocks.some((b) => b.title.startsWith('Timed Test:'))).toBe(true);
  });

  it('respects lockedDays and paused subjects during proportional stretching', () => {
    const slice = ['tri_r_syllogism', 'tri_r_coding', 'tri_c_word'];
    const res = compileHybridTriExamPlan({
      workspaceId: 'tri_exam_hybrid',
      lockedExamIds: ['jkssb_ja'],
      todayIso: '2026-12-28',
      startDateIso: '2026-12-28',
      topics: TRI_EXAM_TOPICS,
      selectedTopicIds: slice,
      totalDays: 14,
      dailyMinutes: 180,
      mathsHeroEnabled: false,
      weeklyStudyMode: 'WEEKLY_TIMETABLE',
      subjectWeekdays: {
        Reasoning: [1, 2, 3, 4, 5, 6],
        Computers: [], // paused
      },
      revisionWeekday: 0,
      lockedDays: [3],
      enableDailyRecap: true,
    });

    expect(res.blocks.filter((b) => b.day_index === 3)).toHaveLength(0);
    expect(res.blocks.some((b) => b.subject === 'Computers' && b.block_kind === 'STUDY')).toBe(false);
    expect(res.blocks.some((b) => b.topic_id === 'tri_r_syllogism')).toBe(true);
  });

  it('supports short manual horizons like 5 days cleanly without forcing 7 days', () => {
    const res = compileHybridTriExamPlan({
      workspaceId: 'tri_exam_hybrid',
      lockedExamIds: ['jkbank_ba'],
      todayIso: '2026-12-28',
      startDateIso: '2026-12-28',
      topics: TRI_EXAM_TOPICS,
      selectedTopicIds: ['tri_r_syllogism', 'tri_r_coding'],
      totalDays: 5,
      dailyMinutes: 120,
      mathsHeroEnabled: false,
      weeklyStudyMode: 'ALL_DAILY',
      revisionWeekday: 0,
      includeMocks: true,
    });

    const maxDay = Math.max(...res.blocks.map((b) => b.day_index));
    expect(maxDay).toBeLessThanOrEqual(5);
    expect(res.blocks.length).toBeGreaterThan(0);
  });

  it('keeps full 58-topic plans on normal estHours packing with zero-drop honesty', () => {
    const full = compileHybridTriExamPlan({
      workspaceId: 'tri_exam_hybrid',
      lockedExamIds: ['jkbank_ba', 'jkssb_ja', 'jkpsi'],
      todayIso: '2026-12-28',
      startDateIso: '2026-12-28',
      topics: TRI_EXAM_TOPICS,
      totalDays: 90,
      dailyMinutes: 300,
      mathsHeroEnabled: true,
    });

    expect(full.trustReport.isZeroDrop).toBe(true);
    expect(full.blocks.some((b) => b.title.startsWith('Timed Test:'))).toBe(false);
  });
});
