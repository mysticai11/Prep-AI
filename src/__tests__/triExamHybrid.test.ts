import { describe, expect, it } from 'vitest';
import {
  buildCalmWeekdayPreset,
  computeHybridExamWeights,
  JKP_SI_ADV_MATHS_DELTA_IDS,
} from '../core/onboarding/hybridPriority';
import { compileHybridTriExamPlan } from '../core/onboarding/intelligentSpreader';
import { parseWorkspaceProfile } from '../core/onboarding/onboardingGuard';
import { buildAdaptiveStudyPlan } from '../core/syllabusIntelligence/adaptivePlanner';
import type { DbCanonicalTopicRow } from '../db/repository';
import {
  LEGACY_TRI_TOPIC_MAP,
  TRI_EXAM_TOPICS,
} from '../seeds/triExam/triExamSeed';

describe('triExamHybrid', () => {
  describe('computeHybridExamWeights', () => {
    it('assigns 60/25/15 weights for 3 upcoming exams ordered by nearest date', () => {
      const res = computeHybridExamWeights({
        lockedExamIds: ['jkbank_ba', 'jkssb_ja', 'jkpsi'],
        examDates: {
          jkpsi: '2027-06-01',
          jkbank_ba: '2027-02-15',
          jkssb_ja: '2027-04-01',
        },
        todayIso: '2026-12-27',
      });
      expect(res.usedAllPassedFallback).toBe(false);
      expect(res.active.map((a) => [a.examId, a.weight])).toEqual([
        ['jkbank_ba', 0.6],
        ['jkssb_ja', 0.25],
        ['jkpsi', 0.15],
      ]);
    });

    it('ramps nearest exam to 85% at <=21d and 100% taper at <=14d', () => {
      const r21 = computeHybridExamWeights({
        lockedExamIds: ['jkbank_ba', 'jkssb_ja', 'jkpsi'],
        examDates: {
          jkbank_ba: '2027-01-15', // 19 days
          jkssb_ja: '2027-04-01',
          jkpsi: '2027-06-01',
        },
        todayIso: '2026-12-27',
      });
      expect(r21.weightsByExam.jkbank_ba).toBe(0.85);

      const r14 = computeHybridExamWeights({
        lockedExamIds: ['jkbank_ba', 'jkssb_ja', 'jkpsi'],
        examDates: {
          jkbank_ba: '2027-01-05', // 9 days
          jkssb_ja: '2027-04-01',
          jkpsi: '2027-06-01',
        },
        todayIso: '2026-12-27',
      });
      expect(r14.weightsByExam.jkbank_ba).toBe(1.0);
      expect(r14.active[0].isTaper).toBe(true);
    });

    it('automatically drops a passed exam and shifts remaining to 70/30', () => {
      const res = computeHybridExamWeights({
        lockedExamIds: ['jkbank_ba', 'jkssb_ja', 'jkpsi'],
        examDates: {
          jkbank_ba: '2026-12-20', // passed
          jkssb_ja: '2027-04-01',
          jkpsi: '2027-06-01',
        },
        todayIso: '2026-12-27',
      });
      expect(res.usedAllPassedFallback).toBe(false);
      expect(res.passed.map((p) => p.examId)).toEqual(['jkbank_ba']);
      expect(res.weightsByExam.jkbank_ba).toBe(0);
      expect(res.weightsByExam.jkssb_ja).toBe(0.7);
      expect(res.weightsByExam.jkpsi).toBe(0.3);
    });

    it('falls back cleanly to manualExamOrder when ALL selected exam dates are in the past', () => {
      const res = computeHybridExamWeights({
        lockedExamIds: ['jkbank_ba', 'jkssb_ja', 'jkpsi'],
        examDates: {
          jkbank_ba: '2026-11-01',
          jkssb_ja: '2026-11-15',
          jkpsi: '2026-12-01',
        },
        manualExamOrder: ['jkpsi', 'jkssb_ja', 'jkbank_ba'],
        todayIso: '2026-12-27',
      });
      expect(res.usedAllPassedFallback).toBe(true);
      expect(res.active.map((a) => a.examId)).toEqual(['jkpsi', 'jkssb_ja', 'jkbank_ba']);
      expect(res.weightsByExam.jkpsi).toBe(0.6);
    });

    it('uses manualExamOrder when all dates are null (not announced yet)', () => {
      const res = computeHybridExamWeights({
        lockedExamIds: ['jkbank_ba', 'jkssb_ja'],
        examDates: { jkbank_ba: null, jkssb_ja: null },
        manualExamOrder: ['jkssb_ja', 'jkbank_ba'],
        todayIso: '2026-12-27',
      });
      expect(res.usedAllPassedFallback).toBe(false);
      expect(res.active.map((a) => [a.examId, a.weight])).toEqual([
        ['jkssb_ja', 0.7],
        ['jkbank_ba', 0.3],
      ]);
    });
  });

  describe('compileHybridTriExamPlan', () => {
    it('deduplicates shared topics, applies Maths Hero delta filter, and keeps all 6 JKP SI Adv Maths units', () => {
      const res = compileHybridTriExamPlan({
        workspaceId: 'tri_exam_hybrid',
        lockedExamIds: ['jkbank_ba', 'jkssb_ja', 'jkpsi'],
        examDates: {
          jkbank_ba: '2027-02-20',
          jkssb_ja: '2027-04-15',
          jkpsi: '2027-06-15',
        },
        todayIso: '2026-12-27',
        topics: TRI_EXAM_TOPICS,
        totalDays: 60,
        dailyMinutes: 300,
        mathsHeroEnabled: true,
        mathsHeroWeekdays: [1, 2, 4, 5],
        mathsHeroStartClass: 1,
      });

      // Every scheduled topic appears at most once
      expect(new Set(res.scheduledTopicIds).size).toBe(res.scheduledTopicIds.length);
      // Duplicate Banking/JA/SI Arithmetic topics suppressed by Maths Hero
      expect(res.suppressedMathsHeroCount).toBe(22);
      // Sequential Maths Hero classes scheduled
      expect(res.mathsHeroClassesScheduled).toBeGreaterThan(0);
      // All 7 JKP SI Advance Maths delta units remain eligible/scheduled
      expect(JKP_SI_ADV_MATHS_DELTA_IDS.size).toBe(7);
      for (const id of JKP_SI_ADV_MATHS_DELTA_IDS) {
        expect(res.scheduledTopicIds).toContain(id);
      }
      // Every acquisition study block capped <= 60 min
      const studyBlocks = res.blocks.filter((b) => b.block_kind === 'STUDY');
      for (const b of studyBlocks) {
        expect(b.mins).toBeLessThanOrEqual(60);
      }
      // Spaced revisions scheduled
      expect(res.blocks.some((b) => b.block_kind === 'REVISION')).toBe(true);
    });

    it('schedules ONLY selected topics in partial slice mode and never outputs 0 blocks when all dates passed', () => {
      const slice = ['tri_g_jk_reorg', 'tri_c_excel_formulas'];
      const res = compileHybridTriExamPlan({
        workspaceId: 'tri_exam_hybrid',
        lockedExamIds: ['jkbank_ba', 'jkssb_ja', 'jkpsi'],
        examDates: {
          jkbank_ba: '2026-10-01',
          jkssb_ja: '2026-10-15',
          jkpsi: '2026-11-01',
        },
        manualExamOrder: ['jkssb_ja', 'jkpsi', 'jkbank_ba'],
        todayIso: '2026-12-27',
        topics: TRI_EXAM_TOPICS,
        selectedTopicIds: slice,
        totalDays: 14,
        dailyMinutes: 180,
        mathsHeroEnabled: false,
      });
      expect(res.weights.usedAllPassedFallback).toBe(true);
      expect(res.scheduledTopicIds.sort()).toEqual(slice.sort());
      expect(res.blocks.length).toBeGreaterThan(0);
    });

    it('preserves existing DONE blocks when re-compiling', () => {
      const existingDone = {
        id: 'done_1',
        workspace_id: 'tri_exam_hybrid',
        day_index: 1,
        topic_id: 'tri_g_jk_reorg',
        title: 'J&K Reorg',
        subject: 'GA & J&K UT',
        mins: 45,
        status: 'DONE' as const,
        completed_at: 1700000000,
        pushed_from_day: null,
        class_number: null,
        is_custom: 0,
        block_kind: 'STUDY' as const,
        revision_step: null,
        track_kind: 'PRIMARY' as const,
      };
      const res = compileHybridTriExamPlan({
        workspaceId: 'tri_exam_hybrid',
        lockedExamIds: ['jkssb_ja', 'jkpsi'],
        examDates: { jkssb_ja: '2027-03-01', jkpsi: '2027-05-01' },
        todayIso: '2026-12-27',
        topics: TRI_EXAM_TOPICS,
        existingBlocks: [existingDone],
        totalDays: 14,
        dailyMinutes: 240,
      });
      expect(res.blocks.some((b) => b.id === 'done_1' && b.status === 'DONE')).toBe(true);
      expect(res.scheduledTopicIds).not.toContain('tri_g_jk_reorg');
    });
  });

  describe('triExamSeed & profile parsing integrity', () => {
    it('ensures 98 atomic single-chapter topics (zero Franken-bundles) with valid metadata, recommendedMins, jkp_constable, and LEGACY_TRI_TOPIC_MAP', () => {
      expect(TRI_EXAM_TOPICS).toHaveLength(98);
      const idSet = new Set(TRI_EXAM_TOPICS.map((tp) => tp.id));
      expect(idSet.size).toBe(98);
      // Zero legacy bundled Franken-topic IDs remain
      for (const legacyId of Object.keys(LEGACY_TRI_TOPIC_MAP)) {
        const targets = LEGACY_TRI_TOPIC_MAP[legacyId];
        expect(targets.length).toBeGreaterThan(0);
        if (targets.length > 1 || targets[0] !== legacyId) {
          expect(idSet.has(legacyId)).toBe(false);
        }
        for (const mappedId of targets) {
          expect(idSet.has(mappedId)).toBe(true);
        }
      }
      for (const tp of TRI_EXAM_TOPICS) {
        expect(tp.subtopics.length).toBeGreaterThan(0);
        expect(tp.exams.length).toBeGreaterThan(0);
        expect(tp.recommendedMins).toBeGreaterThanOrEqual(25);
        expect(tp.recommendedMins).toBeLessThanOrEqual(60);
        expect(tp.beyondSyllabusNote.trim().length).toBeGreaterThan(0);
        expect(tp.sourceLabel.trim().length).toBeGreaterThan(0);
        if (tp.subject === 'Quant & Maths') {
          expect(tp.mathsHeroStatus === 'COVERED' || tp.mathsHeroStatus === 'BEYOND_MH').toBe(true);
        }
      }
      const advUnits = TRI_EXAM_TOPICS.filter((tp) => tp.mathsHeroStatus === 'BEYOND_MH');
      expect(advUnits).toHaveLength(7);
      expect(TRI_EXAM_TOPICS.filter((tp) => tp.mathsHeroStatus !== 'COVERED')).toHaveLength(76);
      expect(TRI_EXAM_TOPICS.some((tp) => tp.exams.includes('jkp_constable'))).toBe(true);
      expect(TRI_EXAM_TOPICS.some((tp) => tp.id === 'tri_g_rti')).toBe(true);
      expect(TRI_EXAM_TOPICS.some((tp) => tp.id === 'tri_g_indus_water')).toBe(true);
    });

    it('parses and preserves profileLocked and tri-exam config safely', () => {
      const parsed = parseWorkspaceProfile(
        JSON.stringify({
          goalCategory: 'COMPETITIVE',
          profileLocked: true,
          lockedExamIds: ['jkbank_ba', 'jkssb_ja', 'jkpsi'],
          examDates: { jkbank_ba: '2027-02-01', jkssb_ja: null, jkpsi: 'bad-date' },
          manualExamOrder: ['jkbank_ba', 'jkpsi', 'jkssb_ja'],
          mathsHeroEnabled: true,
          mathsHeroWeekdays: [1, 2, 4, 5],
          mathsHeroStartClass: 12,
          enabledModules: {
            typingLab: true,
            petPstChecklist: true,
            pyqMocks: true,
            speedDrills: true,
          },
        }),
      );
      expect(parsed.profileLocked).toBe(true);
      expect(parsed.lockedExamIds).toEqual(['jkbank_ba', 'jkssb_ja', 'jkpsi']);
      expect(parsed.examDates).toEqual({ jkbank_ba: '2027-02-01', jkssb_ja: null });
      expect(parsed.mathsHeroStartClass).toBe(12);
      expect(parsed.enabledModules?.petPstChecklist).toBe(true);
    });

    it('chunks multi-hour topics (estHours >= 3.0) into ordered Part 1/k..Part k/k blocks with unique scheduledTopicIds', () => {
      const res = compileHybridTriExamPlan({
        workspaceId: 'tri_exam_hybrid',
        lockedExamIds: ['jkbank_ba'],
        todayIso: '2026-12-27',
        topics: TRI_EXAM_TOPICS,
        selectedTopicIds: ['tri_q_di_charts'],
        totalDays: 14,
        dailyMinutes: 180,
        mathsHeroEnabled: false,
      });
      const diBlocks = res.blocks.filter((b) => b.block_kind === 'STUDY' && b.topic_id === 'tri_q_di_charts');
      expect(diBlocks.length).toBeGreaterThanOrEqual(1);
      expect(res.scheduledTopicIds).toEqual(['tri_q_di_charts']);
      expect(res.trustReport.isZeroDrop).toBe(true);
      expect(res.trustReport.totalChunksCreated).toBe(diBlocks.length);
    });

    it('reports unscheduled topics and honest requiredDailyMins when budget is too tight (never drops silently)', () => {
      const tight = compileHybridTriExamPlan({
        workspaceId: 'tri_exam_hybrid',
        lockedExamIds: ['jkbank_ba', 'jkssb_ja', 'jkpsi'],
        todayIso: '2026-12-27',
        topics: TRI_EXAM_TOPICS,
        totalDays: 7,
        dailyMinutes: 60,
        mathsHeroEnabled: false,
      });
      expect(tight.trustReport.isZeroDrop).toBe(false);
      expect(tight.trustReport.unscheduledTopicIds.length).toBeGreaterThan(0);
      expect(tight.trustReport.requiredDailyMins).toBeGreaterThan(60);

      const ample = compileHybridTriExamPlan({
        workspaceId: 'tri_exam_hybrid',
        lockedExamIds: ['jkbank_ba', 'jkssb_ja', 'jkpsi'],
        todayIso: '2026-12-27',
        topics: TRI_EXAM_TOPICS,
        totalDays: 90,
        dailyMinutes: 300,
        mathsHeroEnabled: true,
      });
      expect(ample.trustReport.isZeroDrop).toBe(true);
      expect(ample.trustReport.unscheduledTopicIds).toHaveLength(0);
    });

    it('dynamically shifts priority after Exam #1 passes so Exam #2 takes over and rolls over tight revisions', () => {
      const res = compileHybridTriExamPlan({
        workspaceId: 'tri_exam_hybrid',
        lockedExamIds: ['jkbank_ba', 'jkssb_ja'],
        examDates: {
          jkbank_ba: '2027-01-04', // Day 9
          jkssb_ja: '2027-02-20',
        },
        todayIso: '2026-12-27',
        topics: TRI_EXAM_TOPICS,
        totalDays: 35,
        dailyMinutes: 180,
        mathsHeroEnabled: true,
      });
      expect(res.trustReport.revisionsQueued).toBeGreaterThan(0);
      // After day 10, study blocks should continue prioritizing JA topics cleanly
      const laterJaBlocks = res.blocks.filter(
        (b) => b.day_index >= 11 && b.block_kind === 'STUDY' && b.topic_id !== null,
      );
      expect(laterJaBlocks.length).toBeGreaterThan(0);
    });
  });

  describe('weekly timetable modes, calm preset & adaptive planner parity', () => {
    it('parses and preserves all 5 weekly timetable fields including paused 0-day subjects', () => {
      const parsed = parseWorkspaceProfile(
        JSON.stringify({
          goalCategory: 'COMPETITIVE',
          weeklyStudyMode: 'WEEKLY_TIMETABLE',
          subjectWeekdays: {
            'Maths Hero': [1, 2, 4, 5],
            Computers: [],
            English: [3, 6],
          },
          sequentialSubjectOrder: ['Reasoning', 'English', 'Computers'],
          revisionWeekday: 0,
          enableDailyRecap: true,
        }),
      );
      expect(parsed.weeklyStudyMode).toBe('WEEKLY_TIMETABLE');
      expect(parsed.subjectWeekdays).toEqual({
        'Maths Hero': [1, 2, 4, 5],
        Computers: [],
        English: [3, 6],
      });
      expect(parsed.sequentialSubjectOrder).toEqual(['Reasoning', 'English', 'Computers']);
      expect(parsed.revisionWeekday).toBe(0);
      expect(parsed.enableDailyRecap).toBe(true);
    });

    it('skips Computers & GA on Maths Hero class days under Calm Preset and aligns real calendar weekdays (Wed start)', () => {
      const preset = buildCalmWeekdayPreset(
        ['Maths Hero', 'Reasoning', 'English', 'Computers', 'GA & J&K UT'],
        true,
        [1, 2, 4, 5],
        0,
      );
      // 2026-12-30 is a Wednesday (3): Day 1=Wed(3), Day 2=Thu(4), Day 5=Sun(0)
      const res = compileHybridTriExamPlan({
        workspaceId: 'tri_exam_hybrid',
        lockedExamIds: ['jkbank_ba', 'jkssb_ja', 'jkpsi'],
        todayIso: '2026-12-30',
        startDateIso: '2026-12-30',
        topics: TRI_EXAM_TOPICS,
        totalDays: 14,
        dailyMinutes: 300,
        mathsHeroEnabled: true,
        mathsHeroWeekdays: [1, 2, 4, 5],
        weeklyStudyMode: 'WEEKLY_TIMETABLE',
        subjectWeekdays: preset,
        revisionWeekday: 0,
        enableDailyRecap: true,
      });

      // Day 2 = Thursday (Maths Hero day): NO Computers or GA & J&K UT
      const thuBlocks = res.blocks.filter((b) => b.day_index === 2);
      expect(thuBlocks.some((b) => b.subject === 'Maths Hero')).toBe(true);
      expect(thuBlocks.some((b) => b.subject === 'Computers')).toBe(false);
      expect(thuBlocks.some((b) => b.subject === 'GA & J&K UT')).toBe(false);
      expect(thuBlocks.some((b) => b.title === '15m daily recap')).toBe(true);

      // Day 1 = Wednesday (off-day): NO Maths Hero
      const wedBlocks = res.blocks.filter((b) => b.day_index === 1);
      expect(wedBlocks.some((b) => b.subject === 'Maths Hero')).toBe(false);
      expect(wedBlocks.some((b) => b.title === '15m daily recap')).toBe(true);

      // Day 5 = Sunday (revision day): zero new chapter STUDY blocks (only Mock/Review or Weekly Revision), zero duplicate 15m recap
      const sunBlocks = res.blocks.filter((b) => b.day_index === 5);
      expect(sunBlocks.some((b) => b.topic_id !== null && b.block_kind === 'STUDY')).toBe(false);
      expect(sunBlocks.some((b) => b.title === '15m daily recap')).toBe(false);
    });

    it('skips paused 0-day subjects cleanly without dropping other subjects', () => {
      const res = compileHybridTriExamPlan({
        workspaceId: 'tri_exam_hybrid',
        lockedExamIds: ['jkssb_ja'],
        todayIso: '2026-12-28', // Monday
        startDateIso: '2026-12-28',
        topics: TRI_EXAM_TOPICS,
        totalDays: 14,
        dailyMinutes: 240,
        mathsHeroEnabled: false,
        weeklyStudyMode: 'WEEKLY_TIMETABLE',
        subjectWeekdays: {
          'Quant & Maths': [1, 3, 5],
          Reasoning: [1, 3, 5],
          English: [2, 4, 6],
          Computers: [], // paused
          'GA & J&K UT': [2, 4, 6],
        },
        revisionWeekday: 0,
        enableDailyRecap: true,
      });

      expect(res.blocks.some((b) => b.subject === 'Computers')).toBe(false);
      expect(res.blocks.some((b) => b.subject === 'English')).toBe(true);
    });

    it('runs SEQUENTIAL_SUBJECT one subject at a time while keeping Maths Hero on its chosen days', () => {
      const res = compileHybridTriExamPlan({
        workspaceId: 'tri_exam_hybrid',
        lockedExamIds: ['jkssb_ja'],
        todayIso: '2026-12-28', // Monday
        startDateIso: '2026-12-28',
        topics: TRI_EXAM_TOPICS,
        totalDays: 14,
        dailyMinutes: 240,
        mathsHeroEnabled: true,
        mathsHeroWeekdays: [1, 2, 4, 5],
        weeklyStudyMode: 'SEQUENTIAL_SUBJECT',
        sequentialSubjectOrder: ['English', 'Computers', 'Reasoning', 'GA & J&K UT'],
        revisionWeekday: 0,
        enableDailyRecap: true,
      });

      const day1 = res.blocks.filter((b) => b.day_index === 1 && b.block_kind === 'STUDY');
      expect(day1.some((b) => b.subject === 'Maths Hero')).toBe(true);
      const nonMhSubjectsDay1 = day1.filter((b) => b.subject !== 'Maths Hero').map((b) => b.subject);
      expect(new Set(nonMhSubjectsDay1).size).toBeLessThanOrEqual(1);
      expect(nonMhSubjectsDay1[0]).toBe('English');
    });

    it('runs ALL_DAILY across active subjects on study days and respects lockedDays', () => {
      const res = compileHybridTriExamPlan({
        workspaceId: 'tri_exam_hybrid',
        lockedExamIds: ['jkbank_ba', 'jkssb_ja'],
        todayIso: '2026-12-28', // Monday
        startDateIso: '2026-12-28',
        topics: TRI_EXAM_TOPICS,
        totalDays: 14,
        dailyMinutes: 240,
        mathsHeroEnabled: false,
        weeklyStudyMode: 'ALL_DAILY',
        revisionWeekday: 0,
        enableDailyRecap: false,
        lockedDays: [2],
      });

      const day1Subjects = new Set(
        res.blocks.filter((b) => b.day_index === 1 && b.block_kind === 'STUDY').map((b) => b.subject),
      );
      expect(day1Subjects.size).toBeGreaterThanOrEqual(2);
      expect(res.blocks.filter((b) => b.day_index === 2)).toHaveLength(0);
    });

    it('enforces weekday rules, Sunday revision skip, and 15m Daily Recap in buildAdaptiveStudyPlan', () => {
      const sampleTopics: DbCanonicalTopicRow[] = [
        {
          id: 't_eng',
          title: 'Reading Comprehension',
          subject: 'English',
          yield_marks: 5,
          est_hours: 1,
          mastery_status: 'TODO',
          skipped: 0,
          pdf_uri: null,
          pdf_page: null,
          subtopics_json: '[]',
          subtopics_done_json: '[]',
        },
        {
          id: 't_comp',
          title: 'MS Word',
          subject: 'Computers',
          yield_marks: 3,
          est_hours: 1,
          mastery_status: 'TODO',
          skipped: 0,
          pdf_uri: null,
          pdf_page: null,
          subtopics_json: '[]',
          subtopics_done_json: '[]',
        },
      ];
      // Start 2026-12-28 (Monday = 1): Day 1=Mon, Day 2=Tue, Day 7=Sun
      const res = buildAdaptiveStudyPlan({
        workspaceId: 'ws1',
        canonicalTopics: sampleTopics,
        workspaceTopicIds: ['t_eng', 't_comp'],
        subtopics: [],
        concepts: [],
        practiceRecords: [],
        existingBlocks: [],
        startDay: 1,
        targetDays: 10,
        dailyMinsBudget: 120,
        startDateIso: '2026-12-28',
        weeklyStudyMode: 'WEEKLY_TIMETABLE',
        subjectWeekdays: { English: [1], Computers: [3] },
        revisionWeekday: 0,
        enableDailyRecap: true,
      });

      const engDays = res.blocks.filter((b) => b.topic_id === 't_eng').map((b) => b.day_index);
      const compDays = res.blocks.filter((b) => b.topic_id === 't_comp').map((b) => b.day_index);
      expect(engDays).toEqual([1]); // Monday
      expect(compDays).toEqual([3]); // Wednesday
      expect(res.blocks.filter((b) => b.day_index === 7)).toHaveLength(0); // Sunday skipped
      expect(res.blocks.some((b) => b.day_index === 1 && b.title === '15m daily recap')).toBe(true);
    });
  });
});
