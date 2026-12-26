// Pure TypeScript INC B.Sc. Nursing grading, attendance, internal assessment & SGPA/CGPA engine.
// Rules verified verbatim from INC Gazette F.No. 11-1/2019-INC (July 5, 2021), pp. 242-244 & Appendix 2 (p. 415).
// Zero React Native / Expo imports.

export type IncLetterGrade = 'O' | 'A+' | 'A' | 'B+' | 'B' | 'C' | 'P' | 'F';

export interface AttendanceEvaluation {
  pct: number;
  marks: number;
  eligibleForExam: boolean;
  bandLabel: string;
}

export interface TheoryInternalInput {
  attendancePct: number;
  assignmentsOutOf10: number;
  seminarsOutOf12: number;
  projectOutOf6: number;
  hasMandatoryModule: boolean;
  mandatoryModuleOutOf10?: number;
  sessional1OutOf30: number;
  sessional2OutOf30: number;
}

export interface TheoryInternalResult {
  attendance: AttendanceEvaluation;
  continuousRaw: number;
  continuousMaxRaw: number;
  continuousOutOf10: number;
  sessionalOutOf15: number;
  totalInternalOutOf25: number;
  passedInternal: boolean;
  eligibleForExam: boolean;
}

export interface CourseGradeResult {
  totalPct: number;
  letter: IncLetterGrade;
  gradePoint: number;
  passed: boolean;
}

export interface SgpaCourseInput {
  credits: number;
  gradePoint: number;
  passed: boolean;
  isExcludedFromSgpa: boolean;
}

export interface SemesterSgpaResult {
  sgpa: number;
  totalCredits: number;
  allPassed: boolean;
}

export interface SemesterSummaryInput {
  credits: number;
  sgpa: number;
  allPassed: boolean;
}

