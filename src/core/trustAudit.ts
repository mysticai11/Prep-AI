// Pure TypeScript Trust & Coverage Audit Engine (zero RN / Expo imports).
import type {
  DbCanonicalTopicRow,
  DbStudyBlockRow,
  DbWorkspaceRow,
  DbWorkspaceTopicRow,
} from '../db/repository';
import { addDays, diffDays } from './time/studyDate';
import type { StudyDate } from '../types/schema';

export type OverdueRecoveryMode = 'MOVE_TO_TODAY' | 'SPREAD_3_DAYS' | 'SHIFT_SCHEDULE_1_DAY';

export interface TopicProgress {
  subtopics: string[];
  doneList: string[];
  totalSubtopics: number;
  doneSubtopics: number;
  isStrictlyDone: boolean;
  pct: number;
}

export interface CoverageAuditReport {
  isVerifiedByUser: boolean;
  verifiedAt: number | null;
  verifiedSource: string | null;
  totalTopics: number;
  doneTopics: number;
  inProgressTopics: number;
  scheduledCount: number;
  unscheduledTopics: DbCanonicalTopicRow[];
  overdueBlocks: DbStudyBlockRow[];
  pendingRevisions: DbStudyBlockRow[];
  estimatedFinishDay: number;
  estimatedFinishDate: string | null;
  daysDeltaVsExam: number | null;
  trustStatus: 'VERIFIED' | 'DRAFT';
}

export function parseStringList(json?: string | null): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter((item) => item.length > 0);
  } catch {
    return [];
  }
}

export function parseRevisionOffsets(json?: string | null): number[] {
  if (!json) return [3, 7];
  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) return [3, 7];
    const clean = parsed
      .map((n) => Math.floor(Number(n)))
      .filter((n) => Number.isFinite(n) && n >= 1 && n <= 90);
    return clean.length > 0 ? Array.from(new Set(clean)).sort((a, b) => a - b) : [3, 7];
  } catch {
    return [3, 7];
  }
}

export function computeTodayDayIndex(
  startDate: string | null | undefined,
  todayIso: StudyDate,
): { todayDay: number; startsInDays: number } {
  if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    return { todayDay: 1, startsInDays: 0 };
  }
  const delta = diffDays(startDate as StudyDate, todayIso);
  if (delta < 0) {
    return { todayDay: 1, startsInDays: Math.abs(delta) };
  }
  return { todayDay: delta + 1, startsInDays: 0 };
}

/**
 * Single source of truth for topic completion.
 * A topic with subtopics is ONLY strictly done when ALL of its subtopics are checked.
 */
export function computeTopicProgress(topic: DbCanonicalTopicRow): TopicProgress {
  const subtopics = parseStringList(topic.subtopics_json);
  const doneRaw = new Set(parseStringList(topic.subtopics_done_json));
  const doneList = subtopics.filter((s) => doneRaw.has(s));
  const totalSubtopics = subtopics.length;
  const doneSubtopics = doneList.length;

  if (totalSubtopics === 0) {
    const done = topic.mastery_status === 'SOLID';
    return {
      subtopics: [],
      doneList: [],
      totalSubtopics: 0,
      doneSubtopics: 0,
      isStrictlyDone: done,
      pct: done ? 100 : topic.mastery_status === 'OKAY' ? 50 : 0,
    };
  }

  const isStrictlyDone = doneSubtopics === totalSubtopics;
  return {
    subtopics,
    doneList,
    totalSubtopics,
    doneSubtopics,
    isStrictlyDone,
    pct: Math.round((doneSubtopics / totalSubtopics) * 100),
  };
}

/**
 * Computes exact, transparent syllabus coverage & finish-date proof.
 */
