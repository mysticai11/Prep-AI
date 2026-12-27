import { describe, expect, it } from 'vitest';
import {
  buildNursingUnitTopicId,
  INC_BSC_NURSING_SEMESTERS,
} from '../seeds/nursing/incBscNursingCurriculum';
import { SEM3_PYQ_VAULT } from '../seeds/nursing/sem3PyqVault';
import { INC_CLINICAL_PROCEDURES } from '../seeds/nursing/incClinicalLogbook';

describe('INC B.Sc. Nursing seed integrity', () => {
  it('contains all 8 official semesters with unique course codes and non-empty units', () => {
    expect(INC_BSC_NURSING_SEMESTERS.map((s) => s.semester)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    const codes = new Set<string>();
    const unitIds = new Set<string>();
    for (const sem of INC_BSC_NURSING_SEMESTERS) {
      expect(sem.courses.length).toBeGreaterThanOrEqual(3);
      for (const c of sem.courses) {
        expect(codes.has(c.courseCode)).toBe(false);
        codes.add(c.courseCode);
        expect(c.units.length).toBeGreaterThanOrEqual(1);
        for (const u of c.units) {
          const id = buildNursingUnitTopicId(sem.semester, c.courseCode, u.unitNumber);
          expect(unitIds.has(id)).toBe(false);
          unitIds.add(id);
          expect(u.topics.length).toBeGreaterThanOrEqual(1);
        }
      }
    }
    expect(codes.size).toBe(35);
  });

  it('includes valid Sem III PYQ Vault items across all 4 Sem III courses', () => {
    const sem3Codes = new Set(SEM3_PYQ_VAULT.map((q) => q.courseCode));
    expect(sem3Codes).toEqual(new Set(['N-AHN (I) 215', 'MICR 201', 'PHAR (I) 205', 'PATH (I) 210']));
    for (const q of SEM3_PYQ_VAULT) {
      expect(q.sourceNote.length).toBeGreaterThan(5);
      if (q.format === 'MCQ_1') {
        expect(q.mcqOptions?.length).toBe(4);
        expect(q.mcqCorrectIndex).toBeGreaterThanOrEqual(0);
        expect(q.mcqCorrectIndex).toBeLessThanOrEqual(3);
      }
    }
  });

  it('includes full verbatim INC Gazette Sem III units (37 total) and granular topics (>= 280)', () => {
    const sem3 = INC_BSC_NURSING_SEMESTERS.find((s) => s.semester === 3);
    expect(sem3).toBeDefined();
    const byCode = Object.fromEntries((sem3?.courses ?? []).map((c) => [c.courseCode, c.units.length]));
    expect(byCode).toEqual({
      'MICR 201': 15,
      'PHAR (I) 205': 8,
      'PATH (I) 210': 3,
      'N-AHN (I) 215': 11,
    });
    const totalUnits = (sem3?.courses ?? []).reduce((s, c) => s + c.units.length, 0);
    const totalTopics = (sem3?.courses ?? []).reduce(
      (s, c) => s + c.units.reduce((su, u) => su + u.topics.length, 0),
      0,
    );
    expect(totalUnits).toBe(37);
    expect(totalTopics).toBeGreaterThanOrEqual(280);
  });

  it('includes official INC clinical logbook procedures for every semester 1..8', () => {
    for (let s = 1; s <= 8; s++) {
      expect(INC_CLINICAL_PROCEDURES.some((p) => p.semester === s)).toBe(true);
    }
    expect(INC_CLINICAL_PROCEDURES.filter((p) => p.semester === 3).length).toBeGreaterThanOrEqual(15);
  });
});
