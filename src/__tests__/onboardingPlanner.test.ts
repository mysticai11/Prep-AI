import { describe, expect, it } from 'vitest';
import {
  computePhaseBreakdown,
  estimateSyllabusEffort,
  evaluateManualHorizon,
  recommendStudyHorizons,
  type HorizonSubjectInput,
} from '../core/onboarding/durationRecommender';
import {
  compileIntelligentPlan,
  type SpreaderTopicInput,
} from '../core/onboarding/intelligentSpreader';
import {
  parseWorkspaceProfile,
  shouldLaunchOnboardingOnStartup,
} from '../core/onboarding/onboardingGuard';
import type { DbStudyBlockRow } from '../db/repository';

const SAMPLE_SUBJECTS: HorizonSubjectInput[] = [
  {
    name: 'Operating Systems',
    trackKind: 'PRIMARY',
    topics: [
      { title: 'Processes', subtopics: ['PCB', 'Threads'], estHours: 2 },
      { title: 'Scheduling', subtopics: ['FCFS', 'SJF', 'RR'], estHours: 2.5 },
      { title: 'Deadlocks', subtopics: ['Banker', 'Recovery'], estHours: 2 },
    ],
  },
  {
    name: 'DBMS',
    trackKind: 'PRIMARY',
    topics: [
      { title: 'Normalization', subtopics: ['1NF', '2NF', '3NF'], estHours: 2.5 },
      { title: 'Transactions', subtopics: ['ACID', 'Locking'], estHours: 2 },
    ],
  },
  {
    name: 'DSA',
    trackKind: 'SIDE',
    topics: [
      { title: 'Arrays & Hashing', subtopics: ['Two pointers'], estHours: 2 },
      { title: 'Trees & Graphs', subtopics: ['BFS', 'DFS'], estHours: 3 },
    ],
  },
];

describe('Phase A — Duration Recommender', () => {
  it('scales effort strictly LIGHT < STANDARD < VAST and separates primary vs side hours', () => {
    const light = estimateSyllabusEffort(SAMPLE_SUBJECTS, 'LIGHT', true);
    const std = estimateSyllabusEffort(SAMPLE_SUBJECTS, 'STANDARD', true);
    const vast = estimateSyllabusEffort(SAMPLE_SUBJECTS, 'VAST', true);

    expect(light.totalPlannedHours).toBeLessThan(std.totalPlannedHours);
    expect(std.totalPlannedHours).toBeLessThan(vast.totalPlannedHours);
    expect(std.primaryTopics).toBe(5);
    expect(std.sideTopics).toBe(2);
    expect(std.totalTopics).toBe(7);
  });

  it('produces monotonic FAST_TRACK <= OPTIMAL <= DEEP_MASTERY tiers with exact phase sums', () => {
    const rec = recommendStudyHorizons({
      subjects: SAMPLE_SUBJECTS,
      depth: 'STANDARD',
      dailyMinutes: 180,
      sideTrackDailyMinutes: 45,
      studyDaysPerWeek: 6,
      includeMocks: true,
    });

    const [fast, optimal, deep] = rec.tiers;
    expect(fast.days).toBeLessThanOrEqual(optimal.days);
    expect(optimal.days).toBeLessThanOrEqual(deep.days);
    for (const tier of rec.tiers) {
      expect(tier.phases.coverageDays + tier.phases.consolidationDays + tier.phases.taperDays).toBe(
        tier.days,
      );
    }
  });

  it('reports honest OVERLOADED feasibility on an impossibly short manual horizon', () => {
    const manySubjects: HorizonSubjectInput[] = Array.from({ length: 5 }, (_, s) => ({
      name: `Subject ${s + 1}`,
      trackKind: 'PRIMARY' as const,
      topics: Array.from({ length: 8 }, (_, t) => ({
        title: `Topic ${s}-${t}`,
        subtopics: ['A', 'B'],
        estHours: 2.5,
      })),
    }));

    const tightEval = evaluateManualHorizon(
      {
        subjects: manySubjects,
        depth: 'STANDARD',
        dailyMinutes: 180,
        sideTrackDailyMinutes: 0,
        studyDaysPerWeek: 6,
        includeMocks: true,
      },
      7,
    );
    expect(tightEval.feasibility).toBe('OVERLOADED');
    expect(tightEval.requiredDailyMinutes).toBeGreaterThan(180);
    expect(tightEval.note).toMatch(/Overloaded/i);
  });

  it('handles edge cases: 1 topic, 7 days, and 365 days with exact phase sums', () => {
    expect(computePhaseBreakdown(7, false)).toEqual({
      coverageDays: 5,
      consolidationDays: 1,
      taperDays: 1,
    });
    const p365 = computePhaseBreakdown(365, true);
    expect(p365.coverageDays + p365.consolidationDays + p365.taperDays).toBe(365);
    const single = recommendStudyHorizons({
      subjects: [
        {
          name: 'Solo',
          trackKind: 'PRIMARY',
          topics: [{ title: 'Only Topic', subtopics: [], estHours: 1 }],
        },
      ],
      depth: 'LIGHT',
      dailyMinutes: 120,
      sideTrackDailyMinutes: 0,
      studyDaysPerWeek: 7,
      includeMocks: false,
    });
    expect(single.optimalDays).toBeGreaterThanOrEqual(7);
  });
});

