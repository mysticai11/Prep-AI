// Pure TypeScript Point-Level Weekday Study Plan Engine (zero RN / Expo imports).
import { addDays, diffDays } from './time/studyDate';
import type { StudyDate } from '../types/schema';

export interface PlanPointItem {
  topicId: string;
  subject: string;
  unitTitle: string;
  point: string;
}

export interface PlannedPointSessionDraft {
  dateIso: StudyDate;
  dayIndex: number;
  topicId: string;
  subject: string;
  unitTitle: string;
  title: string;
  points: string[];
  mins: number;
}

export interface BuiltPointStudyPlan {
  studyDates: StudyDate[];
  sessions: PlannedPointSessionDraft[];
  totalPoints: number;
  activeDaysUsed: number;
  avgPointsPerDay: number;
  avgMinsPerDay: number;
  overTwoHours: boolean;
  finishesEarlyDateIso: StudyDate | null;
  suggestedTargetDateIso: StudyDate | null;
}

function getWeekday(dateIso: StudyDate): number {
  const [y, m, d] = dateIso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0).getDay(); // 0=Sun..6=Sat
}

/**
 * Enumerates every local date from `startDateIso` through `targetDateIso` (inclusive)
 * whose weekday (0=Sun..6=Sat) is in `studyWeekdays`.
 */
export function enumerateStudyDates(
  startDateIso: string,
  targetDateIso: string,
  studyWeekdays: readonly number[],
): StudyDate[] {
  const allowed = new Set(studyWeekdays.length > 0 ? studyWeekdays : [0, 1, 2, 3, 4, 5, 6]);
  const span = diffDays(startDateIso as StudyDate, targetDateIso as StudyDate);
  if (span < 0) return [];
  const safeSpan = Math.min(365, span);
  const out: StudyDate[] = [];
  for (let i = 0; i <= safeSpan; i++) {
    const d = addDays(startDateIso as StudyDate, i);
    if (allowed.has(getWeekday(d))) out.push(d);
  }
  return out;
}

/**
 * Rotates items across subjects while preserving unit & point order inside each subject.
 */
function rotateBySubjectKeepingUnitOrder(items: readonly PlanPointItem[]): PlanPointItem[] {
  const bySubject = new Map<string, PlanPointItem[]>();
  const subjectOrder: string[] = [];
  for (const it of items) {
    let arr = bySubject.get(it.subject);
    if (!arr) {
      arr = [];
      bySubject.set(it.subject, arr);
      subjectOrder.push(it.subject);
    }
    arr.push(it);
  }
  if (subjectOrder.length <= 1) return [...items];

  const out: PlanPointItem[] = [];
  const cursors = new Map<string, number>();
  let progressed = true;
  while (progressed) {
    progressed = false;
    for (const sub of subjectOrder) {
      const arr = bySubject.get(sub) ?? [];
      const idx = cursors.get(sub) ?? 0;
      if (idx < arr.length) {
        out.push(arr[idx]);
        cursors.set(sub, idx + 1);
        progressed = true;
      }
    }
  }
  return out;
}

/**
 * Finds the earliest target date from `startDateIso` where `totalPoints * minsPerPoint`
 * fits at <= 120 mins per study day.
 */
function suggestDateForTwoHourCap(
  startDateIso: string,
  studyWeekdays: readonly number[],
  totalPoints: number,
  minsPerPoint: number,
): StudyDate {
  const neededStudyDays = Math.max(1, Math.ceil((totalPoints * minsPerPoint) / 120));
  const allowed = new Set(studyWeekdays.length > 0 ? studyWeekdays : [0, 1, 2, 3, 4, 5, 6]);
  let found = 0;
  for (let i = 0; i <= 365; i++) {
    const d = addDays(startDateIso as StudyDate, i);
    if (allowed.has(getWeekday(d))) {
      found++;
      if (found >= neededStudyDays) return d;
    }
  }
  return addDays(startDateIso as StudyDate, 365);
}

/**
 * Builds a clean, balanced point-level study plan across chosen weekdays up to `targetDateIso`.
 * - Every selected point is scheduled strictly once.
 * - Fewer points than study days -> uses the first N study days and sets `finishesEarlyDateIso`.
 * - Multiple points of the same unit on the same day are grouped into ONE session.
 * - Flags `overTwoHours` when average load > 120 min/day with a calmer `suggestedTargetDateIso`.
 */
export type SubjectOrderMode = 'MIX' | 'SEQUENTIAL';

