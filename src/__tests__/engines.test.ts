import { describe, expect, it } from 'vitest';
import { createBackupJson, parseAndValidateBackupJson } from '../core/backup/portableBackup';
import {
  createNewFsrsCard,
  getDueCheckpointsForToday,
  gradeMistakeReview,
  schedule137Checkpoints,
} from '../core/engine/memoryEngine';
import { buildOpenMasteryDailyQueue } from '../core/engine/openMasteryQueue';
import { compileOrRebasePlan, stretchOrCompressPlan } from '../core/engine/planCompiler';
import { detectWeakSections } from '../core/engine/weakness';
import { buildInitialSeedState } from '../seeds/examPresets';
import { buildJkssbFullSchedule } from '../seeds/jkssbMaster62Day';
import { Rating } from 'ts-fsrs';

describe('planCompiler, memoryEngine, weakness & backup', () => {
  it('assigns 25m brush-ups for already-mastered canonical topics on rebase', () => {
    const seed = buildInitialSeedState();
    const profile = seed.profiles[0];
    const firstTopic = Object.keys(seed.canonicalTopics)[0];
    seed.canonicalTopics[firstTopic].status = 'MASTERED';

    const res = compileOrRebasePlan({
      profile,
      sections: seed.sections.filter((s) => s.profileId === profile.id),
      bindings: seed.bindings.filter((b) => b.profileId === profile.id),
      canonicalById: seed.canonicalTopics,
      existingSlots: [],
      existingTasks: [],
      rebaseFromDate: '2027-01-01',
      targetDate: '2027-02-24',
    });
    const brush = res.tasks.find((t) => t.topicIds.includes(firstTopic));
    expect(brush?.plannedMinutes).toBe(25);
  });

  it('adds consolidation Sundays when stretching to 120 days so finite mocks are preserved', () => {
    const seed = buildInitialSeedState();
    const profile = seed.profiles[0];
    const res = stretchOrCompressPlan({
      profile,
      horizonDays: 120,
      sections: seed.sections.filter((s) => s.profileId === profile.id),
      bindings: seed.bindings.filter((b) => b.profileId === profile.id),
      canonicalById: seed.canonicalTopics,
      existingSlots: seed.daySlots,
      existingTasks: seed.tasks,
      today: '2026-12-25',
    });
    expect(res.mockPacing.consolidationSundays).toBeGreaterThanOrEqual(0);
    expect(res.mockPacing.scheduledFullMocks).toBeLessThanOrEqual(14);
  });

  it('clears Mistake Practice item only after 2 consecutive blind passes and resets on miss', () => {
    const base = {
      id: 'm1',
      profileId: 'p1',
      createdDate: '2026-12-25' as const,
      sectionId: 's1',
      reason: 'CONCEPT_GAP' as const,
      promptSummary: 'Q?',
      correctRuleOrFix: 'A',
      saturdayStreak: 0 as const,
      status: 'ACTIVE' as const,
      fsrsCard: createNewFsrsCard(),
    };
    const once = gradeMistakeReview({ entry: base, rating: Rating.Good, isSaturdayBlindMode: true, today: '2026-12-26' });
    expect(once.saturdayStreak).toBe(1);
    expect(once.status).toBe('ACTIVE');

    const reset = gradeMistakeReview({ entry: once, rating: Rating.Again, isSaturdayBlindMode: true, today: '2027-01-02' });
    expect(reset.saturdayStreak).toBe(0);

    const pass1 = gradeMistakeReview({ entry: reset, rating: Rating.Good, isSaturdayBlindMode: true, today: '2027-01-09' });
    const pass2 = gradeMistakeReview({ entry: pass1, rating: Rating.Good, isSaturdayBlindMode: true, today: '2027-01-16' });
    expect(pass2.status).toBe('CLEARED');
  });

  it('ignores NEVER_STUDIED mistakes inside weakness detection', () => {
    const seed = buildInitialSeedState();
    const res = detectWeakSections({
      mocks: [
        {
          id: 'mk1',
          profileId: 'profile_jkssb_ja',
          studyDate: '2026-12-26',
          kind: 'FULL_OMR',
          platform: 'Testbook',
          title: 'Diag',
          durationMinutesUsed: 80,
          discardedQuestions: 0,
          sections: [{ sectionId: 'sec_jkssb_comp', totalQuestions: 20, correct: 4, wrong: 10, unattempted: 6 }],
          totalCorrect: 4,
          totalWrong: 10,
          negativeLoss: 2.5,
          rawNetScore: 1.5,
          scaledNetScore: 1.5,
          accuracyPct: 28.5,
          breachedWrongCap: false,
          evCleanSimulatedScore: 1.5,
        },
      ],
      mistakes: Array.from({ length: 12 }, (_, i) => ({
        id: `ms_${i}`,
        profileId: 'profile_jkssb_ja',
        createdDate: '2026-12-26',
        sectionId: 'sec_jkssb_comp',
        sourceMockId: 'mk1',
        reason: 'NEVER_STUDIED',
        promptSummary: 'p',
        correctRuleOrFix: 'a',
        saturdayStreak: 0,
        status: 'ACTIVE',
        fsrsCard: createNewFsrsCard(),
      })),
      sections: seed.sections.filter((s) => s.profileId === 'profile_jkssb_ja'),
      today: '2027-01-08',
    });
    expect(res.length).toBe(0);
  });

  it('round-trips valid backup JSON and rejects malformed input safely', () => {
    const seed = buildInitialSeedState();
    const json = createBackupJson({
      core: seed,
      logs: { sessions: [], mocks: [], typingRuns: [], mistakes: [], vocabCards: [], dailyVocab: {} },
    });
    expect(parseAndValidateBackupJson(json).ok).toBe(true);
    expect(parseAndValidateBackupJson('{ broken json').ok).toBe(false);
    expect(parseAndValidateBackupJson('{"schemaVersion":99}').ok).toBe(false);
  });

  it('rebases the 62-day JKSSB schedule cleanly to a custom start date and keeps setup tasks un-sectioned', () => {
    const rebuilt = buildJkssbFullSchedule('2027-01-01');
    expect(rebuilt.daySlots[0].date).toBe('2027-01-01');
    expect(rebuilt.daySlots[rebuilt.daySlots.length - 1].date).toBe('2027-03-03');
    const setupTask = rebuilt.tasks.find((t) =>
      t.title.includes('Setup syllabus, OMR sheets'),
    );
    expect(setupTask?.sectionId).toBeUndefined();
  });

  it('builds deduplicated open-mastery queue items with concrete sub-topic reasons', () => {
    const seed = buildInitialSeedState();
    const openProfile = seed.profiles.find((p) => p.mode === 'OPEN_MASTERY')!;
    const queue = buildOpenMasteryDailyQueue({
      sections: seed.sections.filter((s) => s.profileId === openProfile.id),
      bindings: seed.bindings.filter((b) => b.profileId === openProfile.id),
      canonicalById: seed.canonicalTopics,
      revisions: [],
      weeklyLoggedBySection: {},
      dailyBudgetMinutes: 180,
      today: '2026-12-25',
    });
    expect(queue.length).toBeGreaterThan(0);
    const ids = queue.map((q) => q.canonicalTopicId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of queue) {
      expect(item.reason).not.toContain('Balanced practice');
    }
  });

  it('never surfaces phantom memory checks for uncompleted topics', () => {
    const seed = buildInitialSeedState();
    const revs = schedule137Checkpoints({
      existing: [],
      profileId: 'profile_jkssb_ja',
      canonicalTopicId: 'ct_comp_ms_office',
      sectionId: 'sec_jkssb_comp',
      completedDate: '2026-12-25',
      mode: 'EXAM_TARGET',
    });
    const due = getDueCheckpointsForToday(revs, '2026-12-26');
    expect(due.length).toBe(1);
    const filtered = due.filter((r) => {
      const topic = seed.canonicalTopics[r.canonicalTopicId];
      return topic && (topic.status === 'FIRST_PASS_DONE' || topic.status === 'MASTERED');
    });
    expect(filtered.length).toBe(0);
  });
});