describe('Phase A — 3-Phase Multi-Track Intelligent Spreader', () => {
  const TOPICS: SpreaderTopicInput[] = [
    ...Array.from({ length: 12 }, (_, i) => ({
      id: `p_${i}`,
      title: `Primary Topic ${i + 1}`,
      subject: i % 2 === 0 ? 'OS' : 'DBMS',
      estHours: 2,
      trackKind: 'PRIMARY' as const,
    })),
    ...Array.from({ length: 4 }, (_, i) => ({
      id: `s_${i}`,
      title: `DSA Topic ${i + 1}`,
      subject: 'DSA',
      estHours: 2,
      trackKind: 'SIDE' as const,
    })),
  ];

  it('guarantees zero-drop scheduling of 100% primary and side topics inside Phase 1', () => {
    const res = compileIntelligentPlan({
      workspaceId: 'ws_sem',
      topics: TOPICS,
      totalDays: 30,
      dailyMinutes: 240,
      sideTrackDailyMinutes: 45,
      studyDaysPerWeek: 6,
      includeMocks: true,
      nowStamp: 1000,
    });

    expect(res.primaryTopicsScheduled).toBe(12);
    expect(res.sideTopicsScheduled).toBe(4);
    for (const t of TOPICS) {
      const scheduled = res.blocks.find((b) => b.topic_id === t.id && b.block_kind === 'STUDY');
      expect(scheduled).toBeDefined();
      expect(scheduled!.day_index).toBeLessThanOrEqual(res.coverageEndDay);
      expect(scheduled!.track_kind).toBe(t.trackKind);
    }
  });

  it('schedules zero new STUDY blocks during Final Taper phase', () => {
    const res = compileIntelligentPlan({
      workspaceId: 'ws_sem',
      topics: TOPICS,
      totalDays: 30,
      dailyMinutes: 240,
      sideTrackDailyMinutes: 45,
      studyDaysPerWeek: 7,
      includeMocks: true,
      nowStamp: 1000,
    });

    const taperStudy = res.blocks.filter(
      (b) => b.day_index > res.consolidationEndDay && b.block_kind === 'STUDY',
    );
    expect(taperStudy).toEqual([]);
  });

  it('omits weekly mock blocks when includeMocks is false and includes them when true', () => {
    const withMocks = compileIntelligentPlan({
      workspaceId: 'ws_sem',
      topics: TOPICS,
      totalDays: 28,
      dailyMinutes: 240,
      includeMocks: true,
      nowStamp: 1000,
    });
    const noMocks = compileIntelligentPlan({
      workspaceId: 'ws_sem',
      topics: TOPICS,
      totalDays: 28,
      dailyMinutes: 240,
      includeMocks: false,
      nowStamp: 1000,
    });

    expect(withMocks.blocks.some((b) => b.subject === 'Mock Test')).toBe(true);
    expect(noMocks.blocks.some((b) => b.subject === 'Mock Test')).toBe(false);
  });

  it('preserves DONE and custom blocks when re-spreading an existing plan', () => {
    const existing: DbStudyBlockRow[] = [
      {
        id: 'done_1',
        workspace_id: 'ws_sem',
        day_index: 1,
        topic_id: 'p_0',
        title: 'Primary Topic 1',
        subject: 'OS',
        mins: 45,
        status: 'DONE',
        completed_at: 500,
        pushed_from_day: null,
        track_kind: 'PRIMARY',
      },
      {
        id: 'custom_1',
        workspace_id: 'ws_sem',
        day_index: 2,
        topic_id: null,
        title: 'My Own Revision',
        subject: 'OS',
        mins: 30,
        status: 'PENDING',
        completed_at: null,
        pushed_from_day: null,
        is_custom: 1,
        track_kind: 'PRIMARY',
      },
    ];

    const res = compileIntelligentPlan({
      workspaceId: 'ws_sem',
      topics: TOPICS,
      existingBlocks: existing,
      startDay: 3,
      totalDays: 21,
      dailyMinutes: 180,
      includeMocks: false,
      nowStamp: 2000,
    });

    expect(res.blocks.some((b) => b.id === 'done_1')).toBe(true);
    expect(res.blocks.some((b) => b.id === 'custom_1')).toBe(true);
    // p_0 was already DONE so it shouldn't get duplicated as a new STUDY block
    expect(
      res.blocks.filter((b) => b.topic_id === 'p_0' && b.status === 'PENDING' && b.block_kind === 'STUDY'),
    ).toEqual([]);
  });
});

