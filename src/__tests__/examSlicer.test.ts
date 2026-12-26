import { describe, expect, it } from 'vitest';
import {
  buildMilestoneStudyPlan,
  computeMilestoneProgress,
  type MilestoneTopicRef,
} from '../core/nursing/examSlicer';

const SAMPLE_UNITS: MilestoneTopicRef[] = [
  { id: 'u1', subject: 'AHN-I', title: 'Unit 1 — Intro', estHours: 1.5, isDone: true, doneSubtopics: 3, totalSubtopics: 3 },
  { id: 'u2', subject: 'AHN-I', title: 'Unit 4 — Respiratory', estHours: 3.0, isDone: false, doneSubtopics: 1, totalSubtopics: 4 },
  { id: 'u3', subject: 'Micro & IC', title: 'Unit 2 — Microbes', estHours: 2.0, isDone: false, doneSubtopics: 0, totalSubtopics: 3 },
];

describe('B.Sc. Nursing Exam & Test Unit Slicer', () => {
  it('computes milestone readiness from selected unit subtopics only', () => {
    const prog = computeMilestoneProgress(['u1', 'u2'], SAMPLE_UNITS);
    expect(prog.totalUnits).toBe(2);
    expect(prog.doneUnits).toBe(1);
    expect(prog.doneSubtopics).toBe(4);
    expect(prog.totalSubtopics).toBe(7);
    expect(prog.remainingHours).toBe(3);
    expect(prog.readinessPct).toBe(57);
  });

  it('skips already completed units and reserves final revision days', () => {
    const plan = buildMilestoneStudyPlan({
      title: 'Sessional 1',
      examDateIso: '2026-12-31',
      todayIso: '2026-12-26', // 5 days remaining
      selectedTopics: SAMPLE_UNITS,
      dailyMinutes: 180,
      reserveRevisionDays: 2,
    });
    expect(plan.daysRemaining).toBe(5);
    expect(plan.revisionDaysReserved).toBe(2);
    expect(plan.paceStatus).toBe('ON_TRACK');
    const studyBlocks = plan.blocks.filter((b) => b.blockKind === 'STUDY');
    const revBlocks = plan.blocks.filter((b) => b.blockKind === 'REVISION');
    expect(studyBlocks.map((b) => b.topicId)).toEqual(['u2', 'u3']);
    expect(revBlocks.length).toBeGreaterThanOrEqual(2);
    expect(revBlocks.every((b) => b.dayOffset >= 3)).toBe(true);
  });

  it('flags BEHIND pace when remaining unit hours exceed exam window capacity', () => {
    const plan = buildMilestoneStudyPlan({
      title: 'Pre-Sem',
      examDateIso: '2026-12-27',
      todayIso: '2026-12-26',
      selectedTopics: SAMPLE_UNITS,
      dailyMinutes: 90,
    });
    expect(plan.daysRemaining).toBe(1);
    expect(plan.paceStatus).toBe('BEHIND');
    expect(plan.requiredHours).toBe(5);
    expect(plan.availableHours).toBe(1.5);
  });
});
