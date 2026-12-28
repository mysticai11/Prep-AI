import { describe, expect, it } from 'vitest';
import {
  buildPersonalSchedule,
  evaluatePlanPace,
  type CompletedHistoryItem,
  type PersonalTopicInput,
} from '../core/planner/personalPlanner';
import { TRI_EXAM_TOPICS } from '../seeds/triExam/triExamSeed';

const HIS_TOPICS: PersonalTopicInput[] = TRI_EXAM_TOPICS.map((tp, idx) => ({
  id: tp.id,
  title: tp.title,
  subject: tp.subject,
  recommendedMins: tp.recommendedMins,
  exams: tp.exams,
  isDone: false,
  priorityOrder: idx + 1,
}));

const NURSING_TOPICS: PersonalTopicInput[] = [
  { id: 'n1', title: 'Fluid & Electrolytes', subject: 'MSN-I', recommendedMins: 45, isDone: false, priorityOrder: 1 },
  { id: 'n2', title: 'Shock Management', subject: 'MSN-I', recommendedMins: 45, isDone: false, priorityOrder: 2 },
  { id: 'n3', title: 'Bacteria Classification', subject: 'Micro', recommendedMins: 40, isDone: false, priorityOrder: 3 },
  { id: 'n4', title: 'Sterilization Methods', subject: 'Micro', recommendedMins: 40, isDone: false, priorityOrder: 4 },
  { id: 'n5', title: 'Drug Metabolism', subject: 'Pharm', recommendedMins: 45, isDone: false, priorityOrder: 5 },
  { id: 'n6', title: 'Cell Injury', subject: 'Patho', recommendedMins: 45, isDone: false, priorityOrder: 6 },
];

describe('evaluatePlanPace', () => {
  it('flags UNDERLOADED when plenty of spare days remain', () => {
    const res = evaluatePlanPace({
      role: 'his_competitive',
      topicCount: 3,
      totalRecommendedMins: 120,
      targetDays: 20,
      studyDaysPerWeek: 6,
    });
    expect(res.status).toBe('UNDERLOADED');
    expect(res.headline).toBe('Plenty of spare days');
    expect(res.suggestion).toContain('more topics');
  });

  it('flags OVERLOADED when daily load exceeds calm limits', () => {
    const res = evaluatePlanPace({
      role: 'his_competitive',
      topicCount: 16,
      totalRecommendedMins: 640,
      targetDays: 3,
      studyDaysPerWeek: 6,
    });
    expect(res.status).toBe('OVERLOADED');
    expect(res.headline).toBe('Tight pace — might feel heavy');
    expect(res.suggestion).toContain('Trim to');
  });

  it('returns BALANCED for a steady self-study pace', () => {
    const res = evaluatePlanPace({
      role: 'his_competitive',
      topicCount: 10,
      totalRecommendedMins: 400,
      targetDays: 10,
      studyDaysPerWeek: 6,
    });
    expect(res.status).toBe('BALANCED');
    expect(res.headline).toBe('Comfortable, steady pace');
  });
});

describe('buildPersonalSchedule — His Mode', () => {
  it('never emits Maths or Reasoning syllabus topics on Today or Plan (lecture cards only)', () => {
    const res = buildPersonalSchedule({
      role: 'his_competitive',
      todayIso: '2026-12-28', // Monday
      horizonDays: 7,
      topics: HIS_TOPICS,
      lockedExamIds: ['jkbank_ba', 'jkssb_ja', 'jkpsi', 'jkp_constable'],
      mathsHeroLabel: 'Maths Hero',
      reasoningCourseLabel: 'Reasoning — Sachin Sir',
      subjectWeekdays: {
        Maths: [1, 2, 4, 5],
        Reasoning: [1, 2, 4, 5],
        English: [1, 3, 5],
        'GA & J&K UT': [2, 4, 6],
        Computers: [3, 6],
      },
      revisionWeekday: 0,
    });

    const mon = res.days[0];
    expect(mon.cards.some((c) => c.kind === 'LECTURE' && c.title === 'Maths Hero')).toBe(true);
    expect(mon.cards.some((c) => c.kind === 'LECTURE' && c.title === 'Reasoning — Sachin Sir')).toBe(true);
    expect(mon.cards.filter((c) => c.subject === 'English' && c.kind === 'SELF_STUDY')).toHaveLength(1);

    for (const day of res.days) {
      for (const card of day.cards) {
        if (card.subject === 'Maths' || card.subject === 'Reasoning' || card.subject === 'Quant & Maths') {
          expect(card.kind).toBe('LECTURE');
          expect(card.topicId).toBeNull();
        }
      }
    }

    // Sunday = Day index 6 (2027-01-03)
    const sun = res.days[6];
    expect(sun.isRevisionDay).toBe(true);
    expect(sun.cards).toHaveLength(1);
    expect(sun.cards[0].kind).toBe('REVISION_MOCK');
  });

  it('uses activeBatchTopicIds strictly and reports batchComplete when all batch topics are done', () => {
    const batch = ['tri_e_articles', 'tri_c_cloud'];
    const activeRes = buildPersonalSchedule({
      role: 'his_competitive',
      todayIso: '2026-12-28', // Monday
      horizonDays: 7,
      topics: HIS_TOPICS,
      activeBatchTopicIds: batch,
      activeBatchTargetDays: 5,
    });
    expect(activeRes.batchComplete).toBe(false);
    const selfTopics = activeRes.days
      .flatMap((d) => d.cards)
      .filter((c) => c.kind === 'SELF_STUDY')
      .map((c) => c.topicId);
    expect(selfTopics.sort()).toEqual(batch.sort());

    const doneTopics = HIS_TOPICS.map((tp) =>
      batch.includes(tp.id) ? { ...tp, isDone: true } : tp,
    );
    const doneRes = buildPersonalSchedule({
      role: 'his_competitive',
      todayIso: '2026-12-28',
      horizonDays: 7,
      topics: doneTopics,
      activeBatchTopicIds: batch,
      activeBatchTargetDays: 5,
    });
    expect(doneRes.batchComplete).toBe(true);
  });

  it('prioritizes nearest upcoming exam and ignores passed exam dates', () => {
    const res = buildPersonalSchedule({
      role: 'his_competitive',
      todayIso: '2026-12-28', // Monday
      horizonDays: 7,
      topics: HIS_TOPICS,
      lockedExamIds: ['jkbank_ba', 'jkssb_ja', 'jkpsi', 'jkp_constable'],
      examDates: {
        jkbank_ba: '2026-12-01', // passed
        jkp_constable: '2027-01-10', // nearest upcoming
        jkssb_ja: '2027-04-01',
        jkpsi: '2027-06-01',
      },
      revisionWeekday: 0,
    });

    const firstEnglish = res.days
      .flatMap((d) => d.cards)
      .find((c) => c.kind === 'SELF_STUDY' && c.subject === 'English');
    expect(firstEnglish?.topicId).toBeDefined();
    const seed = TRI_EXAM_TOPICS.find((t) => t.id === firstEnglish?.topicId);
    expect(seed?.exams).toContain('jkp_constable');
  });

  it('keeps today completed lectures visible in todayCards and surfaces recent titles on Sunday revision', () => {
    const history: CompletedHistoryItem[] = [
      { id: 'lec_maths_2026-12-28', dateIso: '2026-12-28', subject: 'Maths', title: 'Maths Hero', kind: 'LECTURE', mins: 60 },
      { id: 'done_eng', dateIso: '2026-12-27', subject: 'English', title: 'Prepositions', topicId: 'tri_e_prepositions', kind: 'SELF_STUDY', mins: 40 },
    ];
    const res = buildPersonalSchedule({
      role: 'his_competitive',
      todayIso: '2026-12-28',
      horizonDays: 7,
      topics: HIS_TOPICS,
      completedHistory: history,
    });

    const doneMaths = res.todayCards.find((c) => c.subject === 'Maths');
    expect(doneMaths?.isDone).toBe(true);
    const sun = res.days[6];
    expect(sun.cards[0].note).toContain('Prepositions');
  });
});

