import { describe, expect, it } from 'vitest';
import {
  buildPointStudyPlan,
  computePlanProgress,
  enumerateStudyDates,
  rebalanceMissedPlanSessions,
} from '../core/studyPlanEngine';

function makePoints(subject: string, topicId: string, count: number) {
  return Array.from({ length: count }, (_, i) => ({
    topicId,
    subject,
    unitTitle: `${subject} Unit`,
    point: `${topicId}_P${i + 1}`,
  }));
}

describe('P2 studyPlanEngine — point-level weekday spreader', () => {
  it('7 points over 30 days uses first 7 study days and sets finishesEarlyDateIso', () => {
    const items = makePoints('Pharm-I', 'u1', 7);
    const plan = buildPointStudyPlan({
      items,
      startDateIso: '2027-01-01',
      targetDateIso: '2027-01-30',
      startDayIndex: 1,
      studyWeekdays: [0, 1, 2, 3, 4, 5, 6],
      minsPerPoint: 15,
    });
    expect(plan.activeDaysUsed).toBe(7);
    expect(plan.finishesEarlyDateIso).toBe('2027-01-07');
    expect(plan.overTwoHours).toBe(false);
    const scheduled = plan.sessions.flatMap((s) => s.points);
    expect(scheduled.length).toBe(7);
    expect(new Set(scheduled).size).toBe(7);
  });

  it('100 points over 7 days flags overTwoHours and suggests a calmer target date', () => {
    const items = makePoints('AHN-I', 'u4', 100);
    const plan = buildPointStudyPlan({
      items,
      startDateIso: '2027-01-01',
      targetDateIso: '2027-01-07',
      startDayIndex: 1,
      studyWeekdays: [0, 1, 2, 3, 4, 5, 6],
      minsPerPoint: 15,
    });
    expect(plan.overTwoHours).toBe(true);
    expect(plan.suggestedTargetDateIso).not.toBeNull();
    const scheduled = plan.sessions.flatMap((s) => s.points);
    expect(scheduled.length).toBe(100);
    expect(new Set(scheduled).size).toBe(100);
  });

  it('schedules strictly on the chosen weekday (1 day a week: Sundays)', () => {
    const dates = enumerateStudyDates('2027-01-01', '2027-01-31', [0]);
    expect(dates.length).toBe(5);
    for (const d of dates) {
      const [y, m, day] = d.split('-').map(Number);
      expect(new Date(y, m - 1, day, 12, 0, 0).getDay()).toBe(0);
    }
  });

  it('rotates multiple subjects across days and groups neighbouring points of the same unit', () => {
    const items = [
      ...makePoints('Pharm-I', 'ph1', 6),
      ...makePoints('Path-I', 'pa1', 6),
    ];
    const plan = buildPointStudyPlan({
      items,
      startDateIso: '2027-01-01',
      targetDateIso: '2027-01-04',
      startDayIndex: 1,
      studyWeekdays: [0, 1, 2, 3, 4, 5, 6],
      minsPerPoint: 20,
    });
    const scheduled = plan.sessions.flatMap((s) => s.points);
    expect(scheduled.length).toBe(12);
    expect(new Set(scheduled).size).toBe(12);
    const day1Subjects = new Set(plan.sessions.filter((s) => s.dayIndex === 1).map((s) => s.subject));
    expect(day1Subjects.size).toBe(2);
  });

  it('rebalances missed PENDING sessions forward and flags past target dates', () => {
    const blocks = [
      { id: 'b1', day_index: 1, status: 'DONE' as const },
      { id: 'b2', day_index: 2, status: 'PENDING' as const },
      { id: 'b3', day_index: 3, status: 'PENDING' as const },
    ];
    const ok = rebalanceMissedPlanSessions({
      blocks,
      todayDayIndex: 4,
      todayIso: '2027-01-04',
      targetDateIso: '2027-01-10',
      studyWeekdays: [0, 1, 2, 3, 4, 5, 6],
    });
    expect(ok.needsNewDate).toBe(false);
    expect(ok.movedCount).toBe(2);
    expect(ok.updatedBlocks[0].day_index).toBe(1); // DONE untouched
    expect(ok.updatedBlocks[1].day_index).toBeGreaterThanOrEqual(4);

    const past = rebalanceMissedPlanSessions({
      blocks,
      todayDayIndex: 10,
      todayIso: '2027-01-10',
      targetDateIso: '2027-01-05',
      studyWeekdays: [0, 1, 2, 3, 4, 5, 6],
    });
    expect(past.needsNewDate).toBe(true);
  });

  it('derives plan progress solely from canonical syllabus subtopics_done_json', () => {
    const topicsById = new Map([
      ['u1', { subtopics_done_json: JSON.stringify(['A', 'B']) }],
    ]);
    const prog = computePlanProgress({
      planBlocks: [
        { topic_id: 'u1', points_json: JSON.stringify(['A', 'B', 'C']), status: 'PENDING' },
        { topic_id: 'u1', points_json: JSON.stringify(['D']), status: 'PENDING' },
      ],
      topicsById,
    });
    expect(prog).toEqual({ donePoints: 2, totalPoints: 4, pct: 50 });
  });

  it('lists both actual point names when a session has exactly two points', () => {
    const res = buildPointStudyPlan({
      items: [
        { topicId: 'u1', subject: 'Pharm-I', unitTitle: 'Unit 1 — Intro', point: 'Routes' },
        { topicId: 'u1', subject: 'Pharm-I', unitTitle: 'Unit 1 — Intro', point: 'Dosage' },
      ],
      startDateIso: '2027-01-01',
      targetDateIso: '2027-01-01',
      startDayIndex: 1,
      studyWeekdays: [0, 1, 2, 3, 4, 5, 6],
      minsPerPoint: 15,
    });
    expect(res.sessions).toHaveLength(1);
    expect(res.sessions[0].title).toBe('Routes · Dosage');
  });

  it('orders subjects sequentially when subjectOrder is SEQUENTIAL', () => {
    const res = buildPointStudyPlan({
      items: [
        { topicId: 'u1', subject: 'Pharm-I', unitTitle: 'Unit 1', point: 'P1' },
        { topicId: 'u1', subject: 'Pharm-I', unitTitle: 'Unit 1', point: 'P2' },
        { topicId: 'u2', subject: 'Micro', unitTitle: 'Unit 1', point: 'M1' },
        { topicId: 'u2', subject: 'Micro', unitTitle: 'Unit 1', point: 'M2' },
      ],
      startDateIso: '2027-01-01',
      targetDateIso: '2027-01-02',
      startDayIndex: 1,
      studyWeekdays: [0, 1, 2, 3, 4, 5, 6],
      minsPerPoint: 15,
      subjectOrder: 'SEQUENTIAL',
    });
    const day1 = res.sessions.filter((s) => s.dayIndex === 1).map((s) => s.subject);
    const day2 = res.sessions.filter((s) => s.dayIndex === 2).map((s) => s.subject);
    expect(day1).toEqual(['Pharm-I']);
    expect(day2).toEqual(['Micro']);
  });
});
