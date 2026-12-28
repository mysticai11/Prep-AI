import type { DbCanonicalTopicRow } from '../db/repository';
import { computeTopicProgress } from './trustAudit';

export type SheetMode = 'WHOLE' | 'FULL';
export type SheetDensity = 'COMPACT' | 'NORMAL';

export type SheetTopicInput = Pick<
  DbCanonicalTopicRow,
  | 'id'
  | 'subject'
  | 'title'
  | 'skipped'
  | 'priority_order'
  | 'est_hours'
  | 'mastery_status'
  | 'subtopics_json'
  | 'subtopics_done_json'
  | 'yield_marks'
  | 'pdf_uri'
  | 'pdf_page'
>;

export interface SheetTopicCell<T extends SheetTopicInput = SheetTopicInput> {
  topic: T;
  index: number;
  doneSubtopics: number;
  totalSubtopics: number;
  isDone: boolean;
  pct: number;
}

export interface SheetTopicPair<T extends SheetTopicInput = SheetTopicInput> {
  key: string;
  left: SheetTopicCell<T>;
  right: SheetTopicCell<T> | null;
}

export interface SheetSection<T extends SheetTopicInput = SheetTopicInput> {
  subject: string;
  doneCount: number;
  totalCount: number;
  donePoints: number;
  totalPoints: number;
  pct: number;
  cells: Array<SheetTopicCell<T>>;
  rows: Array<SheetTopicPair<T>>;
}

export interface SheetDensityMetrics {
  titleSize: number;
  titleLineHeight: number;
  indexSize: number;
  metaSize: number;
  cellPadV: number;
  cellPadH: number;
  subjectPadV: number;
  subjectGap: number;
  subjectTitleSize: number;
  subjectTitleLineHeight: number;
  subLabelSize: number;
  subLabelLineHeight: number;
  subPadV: number;
}

/**
 * Pure helper that groups active topics into ordered subject sections
 * and pairs each subject's topics cleanly for a 2-column printed sheet.
 * Skipped topics and empty subjects are excluded.
 */
export function buildSyllabusSheetSections<T extends SheetTopicInput>(
  subjects: readonly string[],
  topics: readonly T[],
): Array<SheetSection<T>> {
  const active = topics.filter((tp) => tp.skipped !== 1);
  const sections: Array<SheetSection<T>> = [];
  const seenSubjects = new Set<string>();

  const orderedSubjects: string[] = [];
  for (const s of subjects) {
    if (!seenSubjects.has(s)) {
      seenSubjects.add(s);
      orderedSubjects.push(s);
    }
  }
  for (const tp of active) {
    if (!seenSubjects.has(tp.subject)) {
      seenSubjects.add(tp.subject);
      orderedSubjects.push(tp.subject);
    }
  }

  for (const subject of orderedSubjects) {
    const list = active
      .filter((tp) => tp.subject === subject)
      .sort((a, b) => (a.priority_order ?? 100) - (b.priority_order ?? 100));

    if (list.length === 0) continue;

    let doneCount = 0;
    let donePoints = 0;
    let totalPoints = 0;

    const cells: Array<SheetTopicCell<T>> = list.map((topic, idx) => {
      const prog = computeTopicProgress(topic);
      if (prog.isStrictlyDone) doneCount += 1;
      const ptsTotal = prog.totalSubtopics > 0 ? prog.totalSubtopics : 1;
      const ptsDone = prog.totalSubtopics > 0 ? prog.doneSubtopics : prog.isStrictlyDone ? 1 : 0;
      totalPoints += ptsTotal;
      donePoints += ptsDone;

      return {
        topic,
        index: idx + 1,
        doneSubtopics: prog.doneSubtopics,
        totalSubtopics: prog.totalSubtopics,
        isDone: prog.isStrictlyDone,
        pct: prog.pct,
      };
    });

    const rows: Array<SheetTopicPair<T>> = [];
    for (let i = 0; i < cells.length; i += 2) {
      rows.push({
        key: `${subject}_r${i}`,
        left: cells[i],
        right: cells[i + 1] ?? null,
      });
    }

    const pct = totalPoints > 0 ? Math.round((donePoints / totalPoints) * 100) : 0;
    sections.push({
      subject,
      doneCount,
      totalCount: list.length,
      donePoints,
      totalPoints,
      pct,
      cells,
      rows,
    });
  }

  return sections;
}

export function getSheetDensityMetrics(density: SheetDensity): SheetDensityMetrics {
  if (density === 'COMPACT') {
    return {
      titleSize: 12,
      titleLineHeight: 15,
      indexSize: 10,
      metaSize: 10,
      cellPadV: 6,
      cellPadH: 8,
      subjectPadV: 7,
      subjectGap: 8,
      subjectTitleSize: 16,
      subjectTitleLineHeight: 20,
      subLabelSize: 13,
      subLabelLineHeight: 17,
      subPadV: 3,
    };
  }
  return {
    titleSize: 14,
    titleLineHeight: 19,
    indexSize: 11,
    metaSize: 11,
    cellPadV: 10,
    cellPadH: 12,
    subjectPadV: 10,
    subjectGap: 14,
    subjectTitleSize: 20,
    subjectTitleLineHeight: 24,
    subLabelSize: 15,
    subLabelLineHeight: 20,
    subPadV: 6,
  };
}