describe('buildPersonalSchedule — Her Mode', () => {
  it('holds Main Semester Plan during active Class Test Mode and flags morning-after prompt', () => {
    const res = buildPersonalSchedule({
      role: 'her_nursing',
      todayIso: '2026-12-28',
      horizonDays: 7,
      nursingSemester: 3,
      topics: NURSING_TOPICS,
      activeClassTestMode: {
        milestoneId: 'ms_1',
        title: 'MSN Test 1',
        kind: 'CLASS_TEST',
        testDate: '2026-12-31',
        startedAtDate: '2026-12-28',
        pausedFromDayIndex: 1,
        topicIds: ['n1', 'n2'],
      },
    });

    expect(res.mainPlanOnHold).toBe(true);
    expect(res.classTestEndedPrompt).toBe(false);
    const allCards = res.days.flatMap((d) => d.cards);
    expect(allCards.some((c) => c.topicId === 'n3')).toBe(false);
    expect(allCards.some((c) => c.kind === 'REVISION_MOCK' && c.title === 'Final Revision & Practice')).toBe(true);

    const morningAfter = buildPersonalSchedule({
      role: 'her_nursing',
      todayIso: '2027-01-01',
      horizonDays: 3,
      nursingSemester: 3,
      topics: NURSING_TOPICS,
      activeClassTestMode: {
        milestoneId: 'ms_1',
        title: 'MSN Test 1',
        kind: 'CLASS_TEST',
        testDate: '2026-12-31',
        startedAtDate: '2026-12-28',
        pausedFromDayIndex: 1,
        topicIds: ['n1', 'n2'],
      },
    });
    expect(morningAfter.classTestEndedPrompt).toBe(true);
  });

  it('returns empty calm schedule when paused for travel', () => {
    const res = buildPersonalSchedule({
      role: 'her_nursing',
      todayIso: '2026-12-28',
      nursingSemester: 3,
      semesterExamDate: '2027-05-18',
      vacationPaused: true,
      topics: NURSING_TOPICS,
    });

    expect(res.pausedForTravel).toBe(true);
    expect(res.todayCards).toHaveLength(0);
    expect(res.days).toHaveLength(0);
    expect(res.summaryLine).toContain('Paused for travel');
  });

  it('spreads semester topics before final revision reserve and emits Weekly Revision on Sunday', () => {
    const res = buildPersonalSchedule({
      role: 'her_nursing',
      todayIso: '2026-12-28', // Monday
      horizonDays: 10,
      nursingSemester: 3,
      semesterExamDate: '2027-01-25',
      topics: NURSING_TOPICS,
      revisionWeekday: 0,
    });

    expect(res.mainPlanOnHold).toBe(false);
    expect(res.pausedForTravel).toBe(false);
    const sun = res.days[6];
    expect(sun.isRevisionDay).toBe(true);
    expect(sun.cards[0].title).toBe('Weekly Revision & Mock');
    expect(res.days.flatMap((d) => d.cards).some((c) => c.kind === 'SEMESTER_TOPIC')).toBe(true);
  });
});
