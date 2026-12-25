import type {
  DbCanonicalTopicRow,
  DbCourseClassRow,
  DbStudyBlockRow,
  DbSubjectConfigRow,
  DbTelemetrySessionRow,
  DbWorkspaceRow,
} from '../db/repository';

export interface CompressedDayResult {
  blocks: DbStudyBlockRow[];
  totalMins: number;
}

/**
 * Compresses today's study blocks to fit inside a 120-minute `2h day` budget
 * without dropping any block permanently — scales down pending durations and
 * prioritizes high-yield / mock / recall blocks.
 */
export function compressDayToTwoHours(
  dayBlocks: DbStudyBlockRow[],
  highYieldTopicIds: Set<string>,
  budgetMins = 120,
): CompressedDayResult {
  const pending = dayBlocks.filter((b) => b.status === 'PENDING');
  if (pending.length === 0) return { blocks: dayBlocks, totalMins: 0 };

  const currentPendingSum = pending.reduce((acc, b) => acc + b.mins, 0);
  if (currentPendingSum <= budgetMins) {
    return { blocks: dayBlocks, totalMins: currentPendingSum };
  }

  const prioritized = [...pending].sort((a, b) => {
    const aHy = a.topic_id && highYieldTopicIds.has(a.topic_id) ? 1 : 0;
    const bHy = b.topic_id && highYieldTopicIds.has(b.topic_id) ? 1 : 0;
    return bHy - aHy;
  });

  const ratio = budgetMins / currentPendingSum;
  let allocated = 0;
  const scaledMap = new Map<string, number>();

  prioritized.forEach((b, idx) => {
    if (idx === prioritized.length - 1) {
      scaledMap.set(b.id, Math.max(15, budgetMins - allocated));
    } else {
      const m = Math.max(15, Math.round((b.mins * ratio) / 5) * 5);
      scaledMap.set(b.id, m);
      allocated += m;
    }
  });

  const blocks = dayBlocks.map((b) =>
    b.status === 'PENDING' && scaledMap.has(b.id)
      ? { ...b, mins: scaledMap.get(b.id)! }
      : b,
  );
  return {
    blocks,
    totalMins: blocks.filter((b) => b.status === 'PENDING').reduce((s, b) => s + b.mins, 0),
  };
}

/**
 * Absorb this week: distributes missed minutes from prior days proportionally
 * across the remaining days of the current 7-day week (preserving completed blocks).
 */
export function absorbMissedThisWeek(
  allBlocks: DbStudyBlockRow[],
  currentDayIndex: number,
): DbStudyBlockRow[] {
  const missed = allBlocks.filter(
    (b) => b.day_index < currentDayIndex && b.status === 'PENDING',
  );
  if (missed.length === 0) return allBlocks;

  const weekEndDay = Math.ceil(currentDayIndex / 7) * 7;
  const targetDays: number[] = [];
  for (let d = currentDayIndex; d <= weekEndDay; d++) targetDays.push(d);
  if (targetDays.length === 0) targetDays.push(currentDayIndex);

  let cursor = 0;
  const missedIds = new Set(missed.map((m) => m.id));
  return allBlocks.map((b) => {
    if (!missedIds.has(b.id)) return b;
    const destDay = targetDays[cursor % targetDays.length];
    cursor++;
    return {
      ...b,
      day_index: destDay,
      pushed_from_day: b.pushed_from_day ?? b.day_index,
    };
  });
}

/**
 * Ripple dates: shifts all uncompleted blocks from `fromDayIndex` forward by 1 day
 * without dropping syllabus coverage.
 */
export function rippleBlocksForward(
  allBlocks: DbStudyBlockRow[],
  fromDayIndex: number,
  maxDayIndex = 62,
): DbStudyBlockRow[] {
  return allBlocks.map((b) => {
    if (b.status === 'PENDING' && b.day_index >= fromDayIndex) {
      return {
        ...b,
        day_index: Math.min(maxDayIndex, b.day_index + 1),
        pushed_from_day: b.pushed_from_day ?? b.day_index,
      };
    }
    return b;
  });
}

