import { describe, expect, it } from 'vitest';
import {
  computeAttendanceMarks,
  computeCourseGrade,
  computeCumulativeCgpa,
  computeSemesterSgpa,
  computeTheoryInternal,
} from '../core/nursing/incGrading';

describe('INC B.Sc. Nursing grading, attendance & SGPA engine', () => {
  it('awards 2.0 marks for 95-100% attendance and marks eligible', () => {
    const r = computeAttendanceMarks(96);
    expect(r.marks).toBe(2);
    expect(r.eligibleForExam).toBe(true);
  });

  it('awards 0.5 marks at exact 80% attendance boundary', () => {
    const r = computeAttendanceMarks(80);
    expect(r.marks).toBe(0.5);
    expect(r.eligibleForExam).toBe(true);
  });

  it('flags <80% attendance (79.9%) as ineligible with 0 marks', () => {
    const r = computeAttendanceMarks(79.9);
    expect(r.marks).toBe(0);
    expect(r.eligibleForExam).toBe(false);
    expect(r.bandLabel).toContain('INELIGIBLE');
  });

  it('computes theory internal out of 25 without mandatory module (raw / 3)', () => {
    const r = computeTheoryInternal({
      attendancePct: 95, // 2
      assignmentsOutOf10: 8,
      seminarsOutOf12: 10,
      projectOutOf6: 4,
      hasMandatoryModule: false,
      sessional1OutOf30: 20,
      sessional2OutOf30: 20,
    });
    // Continuous raw = 24 / 3 = 8.0; sessional = 40 / 4 = 10.0; total = 18.0
    expect(r.continuousRaw).toBe(24);
    expect(r.continuousOutOf10).toBe(8);
    expect(r.sessionalOutOf15).toBe(10);
    expect(r.totalInternalOutOf25).toBe(18);
    expect(r.passedInternal).toBe(true);
  });

  it('computes theory internal with mandatory module (raw / 4)', () => {
    const r = computeTheoryInternal({
      attendancePct: 90, // 1.5
      assignmentsOutOf10: 8.5,
      seminarsOutOf12: 10,
      projectOutOf6: 4,
      hasMandatoryModule: true,
      mandatoryModuleOutOf10: 8,
      sessional1OutOf30: 18,
      sessional2OutOf30: 22,
    });
    // Continuous raw = 32 / 4 = 8.0; sessional = 40 / 4 = 10.0; total = 18.0
    expect(r.continuousMaxRaw).toBe(40);
    expect(r.continuousOutOf10).toBe(8);
    expect(r.totalInternalOutOf25).toBe(18);
    expect(r.passedInternal).toBe(true);
  });

  it('fails internal eligibility when attendance <80% even with high scores', () => {
    const r = computeTheoryInternal({
      attendancePct: 75,
      assignmentsOutOf10: 10,
      seminarsOutOf12: 12,
      projectOutOf6: 6,
      hasMandatoryModule: false,
      sessional1OutOf30: 28,
      sessional2OutOf30: 28,
    });
    expect(r.eligibleForExam).toBe(false);
    expect(r.passedInternal).toBe(false);
  });

  it('applies 50% pass boundary for core courses and 40% pass for English/Electives', () => {
    expect(computeCourseGrade(45, false)).toEqual({
      totalPct: 45,
      letter: 'F',
      gradePoint: 0,
      passed: false,
    });
    expect(computeCourseGrade(45, true)).toEqual({
      totalPct: 45,
      letter: 'P',
      gradePoint: 4,
      passed: true,
    });
    expect(computeCourseGrade(50, false).letter).toBe('C');
    expect(computeCourseGrade(100, false).letter).toBe('O');
  });

  it('computes SGPA excluding English and Electives', () => {
    const r = computeSemesterSgpa([
      { credits: 3, gradePoint: 8, passed: true, isExcludedFromSgpa: false },
      { credits: 4, gradePoint: 7, passed: true, isExcludedFromSgpa: false },
      { credits: 3, gradePoint: 6, passed: true, isExcludedFromSgpa: false },
      { credits: 2, gradePoint: 4, passed: true, isExcludedFromSgpa: true }, // excluded English
    ]);
    expect(r.totalCredits).toBe(10);
    expect(r.sgpa).toBe(7);
    expect(r.allPassed).toBe(true);
  });

  it('computes CGPA and blocks award when any semester has a failed course', () => {
    const passRes = computeCumulativeCgpa([
      { credits: 20, sgpa: 8.0, allPassed: true },
      { credits: 20, sgpa: 7.4, allPassed: true },
    ]);
    expect(passRes.cgpa).toBe(7.7);
    expect(passRes.divisionLabel).toBe('First Class with Distinction');

    const failRes = computeCumulativeCgpa([
      { credits: 20, sgpa: 8.0, allPassed: true },
      { credits: 20, sgpa: 6.0, allPassed: false },
    ]);
    expect(failRes.cgpa).toBeNull();
    expect(failRes.divisionLabel).toBe('Pending backlog clearance');
  });
});