describe('Phase A — Onboarding Guard & Adaptive Profile', () => {
  it('launches onboarding ONLY on genuinely fresh installs with zero user history', () => {
    const empty = {
      onboardingCompletedPref: '0',
      studyBlocks: [],
      telemetrySessions: [],
      drillSessions: [],
      typingSessions: [],
      mockAttempts: [],
      workspaces: [{ is_custom: 0 }],
    };
    expect(shouldLaunchOnboardingOnStartup(empty)).toBe(true);

    expect(shouldLaunchOnboardingOnStartup({ ...empty, onboardingCompletedPref: '1' })).toBe(false);
    expect(
      shouldLaunchOnboardingOnStartup({ ...empty, studyBlocks: [{ status: 'DONE' }] }),
    ).toBe(false);
    expect(shouldLaunchOnboardingOnStartup({ ...empty, telemetrySessions: [{}] })).toBe(false);
    expect(shouldLaunchOnboardingOnStartup({ ...empty, drillSessions: [{}] })).toBe(false);
    expect(shouldLaunchOnboardingOnStartup({ ...empty, typingSessions: [{}] })).toBe(false);
    expect(shouldLaunchOnboardingOnStartup({ ...empty, mockAttempts: [{}] })).toBe(false);
    expect(shouldLaunchOnboardingOnStartup({ ...empty, workspaces: [{ is_custom: 1 }] })).toBe(false);
  });

  it('safely parses malformed profile JSON back to defaults', () => {
    const fallback = parseWorkspaceProfile('{broken', 35);
    expect(fallback.enableMocks).toBe(true);
    expect(fallback.enableSpeedDrills).toBe(true);
    expect(fallback.enableTyping).toBe(true);

    const semester = parseWorkspaceProfile(
      JSON.stringify({
        goalCategory: 'SEMESTER',
        enableMocks: true,
        enableSpeedDrills: false,
        enableTyping: false,
        dailyMinutes: 210,
      }),
    );
    expect(semester.goalCategory).toBe('SEMESTER');
    expect(semester.enableSpeedDrills).toBe(false);
    expect(semester.enableTyping).toBe(false);
  });
});
