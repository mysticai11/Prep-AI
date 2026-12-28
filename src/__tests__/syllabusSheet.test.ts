import { describe, expect, it } from 'vitest';
import {
  buildSyllabusSheetSections,
  getSheetDensityMetrics,
  type SheetTopicInput,
} from '../core/syllabusSheet';

function makeTopic(overrides: Partial<SheetTopicInput> & { id: string; subject: string; title: string }): SheetTopicInput {
  return {
    mastery_status: 'TODO',
    subtopics_json: '[]',
    subtopics_done_json: '[]',
    skipped: 0,
    priority_order: 10,
    est_hours: 1,
    yield_marks: 1,
    pdf_uri: null,
    pdf_page: null,
    ...overrides,
  };
}

describe('buildSyllabusSheetSections', () => {
  it('excludes skipped topics and empty subjects', () => {
    const sections = buildSyllabusSheetSections(
      ['Quant', 'EmptySub', 'Reasoning'],
      [
        makeTopic({ id: 'q1', subject: 'Quant', title: 'Percentages', priority_order: 1 }),
        makeTopic({ id: 'q2', subject: 'Quant', title: 'Ratio', skipped: 1, priority_order: 2 }),
        makeTopic({ id: 'r1', subject: 'Reasoning', title: 'Syllogism', priority_order: 1 }),
      ],
    );

    expect(sections.map((s) => s.subject)).toEqual(['Quant', 'Reasoning']);
    expect(sections[0].totalCount).toBe(1);
    expect(sections[0].cells[0].topic.id).toBe('q1');
  });

  it('pairs odd topic counts cleanly with null right cell on last row', () => {
    const sections = buildSyllabusSheetSections(
      ['Quant'],
      [
        makeTopic({ id: 'q1', subject: 'Quant', title: 'Percentages', priority_order: 1 }),
        makeTopic({ id: 'q2', subject: 'Quant', title: 'Profit & Loss', priority_order: 2 }),
        makeTopic({ id: 'q3', subject: 'Quant', title: 'SI & CI', priority_order: 3 }),
      ],
    );

    expect(sections[0].rows).toHaveLength(2);
    expect(sections[0].rows[0].left.topic.id).toBe('q1');
    expect(sections[0].rows[0].right?.topic.id).toBe('q2');
    expect(sections[0].rows[1].left.topic.id).toBe('q3');
    expect(sections[0].rows[1].right).toBeNull();
  });

  it('orders topics by priority_order and numbers them 1..N', () => {
    const sections = buildSyllabusSheetSections(
      ['GK'],
      [
        makeTopic({ id: 'g2', subject: 'GK', title: 'Second', priority_order: 20 }),
        makeTopic({ id: 'g1', subject: 'GK', title: 'First', priority_order: 5 }),
      ],
    );

    expect(sections[0].cells.map((c) => [c.index, c.topic.id])).toEqual([
      [1, 'g1'],
      [2, 'g2'],
    ]);
  });

  it('counts points strictly using subtopics and never marks partial topic as done', () => {
    const sections = buildSyllabusSheetSections(
      ['Reasoning'],
      [
        makeTopic({
          id: 'r1',
          subject: 'Reasoning',
          title: 'Inequality',
          mastery_status: 'SOLID',
          subtopics_json: JSON.stringify(['Basic', 'Coded', 'Either-Or', 'Conclusion']),
          subtopics_done_json: JSON.stringify(['Basic', 'Coded']),
        }),
        makeTopic({
          id: 'r2',
          subject: 'Reasoning',
          title: 'Blood Relations',
          mastery_status: 'SOLID',
          subtopics_json: '[]',
          subtopics_done_json: '[]',
        }),
      ],
    );

    expect(sections[0].doneCount).toBe(1);
    expect(sections[0].totalCount).toBe(2);
    expect(sections[0].donePoints).toBe(3);
    expect(sections[0].totalPoints).toBe(5);
    expect(sections[0].pct).toBe(60);
    expect(sections[0].cells[0].isDone).toBe(false);
    expect(sections[0].cells[0].doneSubtopics).toBe(2);
    expect(sections[0].cells[0].totalSubtopics).toBe(4);
    expect(sections[0].cells[1].isDone).toBe(true);
  });

  it('appends subjects present on topics even if missing from subjects list', () => {
    const sections = buildSyllabusSheetSections(
      ['Quant'],
      [
        makeTopic({ id: 'q1', subject: 'Quant', title: 'A' }),
        makeTopic({ id: 'e1', subject: 'Extra', title: 'B' }),
      ],
    );

    expect(sections.map((s) => s.subject)).toEqual(['Quant', 'Extra']);
  });
});

describe('getSheetDensityMetrics', () => {
  it('returns strictly tighter metrics for COMPACT than NORMAL', () => {
    const compact = getSheetDensityMetrics('COMPACT');
    const normal = getSheetDensityMetrics('NORMAL');

    expect(compact.titleSize).toBeLessThan(normal.titleSize);
    expect(compact.titleLineHeight).toBeLessThan(normal.titleLineHeight);
    expect(compact.cellPadV).toBeLessThan(normal.cellPadV);
    expect(compact.subjectGap).toBeLessThan(normal.subjectGap);
    expect(compact.subjectTitleSize).toBeLessThan(normal.subjectTitleSize);
    expect(compact.subLabelSize).toBeLessThan(normal.subLabelSize);
  });
});