export function auditSyllabusCoverage(params: {
  workspace: DbWorkspaceRow | null | undefined;
  topics: DbCanonicalTopicRow[];
  workspaceTopics: DbWorkspaceTopicRow[];
  blocks: DbStudyBlockRow[];
  currentDayIndex: number;
  todayIso: string;
}): CoverageAuditReport {
  const { workspace, topics, workspaceTopics, blocks, currentDayIndex, todayIso } = params;
  if (!workspace) {
    return {
      isVerifiedByUser: false,
      verifiedAt: null,
      verifiedSource: null,
      totalTopics: 0,
      doneTopics: 0,
      inProgressTopics: 0,
      scheduledCount: 0,
      unscheduledTopics: [],
      overdueBlocks: [],
      pendingRevisions: [],
      estimatedFinishDay: Math.max(1, currentDayIndex),
      estimatedFinishDate: null,
      daysDeltaVsExam: null,
      trustStatus: 'DRAFT',
    };
  }

  const linkSet = new Set(
    workspaceTopics
      .filter((wt) => wt.workspace_id === workspace.id)
      .map((wt) => wt.topic_id),
  );
  const activeTopics = topics
    .filter((t) => linkSet.has(t.id) && t.skipped !== 1)
    .sort((a, b) => (a.priority_order ?? 100) - (b.priority_order ?? 100));

  const wsBlocks = blocks.filter((b) => b.workspace_id === workspace.id);
  const scheduledTopicIds = new Set<string>();
  const overdueBlocks: DbStudyBlockRow[] = [];
  const pendingRevisions: DbStudyBlockRow[] = [];
  let maxPendingStudyDay = currentDayIndex;
  let hasPendingStudy = false;

  const todayInfo = computeTodayDayIndex(workspace.start_date, todayIso as StudyDate);
  const safeCurrentDay = todayInfo.startsInDays > 0 ? 1 : Math.max(1, currentDayIndex);

  for (const b of wsBlocks) {
    if (b.topic_id) scheduledTopicIds.add(b.topic_id);
    if (todayInfo.startsInDays === 0 && b.status === 'PENDING' && b.day_index < safeCurrentDay) {
      overdueBlocks.push(b);
    }
    if (b.status === 'PENDING' && b.block_kind === 'REVISION') {
      pendingRevisions.push(b);
    }
    if (b.status === 'PENDING' && (b.block_kind ?? 'STUDY') !== 'REVISION') {
      hasPendingStudy = true;
      if (b.day_index > maxPendingStudyDay) maxPendingStudyDay = b.day_index;
    }
  }

  let doneTopics = 0;
  let inProgressTopics = 0;
  const unscheduledTopics: DbCanonicalTopicRow[] = [];

  for (const t of activeTopics) {
    const p = computeTopicProgress(t);
    if (p.isStrictlyDone) {
      doneTopics++;
    } else if (p.doneSubtopics > 0 || t.mastery_status === 'OKAY') {
      inProgressTopics++;
    }
    if (!p.isStrictlyDone && !scheduledTopicIds.has(t.id)) {
      unscheduledTopics.push(t);
    }
  }

  const scheduledCount = activeTopics.filter(
    (t) => computeTopicProgress(t).isStrictlyDone || scheduledTopicIds.has(t.id),
  ).length;

  const estimatedFinishDay = hasPendingStudy ? maxPendingStudyDay : Math.max(1, currentDayIndex);
  const startBase = (workspace.start_date && /^\d{4}-\d{2}-\d{2}$/.test(workspace.start_date)
    ? workspace.start_date
    : todayIso) as StudyDate;
  const estimatedFinishDate = addDays(startBase, Math.max(0, estimatedFinishDay - 1));

  let daysDeltaVsExam: number | null = null;
  if (workspace.exam_date && /^\d{4}-\d{2}-\d{2}$/.test(workspace.exam_date)) {
    const [ey, em, ed] = workspace.exam_date.split('-').map(Number);
    const [fy, fm, fd] = estimatedFinishDate.split('-').map(Number);
    const examMs = Date.UTC(ey, em - 1, ed);
    const finishMs = Date.UTC(fy, fm - 1, fd);
    daysDeltaVsExam = Math.round((examMs - finishMs) / 86400000);
  }

  const isVerifiedByUser = Boolean(workspace.verified_at);

  return {
    isVerifiedByUser,
    verifiedAt: workspace.verified_at ?? null,
    verifiedSource: workspace.verified_source ?? null,
    totalTopics: activeTopics.length,
    doneTopics,
    inProgressTopics,
    scheduledCount,
    unscheduledTopics,
    overdueBlocks: overdueBlocks.sort((a, b) => a.day_index - b.day_index),
    pendingRevisions: pendingRevisions.sort((a, b) => a.day_index - b.day_index),
    estimatedFinishDay,
    estimatedFinishDate,
    daysDeltaVsExam,
    trustStatus: isVerifiedByUser ? 'VERIFIED' : 'DRAFT',
  };
}

