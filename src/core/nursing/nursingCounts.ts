// Pure TypeScript point-level counting & filtering helpers for B.Sc. Nursing (zero RN/Expo imports).

export type CoverageFilter = 'ALL' | 'REMAINING' | 'COVERED';

export interface NursingTopicLike {
  id: string;
  skipped?: number | null;
  mastery_status?: string | null;
  subtopics_json?: string | null;
  subtopics_done_json?: string | null;
}

export interface NursingBlockLike {
  topic_id: string | null;
  points_json?: string | null;
  target_subtopics_json?: string | null;
  status: 'PENDING' | 'DONE';
}

export interface FilteredUnitEntry<T extends NursingTopicLike> {
  unit: T;
  allPoints: string[];
  donePoints: string[];
  visiblePoints: string[];
  doneCount: number;
  totalCount: number;
  isUnitComplete: boolean;
}

function parseList(raw?: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

/**
 * Counts total & covered points across active (non-skipped) Nursing units.
 * Units without subtopics count as 1 point.
 */
export function countSemesterPoints(topics: ReadonlyArray<NursingTopicLike>): {
  donePoints: number;
  totalPoints: number;
} {
  let donePoints = 0;
  let totalPoints = 0;
  for (const tp of topics) {
    if (tp.skipped === 1) continue;
    const all = parseList(tp.subtopics_json);
    if (all.length === 0) {
      totalPoints += 1;
      if (tp.mastery_status === 'SOLID') donePoints += 1;
    } else {
      const doneSet = new Set(parseList(tp.subtopics_done_json));
      totalPoints += all.length;
      for (const p of all) {
        if (doneSet.has(p)) donePoints += 1;
      }
    }
  }
  return { donePoints, totalPoints };
}

/**
 * Counts unique covered & total points across scheduled sessions in a workspace.
 * Reads live completion directly from `topicsById` (`subtopics_done_json`).
 */
export function countPlanPoints(
  blocks: ReadonlyArray<NursingBlockLike>,
  topicsById: ReadonlyMap<string, NursingTopicLike>,
): { donePoints: number; totalPoints: number } {
  const seen = new Set<string>();
  let donePoints = 0;

  for (const b of blocks) {
    if (!b.topic_id) continue;
    const tp = topicsById.get(b.topic_id);
    const doneSet = new Set(parseList(tp?.subtopics_done_json));
    const scoped = parseList(b.points_json ?? b.target_subtopics_json);
    const pts = scoped.length > 0 ? scoped : parseList(tp?.subtopics_json);

    if (pts.length === 0) {
      const key = `${b.topic_id}::__UNIT__`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (tp?.mastery_status === 'SOLID' || b.status === 'DONE') donePoints += 1;
      continue;
    }

    for (const pt of pts) {
      const key = `${b.topic_id}::${pt}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (doneSet.has(pt)) donePoints += 1;
    }
  }

  return { donePoints, totalPoints: seen.size };
}

/**
 * Point-level Syllabus filter:
 * - ALL: every unit and all its points
 * - COVERED: every unit with >= 1 covered point (or SOLID if 0 points), showing ONLY covered points
 * - REMAINING: every unit with >= 1 undone point (or non-SOLID if 0 points), showing ONLY undone points
 */
export function filterUnitsAndPoints<T extends NursingTopicLike>(
  units: ReadonlyArray<T>,
  filter: CoverageFilter,
): Array<FilteredUnitEntry<T>> {
  const out: Array<FilteredUnitEntry<T>> = [];

  for (const unit of units) {
    const allPoints = parseList(unit.subtopics_json);
    const doneSet = new Set(parseList(unit.subtopics_done_json));
    const donePoints = allPoints.filter((p) => doneSet.has(p));
    const undonePoints = allPoints.filter((p) => !doneSet.has(p));
    const isUnitComplete =
      allPoints.length === 0
        ? unit.mastery_status === 'SOLID'
        : donePoints.length === allPoints.length;

    if (filter === 'ALL') {
      out.push({
        unit,
        allPoints,
        donePoints,
        visiblePoints: allPoints,
        doneCount: donePoints.length,
        totalCount: allPoints.length,
        isUnitComplete,
      });
    } else if (filter === 'COVERED') {
      const hasAnyDone =
        allPoints.length === 0 ? isUnitComplete : donePoints.length > 0;
      if (!hasAnyDone) continue;
      out.push({
        unit,
        allPoints,
        donePoints,
        visiblePoints: donePoints,
        doneCount: donePoints.length,
        totalCount: allPoints.length,
        isUnitComplete,
      });
    } else {
      const hasAnyLeft =
        allPoints.length === 0 ? !isUnitComplete : undonePoints.length > 0;
      if (!hasAnyLeft) continue;
      out.push({
        unit,
        allPoints,
        donePoints,
        visiblePoints: undonePoints,
        doneCount: donePoints.length,
        totalCount: allPoints.length,
        isUnitComplete,
      });
    }
  }

  return out;
}