/**
 * Final 10-Day Taper detector: last `taperDays` (default 10, i.e. Day 53..62 on a 62-day sprint).
 * Zero new topics allowed during taper — only mocks, autopsy review, typing & FSRS recall.
 */
export function isDayInTaperWindow(
  dayIndex: number,
  totalDays: number,
  taperDays = 10,
): boolean {
  const taperStart = Math.max(1, totalDays - taperDays + 1);
  return dayIndex >= taperStart && dayIndex <= totalDays;
}

/**
 * 7-Day Emergency Mode: prunes uncompleted non-core blocks down to the top 60%
 * High-Yield Core topics + mock/typing/recall essentials.
 */
export function applySevenDayEmergencyPrune(
  allBlocks: DbStudyBlockRow[],
  top60CoreTopicIds: Set<string>,
  currentDayIndex: number,
): DbStudyBlockRow[] {
  return allBlocks.filter((b) => {
    if (b.status === 'DONE' || b.day_index < currentDayIndex) return true;
    if (!b.topic_id) return true; // Keep mocks, typing drills, recall
    return top60CoreTopicIds.has(b.topic_id);
  });
}

/**
 * Injects a targeted 35-minute remediation block into tomorrow (`currentDayIndex + 1`)
 * from Sectional ROI Gap -> Boost tomorrow.
 */
