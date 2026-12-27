// Pure TypeScript Point-Level Session <-> Syllabus Sync Engine (zero RN / Expo imports).
import { splitListIntoDays } from './syllabusSearchTarget';

export interface BlockPointsLike {
  id: string;
  topic_id: string | null;
  title: string;
  status: 'PENDING' | 'DONE';
  completed_at?: number | null;
  block_kind?: 'STUDY' | 'REVISION' | 'CUSTOM';
  points_json?: string | null;
  target_subtopics_json?: string | null;
}

export interface TopicPointsLike {
  id: string;
  title: string;
  subject: string;
  mastery_status: 'TODO' | 'OKAY' | 'SOLID';
  subtopics_json?: string | null;
  subtopics_done_json?: string | null;
}

function parseJsonStringArray(raw: string | null | undefined): string[] | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((x): x is string => typeof x === 'string');
  } catch {
    return null;
  }
}

/**
 * Reads exact assigned points from a session block.
 * Returns null if the session is a legacy unscoped block with no points stored.
 */
export function getBlockPoints(block: {
  points_json?: string | null;
  target_subtopics_json?: string | null;
}): string[] | null {
  const fromPoints = parseJsonStringArray(block.points_json);
  if (fromPoints !== null) return fromPoints;
  const fromLegacy = parseJsonStringArray(block.target_subtopics_json);
  if (fromLegacy !== null && fromLegacy.length > 0) return fromLegacy;
  return null;
}

/**
 * Tries to safely infer points for a legacy session that lacks `points_json`.
 * - "Part k/n" or "Part k of n" -> splits `allPoints` evenly into n chunks and returns chunk k-1.
 * - "<point> — <unit>" or "<point> (<unit>)" matching an exact point -> returns [matchedPoint].
 * - Otherwise returns null (caller MUST prompt "Which points did you cover?").
 */
export function inferLegacyBlockPoints(
  title: string,
  allPoints: readonly string[],
): string[] | null {
  if (allPoints.length === 0) return null;
  const cleanTitle = (title ?? '').trim();
  if (!cleanTitle) return null;

  // Pattern 1: "Part k/n" or "Part k of n"
  const partMatch = cleanTitle.match(/\bPart\s+(\d+)\s*(?:\/|of)\s*(\d+)\b/i);
  if (partMatch) {
    const k = Number(partMatch[1]);
    const n = Number(partMatch[2]);
    if (n >= 2 && k >= 1 && k <= n && allPoints.length >= n) {
      const chunks = splitListIntoDays(allPoints, n);
      if (chunks[k - 1] && chunks[k - 1].length > 0) {
        return chunks[k - 1];
      }
    }
    return null;
  }

  // Pattern 2: exact point title match before separator (" — " or " (")
  const norm = (s: string) => s.trim().toLowerCase();
  const byNorm = new Map(allPoints.map((p) => [norm(p), p]));
  const dashIdx = cleanTitle.indexOf(' — ');
  if (dashIdx > 0) {
    const left = norm(cleanTitle.slice(0, dashIdx));
    const hit = byNorm.get(left);
    if (hit) return [hit];
  }
  const parenIdx = cleanTitle.lastIndexOf(' (');
  if (parenIdx > 0 && cleanTitle.endsWith(')')) {
    const left = norm(cleanTitle.slice(0, parenIdx));
    const hit = byNorm.get(left);
    if (hit) return [hit];
  }
  const direct = byNorm.get(norm(cleanTitle));
  if (direct) return [direct];

  return null;
}

/**
 * Adds ONLY `sessionPoints` to the unit's done points list and derives unit mastery from count.
 */
export function computeTickSessionSync(input: {
  allPoints: readonly string[];
  prevDonePoints: readonly string[];
  sessionPoints: readonly string[];
}): {
  addedPoints: string[];
  nextDonePoints: string[];
  nextMastery: 'TODO' | 'OKAY' | 'SOLID';
  isNowFullyDone: boolean;
} {
  const { allPoints, prevDonePoints, sessionPoints } = input;
  if (allPoints.length === 0) {
    return {
      addedPoints: [],
      nextDonePoints: [],
      nextMastery: 'SOLID',
      isNowFullyDone: true,
    };
  }

  const allSet = new Set(allPoints);
  const byLower = new Map(allPoints.map((p) => [p.trim().toLowerCase(), p]));
  const prevSet = new Set(prevDonePoints);
  const addedPoints: string[] = [];

  for (const raw of sessionPoints) {
    const canonical = allSet.has(raw) ? raw : byLower.get(raw.trim().toLowerCase());
    if (!canonical) continue;
    if (!prevSet.has(canonical)) {
      prevSet.add(canonical);
      addedPoints.push(canonical);
    }
  }

  const nextDonePoints = allPoints.filter((p) => prevSet.has(p));
  const doneCount = nextDonePoints.length;
  const isNowFullyDone = doneCount >= allPoints.length;
  const nextMastery: 'TODO' | 'OKAY' | 'SOLID' = isNowFullyDone
    ? 'SOLID'
    : doneCount > 0
      ? 'OKAY'
      : 'TODO';

  return {
    addedPoints,
    nextDonePoints,
    nextMastery,
    isNowFullyDone,
  };
}