/**
 * Generates idempotent +3d / +7d (or custom) revision blocks when a topic finishes.
 */
export function buildRevisionBlocksForTopic(params: {
  workspaceId: string;
  topic: DbCanonicalTopicRow;
  completedOnDay: number;
  revisionOffsets?: number[];
  existingBlocks: DbStudyBlockRow[];
  nowMs?: number;
}): DbStudyBlockRow[] {
  const { workspaceId, topic, completedOnDay, existingBlocks } = params;
  const offsets = params.revisionOffsets && params.revisionOffsets.length > 0
    ? params.revisionOffsets
    : [3, 7];
  const now = params.nowMs ?? Date.now();
  const created: DbStudyBlockRow[] = [];

  offsets.forEach((offset, idx) => {
    const step = idx + 1;
    const exists = existingBlocks.some(
      (b) =>
        b.workspace_id === workspaceId &&
        b.topic_id === topic.id &&
        b.block_kind === 'REVISION' &&
        b.revision_step === step,
    );
    if (exists) return;

    const targetDay = Math.max(1, completedOnDay + offset);
    created.push({
      id: `rev_${workspaceId}_${topic.id}_s${step}_${now}`,
      workspace_id: workspaceId,
      day_index: targetDay,
      topic_id: topic.id,
      title: `Review: ${topic.title}`,
      subject: topic.subject,
      mins: 20,
      status: 'PENDING',
      completed_at: null,
      pushed_from_day: completedOnDay,
      class_number: null,
      is_custom: 0,
      block_kind: 'REVISION',
      revision_step: step,
    });
  });

  return created;
}

/**
 * Explicit zero-loss overdue recovery preserving every DONE block untouched.
 */
export function applyOverdueRecovery(params: {
  mode: OverdueRecoveryMode;
  workspaceId: string;
  currentDayIndex: number;
  blocks: DbStudyBlockRow[];
}): DbStudyBlockRow[] {
  const { mode, workspaceId, currentDayIndex, blocks } = params;
  const safeCurrent = Math.max(1, Math.floor(currentDayIndex));

  const overdueIds = new Set(
    blocks
      .filter(
        (b) =>
          b.workspace_id === workspaceId &&
          b.status === 'PENDING' &&
          b.day_index < safeCurrent,
      )
      .sort((a, b) => a.day_index - b.day_index)
      .map((b) => b.id),
  );

  if (overdueIds.size === 0) return blocks;

  if (mode === 'MOVE_TO_TODAY') {
    return blocks.map((b) =>
      overdueIds.has(b.id)
        ? {
            ...b,
            day_index: safeCurrent,
            pushed_from_day: b.pushed_from_day ?? b.day_index,
          }
        : b,
    );
  }

  if (mode === 'SPREAD_3_DAYS') {
    let cursor = 0;
    const orderedIds = blocks
      .filter((b) => overdueIds.has(b.id))
      .sort((a, b) => a.day_index - b.day_index)
      .map((b) => b.id);
    const targetDayById = new Map<string, number>();
    for (const id of orderedIds) {
      targetDayById.set(id, safeCurrent + (cursor % 3));
      cursor++;
    }
    return blocks.map((b) => {
      const nextDay = targetDayById.get(b.id);
      if (nextDay === undefined) return b;
      return {
        ...b,
        day_index: nextDay,
        pushed_from_day: b.pushed_from_day ?? b.day_index,
      };
    });
  }

  // SHIFT_SCHEDULE_1_DAY: push all pending blocks at/after the earliest overdue day
  // so every overdue item moves forward by 1 day without silently deleting anything.
  const earliestOverdue = blocks
    .filter((b) => overdueIds.has(b.id))
    .reduce((m, b) => Math.min(m, b.day_index), safeCurrent);
  const delta = Math.max(1, safeCurrent - earliestOverdue);

  return blocks.map((b) => {
    if (b.workspace_id !== workspaceId || b.status !== 'PENDING') return b;
    if (b.day_index < earliestOverdue) return b;
    return {
      ...b,
      day_index: b.day_index + delta,
      pushed_from_day: overdueIds.has(b.id) ? b.pushed_from_day ?? b.day_index : b.pushed_from_day,
    };
  });
}