export function buildPointStudyPlan(input: {
  items: readonly PlanPointItem[];
  startDateIso: string;
  targetDateIso: string;
  startDayIndex: number;
  studyWeekdays: readonly number[];
  minsPerPoint: number;
  subjectOrder?: SubjectOrderMode;
}): BuiltPointStudyPlan {
  const { items, startDateIso, targetDateIso, startDayIndex, studyWeekdays } = input;
  const subjectOrder: SubjectOrderMode = input.subjectOrder ?? 'MIX';
  const minsPerPoint = Math.max(5, Math.min(180, Math.round(input.minsPerPoint)));
  const rawDates = enumerateStudyDates(startDateIso, targetDateIso, studyWeekdays);
  const studyDates = rawDates.length > 0 ? rawDates : [startDateIso as StudyDate];

  if (items.length === 0) {
    return {
      studyDates,
      sessions: [],
      totalPoints: 0,
      activeDaysUsed: 0,
      avgPointsPerDay: 0,
      avgMinsPerDay: 0,
      overTwoHours: false,
      finishesEarlyDateIso: null,
      suggestedTargetDateIso: null,
    };
  }

  const ordered =
    subjectOrder === 'SEQUENTIAL'
      ? [...items]
      : rotateBySubjectKeepingUnitOrder(items);
  const activeDayCount = Math.min(ordered.length, studyDates.length);
  const base = Math.floor(ordered.length / activeDayCount);
  const rem = ordered.length % activeDayCount;

  const sessions: PlannedPointSessionDraft[] = [];
  let cursor = 0;

  for (let d = 0; d < activeDayCount; d++) {
    const count = base + (d < rem ? 1 : 0);
    const dayItems = ordered.slice(cursor, cursor + count);
    cursor += count;
    const dateIso = studyDates[d];
    const dayOffset = Math.max(0, diffDays(startDateIso as StudyDate, dateIso));
    const dayIndex = startDayIndex + dayOffset;

    // Group neighbouring points of the same unit on this day into one clean session
    const grouped: Array<{ topicId: string; subject: string; unitTitle: string; points: string[] }> = [];
    for (const it of dayItems) {
      const existing = grouped.find((g) => g.topicId === it.topicId);
      if (existing) existing.points.push(it.point);
      else {
        grouped.push({
          topicId: it.topicId,
          subject: it.subject,
          unitTitle: it.unitTitle,
          points: [it.point],
        });
      }
    }

    for (const g of grouped) {
      const title =
        g.points.length === 1
          ? g.points[0]
          : g.points.length === 2
            ? `${g.points[0]} · ${g.points[1]}`
            : `${g.unitTitle} (${g.points.length} points)`;
      sessions.push({
        dateIso,
        dayIndex,
        topicId: g.topicId,
        subject: g.subject,
        unitTitle: g.unitTitle,
        title,
        points: g.points,
        mins: g.points.length * minsPerPoint,
      });
    }
  }

  const avgPointsPerDay = Math.max(1, Math.round(ordered.length / activeDayCount));
  const avgMinsPerDay = Math.round((ordered.length * minsPerPoint) / activeDayCount / 5) * 5;
  const overTwoHours = avgMinsPerDay > 120;
  const finishesEarlyDateIso =
    activeDayCount < studyDates.length ? studyDates[activeDayCount - 1] : null;
  const suggestedTargetDateIso = overTwoHours
    ? suggestDateForTwoHourCap(startDateIso, studyWeekdays, ordered.length, minsPerPoint)
    : null;

  return {
    studyDates,
    sessions,
    totalPoints: ordered.length,
    activeDaysUsed: activeDayCount,
    avgPointsPerDay,
    avgMinsPerDay,
    overTwoHours,
    finishesEarlyDateIso,
    suggestedTargetDateIso,
  };
}

/**
 * Checks whether a plan's missed PENDING sessions can be redistributed across remaining days.
 */
export function rebalanceMissedPlanSessions<T extends { id: string; day_index: number; status: 'PENDING' | 'DONE' }>(input: {
  blocks: readonly T[];
  todayDayIndex: number;
  todayIso: string;
  targetDateIso: string;
  studyWeekdays: readonly number[];
}): { needsNewDate: boolean; updatedBlocks: T[]; movedCount: number } {
  const { blocks, todayDayIndex, todayIso, targetDateIso, studyWeekdays } = input;
  const missed = blocks.filter((b) => b.status === 'PENDING' && b.day_index < todayDayIndex);
  if (missed.length === 0) {
    return { needsNewDate: false, updatedBlocks: [...blocks], movedCount: 0 };
  }
  const remainingDates = enumerateStudyDates(todayIso, targetDateIso, studyWeekdays);
  if (remainingDates.length === 0) {
    return { needsNewDate: true, updatedBlocks: [...blocks], movedCount: 0 };
  }
  const moveMap = new Map<string, number>();
  missed.forEach((b, idx) => {
    const targetDate = remainingDates[idx % remainingDates.length];
    const offset = Math.max(0, diffDays(todayIso as StudyDate, targetDate));
    moveMap.set(b.id, todayDayIndex + offset);
  });
  const updatedBlocks = blocks.map((b) =>
    moveMap.has(b.id) ? { ...b, day_index: moveMap.get(b.id)! } : b,
  );
  return { needsNewDate: false, updatedBlocks, movedCount: moveMap.size };
}

/**
 * Derives live plan progress directly from canonical syllabus `subtopics_done_json`.
 * Plans never store a duplicate copy of progress.
 */
export function computePlanProgress(input: {
  planBlocks: ReadonlyArray<{
    topic_id: string | null;
    points_json?: string | null;
    target_subtopics_json?: string | null;
    status: 'PENDING' | 'DONE';
  }>;
  topicsById: ReadonlyMap<string, { subtopics_done_json?: string | null }>;
}): { donePoints: number; totalPoints: number; pct: number } {
  const seen = new Set<string>();
  let donePoints = 0;

  for (const b of input.planBlocks) {
    if (!b.topic_id) continue;
    let pts: string[] = [];
    const raw = b.points_json ?? b.target_subtopics_json ?? '';
    try {
      const p = JSON.parse(raw);
      if (Array.isArray(p)) pts = p.filter((x): x is string => typeof x === 'string');
    } catch {
      pts = [];
    }
    const topic = input.topicsById.get(b.topic_id);
    let doneSet = new Set<string>();
    try {
      const d = JSON.parse(topic?.subtopics_done_json ?? '[]');
      if (Array.isArray(d)) doneSet = new Set(d.filter((x): x is string => typeof x === 'string'));
    } catch {
      doneSet = new Set();
    }
    for (const pt of pts) {
      const key = `${b.topic_id}::${pt}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (doneSet.has(pt)) donePoints += 1;
    }
  }

  const totalPoints = seen.size;
  const pct = totalPoints > 0 ? Math.round((donePoints / totalPoints) * 100) : 0;
  return { donePoints, totalPoints, pct };
}