export function createBoostTomorrowBlock(params: {
  workspaceId: string;
  currentDayIndex: number;
  subject: string;
  title: string;
}): DbStudyBlockRow {
  return {
    id: `boost_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    workspace_id: params.workspaceId,
    day_index: params.currentDayIndex + 1,
    topic_id: null,
    title: params.title,
    subject: params.subject,
    mins: 35,
    status: 'PENDING',
    completed_at: null,
    pushed_from_day: null,
  };
}

export interface PeakWindowSummary {
  hasData: boolean;
  windowLabel: string;
  completedCount: number;
}

/**
 * Peak Energy-Window Telemetry: finds the user's highest-completion 3-hour window
 * strictly from real logged telemetry sessions (returns `hasData: false` when empty).
 */
export function computePeakEnergyWindow(sessions: DbTelemetrySessionRow[]): PeakWindowSummary {
  const completed = sessions.filter((s) => s.completed === 1);
  if (completed.length === 0) {
    return { hasData: false, windowLabel: '—', completedCount: 0 };
  }

  const hourBuckets = new Array<number>(24).fill(0);
  for (const s of completed) {
    const h = Math.max(0, Math.min(23, s.completion_hour));
    hourBuckets[h] += 1;
  }

  let bestStart = 6;
  let bestSum = -1;
  for (let h = 0; h < 24; h++) {
    const sum =
      hourBuckets[h] + hourBuckets[(h + 1) % 24] + hourBuckets[(h + 2) % 24];
    if (sum > bestSum) {
      bestSum = sum;
      bestStart = h;
    }
  }
  const endHour = (bestStart + 3) % 24;
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    hasData: true,
    windowLabel: `${pad(bestStart)}:00–${pad(endHour)}:00`,
    completedCount: bestSum,
  };
}

// ---------------------------------------------------------------------------
// Kuon v4.2 — Dual Tracking Mode (class_based vs. topic_based) Pure Engine
// ---------------------------------------------------------------------------

export function buildCourseClassId(
  workspaceId: string,
  subjectId: string,
  classNumber: number,
): string {
  const safeSub = subjectId.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  return `cls_${workspaceId}_${safeSub}_${String(classNumber).padStart(3, '0')}`;
}

export function formatCourseClassTitle(
  courseName: string,
  subjectId: string,
  classNumber: number,
  optionalNoteTitle?: string | null,
): string {
  const label = courseName.trim() || subjectId;
  const numStr = String(classNumber).padStart(2, '0');
  const note = (optionalNoteTitle ?? '').trim();
  return note ? `${label} — Class ${numStr}: ${note}` : `${label} — Class ${numStr}`;
}

/**
 * Generates clean pending class rows 01..totalClasses (zero fake defaults).
 * Preserves any existing rows untouched (including DONE status, notes, linked topics, PDFs).
 */
export function buildInitialCourseClasses(
  config: DbSubjectConfigRow,
  existing: DbCourseClassRow[] = [],
): DbCourseClassRow[] {
  const total = Math.max(1, Math.min(500, Math.floor(config.total_classes || 1)));
  const existingMap = new Map<number, DbCourseClassRow>();
  for (const row of existing) {
    if (row.workspace_id === config.workspace_id && row.subject_id === config.subject_id) {
      existingMap.set(row.class_number, row);
    }
  }
  const out: DbCourseClassRow[] = [];
  for (let n = 1; n <= total; n++) {
    const prev = existingMap.get(n);
    if (prev) {
      out.push(prev);
    } else {
      out.push({
        id: buildCourseClassId(config.workspace_id, config.subject_id, n),
        workspace_id: config.workspace_id,
        subject_id: config.subject_id,
        class_number: n,
        title: '',
        notes: '',
        status: 'PENDING',
        revised: 0,
        linked_topic_ids_json: '[]',
        pdf_uri: null,
        pdf_page: null,
        completed_at: null,
      });
    }
  }
  return out;
}

export function getNextPendingClass(
  classes: DbCourseClassRow[],
  workspaceId: string,
  subjectId: string,
  excludeNumbers?: Set<number>,
): DbCourseClassRow | null {
  const filtered = classes
    .filter(
      (c) =>
        c.workspace_id === workspaceId &&
        c.subject_id === subjectId &&
        c.status === 'PENDING' &&
        (!excludeNumbers || !excludeNumbers.has(c.class_number)),
    )
    .sort((a, b) => a.class_number - b.class_number);
  return filtered[0] ?? null;
}

/**
 * Dynamic workspace horizon (fixes hardcoded 62-day cap on 3-month / 4-month plans).
 */
export function getWorkspaceMaxDay(
  blocks: DbStudyBlockRow[],
  workspace?: Pick<DbWorkspaceRow, 'id' | 'is_dated' | 'pace_weeks'> | null,
): number {
  const paceDays =
    workspace && workspace.is_dated === 1
      ? Math.max(62, (workspace.pace_weeks || 8) * 7)
      : 62;
  const maxBlock = blocks.reduce(
    (m, b) => (!workspace || b.workspace_id === workspace.id ? Math.max(m, b.day_index) : m),
    1,
  );
  return Math.max(paceDays, maxBlock);
}

/**
 * Reconciles future unstarted non-custom PENDING blocks for a class_based subject
 * so Today and Plan auto-generate sequential lecture blocks (e.g. Maths Hero — Class 15)
 * and auto-advance whenever classes are marked Done/Pending.
 * Never mutates DONE blocks or user-customized (is_custom === 1) blocks.
 */
export function reconcileFutureClassBlocks(params: {
  allBlocks: DbStudyBlockRow[];
  config: DbSubjectConfigRow;
  classes: DbCourseClassRow[];
  startFromDay: number;
  totalDays: number;
  isDated: boolean;
  taperDays?: number;
  defaultMins?: number;
}): DbStudyBlockRow[] {
  const {
    allBlocks,
    config,
    classes,
    startFromDay,
    totalDays,
    isDated,
    taperDays = 10,
    defaultMins = 60,
  } = params;

  const wsId = config.workspace_id;
  const subId = config.subject_id;
  const perDay = Math.max(1, Math.min(6, Math.floor(config.classes_per_day || 1)));
  const safeTaper = taperDays <= 0 ? 0 : Math.min(14, taperDays);
  const taperStart =
    isDated && safeTaper > 0 ? Math.max(1, totalDays - safeTaper + 1) : totalDays + 1;

  const pendingQueue = classes
    .filter((c) => c.workspace_id === wsId && c.subject_id === subId && c.status === 'PENDING')
    .sort((a, b) => a.class_number - b.class_number);

  // Preserve custom and DONE blocks; also preserve any blocks on other workspaces/subjects or past days
  const kept: DbStudyBlockRow[] = [];
  const scheduledNums = new Set<number>();
  const existingSlotsByDay = new Map<number, number>();
  const maxDayLimit = Math.max(startFromDay, totalDays);

  for (const b of allBlocks) {
    const isTargetSub = b.workspace_id === wsId && b.subject === subId;
    if (!isTargetSub) {
      kept.push(b);
      continue;
    }
    const isFutureAuto =
      b.status === 'PENDING' && b.day_index >= startFromDay && (b.is_custom ?? 0) !== 1;
    if (isFutureAuto) {
      continue; // will be re-emitted sequentially below
    }
    kept.push(b);
    if (b.status === 'PENDING' && b.day_index >= startFromDay) {
      if (b.class_number != null) scheduledNums.add(b.class_number);
      existingSlotsByDay.set(b.day_index, (existingSlotsByDay.get(b.day_index) ?? 0) + 1);
    }
  }

  let qIdx = 0;
  const nextUnscheduled = (): DbCourseClassRow | null => {
    while (qIdx < pendingQueue.length) {
      const c = pendingQueue[qIdx++];
      if (!scheduledNums.has(c.class_number)) return c;
    }
    return null;
  };

  const added: DbStudyBlockRow[] = [];
  const daysToFill = isDated ? maxDayLimit : startFromDay;
  for (let d = startFromDay; d <= daysToFill; d++) {
    if (isDated) {
      const dow = (d - 1) % 7;
      if (dow === 5 || dow === 6) continue; // Keep Sat Retest & Sun Full Mock sacred
      if (d >= taperStart) break; // Respect Final Taper zone
    }
    const already = existingSlotsByDay.get(d) ?? 0;
    const slotsLeft = Math.max(0, perDay - already);
    for (let s = 0; s < slotsLeft; s++) {
      const nextCls = nextUnscheduled();
      if (!nextCls) break;
      added.push({
        id: `clsblk_${wsId}_${subId.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_d${d}_c${nextCls.class_number}`,
        workspace_id: wsId,
        day_index: d,
        topic_id: null,
        title: formatCourseClassTitle(
          config.course_name,
          subId,
          nextCls.class_number,
          nextCls.title,
        ),
        subject: subId,
        mins: defaultMins,
        status: 'PENDING',
        completed_at: null,
        pushed_from_day: null,
        class_number: nextCls.class_number,
        is_custom: 0,
      });
    }
    if (qIdx >= pendingQueue.length) break;
  }

  return [...kept, ...added].sort((a, b) => a.day_index - b.day_index || a.id.localeCompare(b.id));
}

/**
 * Finds all course classes linked to a canonical topic (used to tie PYQ Diagnostic Weakness back to lectures).
 */
export function findClassesLinkedToTopic(
  classes: DbCourseClassRow[],
  workspaceId: string,
  topicId: string,
): DbCourseClassRow[] {
  const matched: DbCourseClassRow[] = [];
  for (const c of classes) {
    if (c.workspace_id !== workspaceId) continue;
    try {
      const ids = JSON.parse(c.linked_topic_ids_json || '[]') as string[];
      if (ids.includes(topicId)) matched.push(c);
    } catch {
      // ignore malformed json
    }
  }
  return matched.sort((a, b) => a.class_number - b.class_number);
}

/**
 * Pure priority reorder helper for topics within a subject (returns updated priority_order pairs).
 */
export function reorderTopicPriorityList(
  topics: DbCanonicalTopicRow[],
  topicId: string,
  direction: 'UP' | 'DOWN',
): Array<{ id: string; priority_order: number }> {
  const sorted = [...topics].sort(
    (a, b) => (a.priority_order ?? 100) - (b.priority_order ?? 100) || a.title.localeCompare(b.title),
  );
  const idx = sorted.findIndex((t) => t.id === topicId);
  if (idx === -1) return [];
  const targetIdx = direction === 'UP' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= sorted.length) return [];
  const swapped = [...sorted];
  const temp = swapped[idx];
  swapped[idx] = swapped[targetIdx];
  swapped[targetIdx] = temp;
  return swapped.map((t, i) => ({ id: t.id, priority_order: (i + 1) * 10 }));
}

export interface ManualDayPlanEntry {
  topicId: string | null;
  title: string;
}

/**
 * Manually loads a subject's full syllabus (or pasted topic list) into day-wise
 * study blocks starting from `startDay`. Preserves all DONE blocks and custom
 * blocks from other subjects. Optionally replaces unstarted pending auto-blocks
 * for that subject in the scheduled day range.
 */
export function scheduleSubjectTopicsDayWise(params: {
  allBlocks: DbStudyBlockRow[];
  workspaceId: string;
  subject: string;
  entries: ManualDayPlanEntry[];
  startDay: number;
  topicsPerDay: number;
  minsPerBlock: number;
  includeWeekends: boolean;
  replacePendingForSubject?: boolean;
}): { blocks: DbStudyBlockRow[]; startDay: number; endDay: number; count: number } {
  const {
    allBlocks,
    workspaceId,
    subject,
    entries,
    startDay,
    topicsPerDay,
    minsPerBlock,
    includeWeekends,
    replacePendingForSubject = true,
  } = params;

  const cleanEntries = entries
    .map((e) => ({ topicId: e.topicId, title: e.title.trim() }))
    .filter((e) => e.title.length > 0);
  if (cleanEntries.length === 0) {
    return { blocks: allBlocks, startDay, endDay: startDay, count: 0 };
  }

  const perDay = Math.max(1, Math.min(6, Math.floor(topicsPerDay || 1)));
  const safeStart = Math.max(1, Math.floor(startDay || 1));
  const safeMins = Math.max(10, Math.min(240, Math.round(minsPerBlock || 60)));

  const kept = replacePendingForSubject
    ? allBlocks.filter(
        (b) =>
          !(
            b.workspace_id === workspaceId &&
            b.subject === subject &&
            b.status === 'PENDING' &&
            b.day_index >= safeStart &&
            (b.is_custom ?? 0) !== 1
          ),
      )
    : [...allBlocks];

  const added: DbStudyBlockRow[] = [];
  let cursorDay = safeStart;
  let usedToday = 0;
  let endDay = safeStart;

  const advanceToValidDay = () => {
    while (!includeWeekends) {
      const dow = (cursorDay - 1) % 7;
      if (dow === 5 || dow === 6) {
        cursorDay += 1;
      } else {
        break;
      }
    }
  };

  advanceToValidDay();
  const stamp = Date.now();
  cleanEntries.forEach((entry, idx) => {
    if (usedToday >= perDay) {
      cursorDay += 1;
      usedToday = 0;
      advanceToValidDay();
    }
    added.push({
      id: `subplan_${workspaceId}_${stamp}_${idx}`,
      workspace_id: workspaceId,
      day_index: cursorDay,
      topic_id: entry.topicId,
      title: entry.title,
      subject,
      mins: safeMins,
      status: 'PENDING',
      completed_at: null,
      pushed_from_day: null,
      class_number: null,
      is_custom: 1,
    });
    endDay = cursorDay;
    usedToday += 1;
  });

  const merged = [...kept, ...added].sort(
    (a, b) => a.day_index - b.day_index || a.id.localeCompare(b.id),
  );
  return { blocks: merged, startDay: safeStart, endDay, count: added.length };
}