/**
 * Unticks a session safely: removes ONLY points added by this tick that are NOT covered
 * by another finished session OR a manual syllabus tick.
 */
export function computeUntickSessionSync(input: {
  allPoints: readonly string[];
  currentDonePoints: readonly string[];
  addedByThisTick: readonly string[];
  otherDoneSessionPoints: readonly string[];
  manuallyTickedPoints?: readonly string[];
}): {
  nextDonePoints: string[];
  nextMastery: 'TODO' | 'OKAY' | 'SOLID';
} {
  const {
    allPoints,
    currentDonePoints,
    addedByThisTick,
    otherDoneSessionPoints,
    manuallyTickedPoints = [],
  } = input;

  if (allPoints.length === 0) {
    return { nextDonePoints: [], nextMastery: 'TODO' };
  }

  const protectedSet = new Set<string>([...otherDoneSessionPoints, ...manuallyTickedPoints]);
  const removableSet = new Set(addedByThisTick.filter((p) => !protectedSet.has(p)));
  const nextDonePoints = currentDonePoints.filter((p) => !removableSet.has(p));
  const doneCount = nextDonePoints.length;
  const nextMastery: 'TODO' | 'OKAY' | 'SOLID' =
    doneCount >= allPoints.length ? 'SOLID' : doneCount > 0 ? 'OKAY' : 'TODO';

  return { nextDonePoints, nextMastery };
}

/**
 * When a user manually ticks a point done in Syllabus, remove that point from every
 * PENDING non-revision session for that unit. If a session has 0 points left, mark it DONE.
 */
export function reconcilePendingSessionsOnManualPointTick<T extends BlockPointsLike>(input: {
  blocks: readonly T[];
  topicId: string;
  tickedPoint: string;
  nowMs?: number;
}): {
  blocks: T[];
  changedBlocks: T[];
  autoCompletedIds: string[];
} {
  const now = input.nowMs ?? Date.now();
  const normTick = input.tickedPoint.trim().toLowerCase();
  const changedBlocks: T[] = [];
  const autoCompletedIds: string[] = [];

  const next = input.blocks.map((b) => {
    if (
      b.topic_id !== input.topicId ||
      b.status !== 'PENDING' ||
      b.block_kind === 'REVISION'
    ) {
      return b;
    }
    const pts = getBlockPoints(b);
    if (!pts || pts.length === 0) return b;
    const remaining = pts.filter((p) => p.trim().toLowerCase() !== normTick);
    if (remaining.length === pts.length) return b;

    const json = JSON.stringify(remaining);
    const updated: T =
      remaining.length === 0
        ? {
            ...b,
            points_json: json,
            target_subtopics_json: json,
            status: 'DONE',
            completed_at: now,
          }
        : {
            ...b,
            points_json: json,
            target_subtopics_json: json,
          };
    changedBlocks.push(updated);
    if (remaining.length === 0) autoCompletedIds.push(b.id);
    return updated;
  });

  return { blocks: next, changedBlocks, autoCompletedIds };
}

/**
 * Finds units that were marked fully done by a legacy session with missing `points_json`
 * (possibly overstated by the pre-P0 bug). Never mutates any data.
 */
export function findOverstatedUnits(input: {
  topics: readonly TopicPointsLike[];
  studyBlocks: readonly BlockPointsLike[];
}): TopicPointsLike[] {
  const legacyDoneTopicIds = new Set<string>();
  for (const b of input.studyBlocks) {
    if (
      b.topic_id &&
      b.status === 'DONE' &&
      b.block_kind !== 'REVISION' &&
      getBlockPoints(b) === null
    ) {
      legacyDoneTopicIds.add(b.topic_id);
    }
  }

  return input.topics.filter((tp) => {
    if (!legacyDoneTopicIds.has(tp.id)) return false;
    const allSubs = parseJsonStringArray(tp.subtopics_json) ?? [];
    if (allSubs.length <= 1) return false;
    const doneSubs = parseJsonStringArray(tp.subtopics_done_json) ?? [];
    return tp.mastery_status === 'SOLID' || doneSubs.length >= allSubs.length;
  });
}