export interface CgpaResult {
  cgpa: number | null;
  totalCredits: number;
  divisionLabel: string;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

/**
 * INC Gazette Appendix 2 (p. 415):
 * Attendance marks out of 2: 95-100%: 2, 90-94%: 1.5, 85-89%: 1, 80-84%: 0.5, <80%: 0 (ineligible).
 */
export function computeAttendanceMarks(pct: number): AttendanceEvaluation {
  const safePct = round2(clamp(pct, 0, 100));
  if (safePct >= 95) {
    return { pct: safePct, marks: 2, eligibleForExam: true, bandLabel: '95–100% · 2.0/2' };
  }
  if (safePct >= 90) {
    return { pct: safePct, marks: 1.5, eligibleForExam: true, bandLabel: '90–94% · 1.5/2' };
  }
  if (safePct >= 85) {
    return { pct: safePct, marks: 1, eligibleForExam: true, bandLabel: '85–89% · 1.0/2' };
  }
  if (safePct >= 80) {
    return { pct: safePct, marks: 0.5, eligibleForExam: true, bandLabel: '80–84% · 0.5/2' };
  }
  return { pct: safePct, marks: 0, eligibleForExam: false, bandLabel: '<80% · INELIGIBLE' };
}

/**
 * INC Gazette Appendix 2 (p. 415) — Theory Internal Assessment (25 marks total):
 * Continuous Assessment (10m):
 *   (Attendance(2) + Written Assignments(10) + Seminars(12) + Group Project(6)) / 3
 *   If Mandatory Module present: add Module(10) => total / 4
 * Sessional Exams (15m):
 *   Two sessional exams of 30m each => (S1 + S2) / 4
 * Passing: >= 50% (12.5/25) AND >= 80% attendance.
 */
export function computeTheoryInternal(input: TheoryInternalInput): TheoryInternalResult {
  const attendance = computeAttendanceMarks(input.attendancePct);
  const assign = clamp(input.assignmentsOutOf10, 0, 10);
  const sem = clamp(input.seminarsOutOf12, 0, 12);
  const proj = clamp(input.projectOutOf6, 0, 6);
  const mod = input.hasMandatoryModule ? clamp(input.mandatoryModuleOutOf10 ?? 0, 0, 10) : 0;

  const continuousRaw = round2(attendance.marks + assign + sem + proj + mod);
  const continuousMaxRaw = input.hasMandatoryModule ? 40 : 30;
  const continuousOutOf10 = round2(continuousRaw / (input.hasMandatoryModule ? 4 : 3));

  const s1 = clamp(input.sessional1OutOf30, 0, 30);
  const s2 = clamp(input.sessional2OutOf30, 0, 30);
  const sessionalOutOf15 = round2((s1 + s2) / 4);

  const totalInternalOutOf25 = round2(continuousOutOf10 + sessionalOutOf15);
  const passedInternal = attendance.eligibleForExam && totalInternalOutOf25 >= 12.5;

  return {
    attendance,
    continuousRaw,
    continuousMaxRaw,
    continuousOutOf10,
    sessionalOutOf15,
    totalInternalOutOf25,
    passedInternal,
    eligibleForExam: attendance.eligibleForExam,
  };
}

/**
 * INC Gazette Section VII (p. 243) — UGC 10-point grading system:
 * Core/Nursing courses pass at >= 50% (C = 5 grade points).
 * English & Elective courses pass at >= 40% (P = 4 grade points).
 */
export function computeCourseGrade(
  totalPct: number,
  isEnglishOrElective: boolean,
): CourseGradeResult {
  const pct = round2(clamp(totalPct, 0, 100));
  if (pct >= 100) return { totalPct: pct, letter: 'O', gradePoint: 10, passed: true };
  if (pct >= 90) return { totalPct: pct, letter: 'A+', gradePoint: 9, passed: true };
  if (pct >= 80) return { totalPct: pct, letter: 'A', gradePoint: 8, passed: true };
  if (pct >= 70) return { totalPct: pct, letter: 'B+', gradePoint: 7, passed: true };
  if (pct >= 60) return { totalPct: pct, letter: 'B', gradePoint: 6, passed: true };
  if (pct >= 50) return { totalPct: pct, letter: 'C', gradePoint: 5, passed: true };
  if (pct >= 40 && isEnglishOrElective) {
    return { totalPct: pct, letter: 'P', gradePoint: 4, passed: true };
  }
  return { totalPct: pct, letter: 'F', gradePoint: 0, passed: false };
}

/**
 * INC Gazette Section VII (p. 243):
 * SGPA excludes English and Elective courses.
 */
export function computeSemesterSgpa(courses: readonly SgpaCourseInput[]): SemesterSgpaResult {
  let weightedSum = 0;
  let totalCredits = 0;
  let allPassed = true;

  for (const c of courses) {
    if (!c.passed) allPassed = false;
    if (c.isExcludedFromSgpa) continue;
    const cr = Math.max(0, c.credits);
    if (cr <= 0) continue;
    weightedSum += cr * clamp(c.gradePoint, 0, 10);
    totalCredits += cr;
  }

  return {
    sgpa: totalCredits > 0 ? round2(weightedSum / totalCredits) : 0,
    totalCredits,
    allPassed,
  };
}

/**
 * INC Gazette Section VII (p. 244):
 * First Class with Distinction: >= 7.50 CGPA
 * First Class: 6.00 - 7.49 CGPA
 * Second Class: 5.00 - 5.99 CGPA
 * Returns null CGPA if any included semester has a failing course.
 */
export function computeCumulativeCgpa(
  semesters: readonly SemesterSummaryInput[],
): CgpaResult {
  let weightedSum = 0;
  let totalCredits = 0;
  let anyFail = false;

  for (const sem of semesters) {
    if (!sem.allPassed) anyFail = true;
    const cr = Math.max(0, sem.credits);
    if (cr <= 0) continue;
    weightedSum += cr * clamp(sem.sgpa, 0, 10);
    totalCredits += cr;
  }

  if (totalCredits === 0) {
    return { cgpa: null, totalCredits: 0, divisionLabel: 'No graded courses yet' };
  }
  if (anyFail) {
    return { cgpa: null, totalCredits, divisionLabel: 'Pending backlog clearance' };
  }

  const cgpa = round2(weightedSum / totalCredits);
  const divisionLabel =
    cgpa >= 7.5
      ? 'First Class with Distinction'
      : cgpa >= 6.0
        ? 'First Class'
        : cgpa >= 5.0
          ? 'Second Class'
          : 'Not Qualified';

  return { cgpa, totalCredits, divisionLabel };
}
