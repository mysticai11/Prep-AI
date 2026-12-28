import { describe, expect, it } from 'vitest';
import {
  buildClassTestDaySessions,
  buildPersonalSchedule,
  computeNextRevisionDate,
  evaluatePlanPace,
  normalizeClassTestTitle,
  resolveTopicLivingState,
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

describe('Living Planner Engine (4-stage, roadmap, overrides, even class-test spread)', () => {
  it('upgrades legacy 2b923ad topics safely with smart S/M/L/HABIT defaults', () => {
    const habit = resolveTopicLivingState(
      { id: 'rc', title: 'Reading Comprehension', subject: 'English', recommendedMins: 50, isDone: false },
      undefined,
      false,
    );
    const large = resolveTopicLivingState(
      { id: 'h1', title: 'J&K History & Rajatarangini', subject: 'GA & J&K UT', recommendedMins: 45, isDone: false },
      undefined,
      false,
    );
    const doneLegacy = resolveTopicLivingState(
      { id: 'd1', title: 'Articles (A, An, The)', subject: 'English', recommendedMins: 25, isDone: true },
      undefined,
      false,
    );
    expect(habit.sizeTier).toBe('HABIT');
    expect(habit.stage).toBe('HABIT_ACTIVE');
    expect(large.sizeTier).toBe('L');
    expect(large.stage).toBe('UNTOUCHED');
    expect(doneLegacy.stage).toBe('LEARNED');
  });

  it('keeps IN_PROGRESS chapter sticky #1 on subsequent weekdays', () => {
    const res = buildPersonalSchedule({
      role: 'his_competitive',
      todayIso: '2026-12-28', // Monday
      horizonDays: 6,
      subjectWeekdays: { Maths: [], Reasoning: [], English: [1, 3, 5], 'GA & J&K UT': [], Computers: [] },
      topics: [
        { id: 'e1', title: 'Prepositions', subject: 'English', recommendedMins: 40, exams: ['jkssb_ja'], isDone: false },
        { id: 'e2', title: 'Articles (A, An, The)', subject: 'English', recommendedMins: 25, exams: ['jkssb_ja'], isDone: false },
      ],
      topicStates: {
        e1: {
          sizeTier: 'M',
          stage: 'IN_PROGRESS',
          sessionsLogged: 1,
          minutesLogged: 45,
          practiceSetsDone: 0,
          lastStudiedDate: '2026-12-26',
          learnedDate: null,
          revisionCount: 0,
          nextRevisionDate: null,
        },
      },
    });
    const mon = res.days[0].cards.find((c) => c.kind === 'SELF_STUDY');
    const wed = res.days[2].cards.find((c) => c.kind === 'SELF_STUDY');
    expect(mon?.topicId).toBe('e1');
    expect(wed?.topicId).toBe('e1');
    expect(mon?.note).toContain('Day 2');
  });

  it('schedules normal D+3/D+7/D+14/D+30 and weak D+1/D+3/D+7/D+14 spaced revisions', () => {
    expect(computeNextRevisionDate('2026-12-28', 0, false)).toBe('2026-12-31');
    expect(computeNextRevisionDate('2026-12-28', 1, false)).toBe('2027-01-04');
    expect(computeNextRevisionDate('2026-12-28', 2, false)).toBe('2027-01-11');
    expect(computeNextRevisionDate('2026-12-28', 3, false)).toBe('2027-01-27');

    expect(computeNextRevisionDate('2026-12-28', 0, true)).toBe('2026-12-29');
    expect(computeNextRevisionDate('2026-12-28', 1, true)).toBe('2026-12-31');
    expect(computeNextRevisionDate('2026-12-28', 2, true)).toBe('2027-01-04');
    expect(computeNextRevisionDate('2026-12-28', 3, true)).toBe('2027-01-11');
  });

  it('caps rotating HABIT cards to max 1 per weekday and adds Typing when jkssb_ja active', () => {
    const res = buildPersonalSchedule({
      role: 'his_competitive',
      todayIso: '2026-12-28', // Monday
      horizonDays: 3,
      lockedExamIds: ['jkssb_ja'],
      topics: [
        { id: 'rc', title: 'Reading Comprehension', subject: 'English', recommendedMins: 30, exams: ['jkssb_ja'], isDone: false },
        { id: 'cl', title: 'Cloze Test', subject: 'English', recommendedMins: 30, exams: ['jkssb_ja'], isDone: false },
      ],
    });
    const habitsToday = res.todayCards.filter((c) => c.kind === 'HABIT');
    const typingToday = res.todayCards.filter((c) => c.kind === 'TYPING');
    expect(habitsToday).toHaveLength(1);
    expect(typingToday).toHaveLength(1);
  });

  it('normalizes duplicate Class Test titles and spreads sessions evenly without Day-1 dumping', () => {
    expect(normalizeClassTestTitle('Class Test: Class Test nursing')).toBe('nursing');
    expect(normalizeClassTestTitle('Class Test: Pharmacology Unit 2')).toBe('Pharmacology Unit 2');

    const spread = buildClassTestDaySessions({
      milestoneId: 'ct1',
      testTitle: 'Class Test: Class Test MSN',
      testDate: '2027-01-05',
      todayIso: '2026-12-28',
      horizonDays: 8,
      topics: [
        { id: 'u1', title: 'Unit 1', subject: 'MSN', recommendedMins: 60, isDone: false },
        { id: 'u2', title: 'Unit 2', subject: 'MSN', recommendedMins: 60, isDone: false },
        { id: 'u3', title: 'Unit 3', subject: 'MSN', recommendedMins: 60, isDone: false },
      ],
    });
    expect(spread.cleanTitle).toBe('MSN');
    expect(spread.sessionsByDay.get('2026-12-28')?.length).toBe(1);
    const filledDates = Array.from(spread.sessionsByDay.keys());
    expect(filledDates.length).toBe(7);
    expect(
      Array.from(spread.sessionsByDay.values()).some((cards) =>
        cards.some((c) => c.title === 'Quick Recap & PYQs'),
      ),
    ).toBe(true);
  });

  it('supports HALF mode during Her Class Test without hiding main semester items', () => {
    const res = buildPersonalSchedule({
      role: 'her_nursing',
      todayIso: '2026-12-28',
      horizonDays: 5,
      nursingSemester: 3,
      topics: [
        { id: 'n1', title: 'Test Unit', subject: 'MSN', recommendedMins: 60, isDone: false },
        { id: 'n2', title: 'Other Sem Unit', subject: 'Pharm', recommendedMins: 45, isDone: false },
      ],
      activeClassTestMode: {
        milestoneId: 'ct_half',
        title: 'Unit 1 Test',
        kind: 'CLASS_TEST',
        testDate: '2027-01-02',
        startedAtDate: '2026-12-28',
        pausedFromDayIndex: 1,
        topicIds: ['n1'],
        mainPlanBehavior: 'HALF',
      },
    });
    expect(res.mainPlanOnHold).toBe(false);
    expect(res.todayCards.some((c) => c.kind === 'CLASS_TEST_TOPIC')).toBe(true);
    expect(res.todayCards.some((c) => c.kind === 'SEMESTER_TOPIC')).toBe(true);
  });

  it('preserves manual day overrides verbatim and applies Light Day + Swap on Today', () => {
    const res = buildPersonalSchedule({
      role: 'his_competitive',
      todayIso: '2026-12-28',
      horizonDays: 3,
      lightDayDate: '2026-12-28',
      todaySwappedOut: { dateIso: '2026-12-28', topicIds: ['e1'] },
      manualDayOverrides: {
        '2026-12-29': [
          { id: 'm1', title: 'Custom Mock Review', subject: 'Mock', plannedMins: 55, done: false },
        ],
      },
      topics: [
        { id: 'e1', title: 'Prepositions', subject: 'English', recommendedMins: 40, exams: ['jkssb_ja'], isDone: false },
        { id: 'e2', title: 'Articles (A, An, The)', subject: 'English', recommendedMins: 25, exams: ['jkssb_ja'], isDone: false },
      ],
    });
    expect(res.lightDayActive).toBe(true);
    expect(res.todayCards.length).toBeLessThanOrEqual(2);
    expect(res.todayCards.some((c) => c.topicId === 'e1')).toBe(false);
    expect(res.days[1].isManualOverride).toBe(true);
    expect(res.days[1].cards[0].title).toBe('Custom Mock Review');
    expect(res.days[1].cards[0].mins).toBe(55);
  });

  it('computes 3-phase roadmap and self-calibrating stats accurately', () => {
    const res = buildPersonalSchedule({
      role: 'his_competitive',
      todayIso: '2026-12-28',
      horizonDays: 7,
      lockedExamIds: ['jkbank_ba'],
      examDates: { jkbank_ba: '2027-01-12' },
      topics: [
        { id: 't1', title: 'Prepositions', subject: 'English', recommendedMins: 40, exams: ['jkbank_ba'], isDone: false },
        { id: 't2', title: 'Articles (A, An, The)', subject: 'English', recommendedMins: 25, exams: ['jkbank_ba'], isDone: true },
      ],
      topicStates: {
        t2: {
          sizeTier: 'S',
          stage: 'LEARNED',
          sessionsLogged: 1,
          minutesLogged: 30,
          practiceSetsDone: 0,
          lastStudiedDate: '2026-12-27',
          learnedDate: '2026-12-27',
          revisionCount: 1,
          nextRevisionDate: '2027-01-03',
          isWeak: true,
        },
      },
    });
    expect(res.roadmap.phases).toHaveLength(3);
    expect(res.roadmap.activePhaseIndex).toBe(1);
    expect(res.stats.totalChapters).toBe(2);
    expect(res.stats.learnedCount).toBe(1);
    expect(res.stats.learnedPercent).toBe(50);
    expect(res.stats.revisedPercent).toBe(50);
    expect(res.stats.weakCount).toBe(1);
    expect(res.stats.projectedFinishDate).not.toBeNull();
  });

  it('never spawns infinite cards on Today when His Habit or self-study slot is completed', () => {
    const res = buildPersonalSchedule({
      role: 'his_competitive',
      todayIso: '2026-12-29', // Tuesday
      horizonDays: 3,
      subjectWeekdays: { Maths: [], Reasoning: [], English: [2], 'GA & J&K UT': [2], Computers: [] },
      topics: [
        { id: 'e1', title: 'Prepositions', subject: 'English', recommendedMins: 40, exams: ['jkssb_ja'], isDone: false },
        { id: 'e2', title: 'Articles (A, An, The)', subject: 'English', recommendedMins: 25, exams: ['jkssb_ja'], isDone: false },
        { id: 'rc', title: 'Reading Comprehension', subject: 'English', recommendedMins: 25, exams: ['jkssb_ja'], isDone: false },
        { id: 'cl', title: 'Cloze Test', subject: 'English', recommendedMins: 25, exams: ['jkssb_ja'], isDone: false },
      ],
      completedHistory: [
        { id: 'h1', dateIso: '2026-12-29', subject: 'English', title: 'Reading Comprehension', topicId: 'rc', kind: 'HABIT', mins: 25 },
        { id: 's1', dateIso: '2026-12-29', subject: 'English', title: 'Prepositions', topicId: 'e1', kind: 'SELF_STUDY', mins: 40 },
      ],
    });
    expect(res.todayCards.filter((c) => c.kind === 'HABIT' && !c.isDone)).toHaveLength(0);
    expect(res.todayCards.filter((c) => c.kind === 'SELF_STUDY' && c.subject === 'English' && !c.isDone)).toHaveLength(0);
  });

  it('keeps Habits strictly on their matching subjectWeekdays only', () => {
    const res = buildPersonalSchedule({
      role: 'his_competitive',
      todayIso: '2026-12-29', // Tuesday (2)
      horizonDays: 1,
      subjectWeekdays: { Maths: [], Reasoning: [], English: [1, 3, 5], 'GA & J&K UT': [], Computers: [2] },
      topics: [
        { id: 'rc', title: 'Reading Comprehension', subject: 'English', recommendedMins: 25, exams: ['jkssb_ja'], isDone: false },
      ],
    });
    expect(res.todayCards.filter((c) => c.kind === 'HABIT')).toHaveLength(0);
  });

  it('strictly hides Maths and Reasoning topics from His Today even if present in history', () => {
    const res = buildPersonalSchedule({
      role: 'his_competitive',
      todayIso: '2026-12-29',
      horizonDays: 2,
      completedHistory: [
        { id: 'lec_m', dateIso: '2026-12-29', subject: 'Maths', title: 'Maths Hero', kind: 'LECTURE', mins: 60 },
        { id: 'bad_m', dateIso: '2026-12-29', subject: 'Quant & Maths', title: 'Percentage', topicId: 'tri_q_pct', kind: 'SELF_STUDY', mins: 45 },
      ],
      topics: [],
    });
    expect(res.todayCards.some((c) => c.title === 'Percentage')).toBe(false);
    expect(res.todayCards.some((c) => c.kind === 'LECTURE' && c.subject === 'Maths')).toBe(true);
  });

  it('interleaves Her Nursing subjects and holds fixed daily denominator on Today', () => {
    const res = buildPersonalSchedule({
      role: 'her_nursing',
      todayIso: '2026-12-29', // Tuesday
      horizonDays: 4,
      nursingSemester: 3,
      dailyMinutes: 120, // target 3 atomic topics/day
      topics: [
        { id: 'm1', title: 'Unit 1 · Intro', subject: 'Micro & IC', recommendedMins: 40, isDone: false, priorityOrder: 1 },
        { id: 'm2', title: 'Unit 1 · History', subject: 'Micro & IC', recommendedMins: 40, isDone: false, priorityOrder: 2 },
        { id: 'a1', title: 'Unit 1 · Assessment', subject: 'AHN-I', recommendedMins: 40, isDone: false, priorityOrder: 3 },
        { id: 'p1', title: 'Unit 1 · Cell Injury', subject: 'Path-I', recommendedMins: 40, isDone: false, priorityOrder: 4 },
        { id: 'ph1', title: 'Unit 1 · Intro', subject: 'Pharm-I', recommendedMins: 40, isDone: false, priorityOrder: 5 },
      ],
      completedHistory: [
        { id: 'done1', dateIso: '2026-12-29', subject: 'Micro & IC', title: 'Unit 1 · Intro', topicId: 'm1', kind: 'SEMESTER_TOPIC', mins: 40 },
      ],
    });
    expect(res.todayCards).toHaveLength(3); // 1 done + 2 pending = fixed 3!
    const subjectsToday = new Set(res.todayCards.map((c) => c.subject));
    expect(subjectsToday.size).toBeGreaterThanOrEqual(2);
  });

  it('isolates paused Class Test Today from earlier Main Plan completed blocks and uses totalSessions for pace', () => {
    const res = buildPersonalSchedule({
      role: 'her_nursing',
      todayIso: '2026-12-29',
      horizonDays: 4,
      nursingSemester: 3,
      topics: [
        { id: 't1', title: 'Test Unit A', subject: 'AHN-I', recommendedMins: 130, isDone: false },
        { id: 'other', title: 'Unrelated Unit', subject: 'Path-I', recommendedMins: 45, isDone: false },
      ],
      completedHistory: [
        { id: 'main_done', dateIso: '2026-12-29', subject: 'Path-I', title: 'Unrelated Unit', topicId: 'other', kind: 'SEMESTER_TOPIC', mins: 45 },
      ],
      activeClassTestMode: {
        milestoneId: 'ct_iso',
        title: 'AHN Test',
        kind: 'CLASS_TEST',
        testDate: '2027-01-03',
        startedAtDate: '2026-12-29',
        pausedFromDayIndex: 1,
        topicIds: ['t1'],
        mainPlanBehavior: 'PAUSE',
      },
    });
    expect(res.todayCards.some((c) => c.topicId === 'other')).toBe(false);
    expect(res.pace.topicCount).toBe(2); // 130m expanded into 2 sessions!
  });
});
