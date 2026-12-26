// Pure TypeScript engine for Kuon's Offline Exam Sheet poster (zero RN / Expo imports).
import { addDays, diffDays, getLogicalStudyDate } from './time/studyDate';
import type { StudyDate } from '../types/schema';

export interface ExamSheetWorkspaceInput {
  id: string;
  name: string;
  start_date: string | null;
  exam_date: string | null;
}

export interface ExamSheetBlockInput {
  id: string;
  workspace_id: string;
  day_index: number;
  title: string;
  subject: string;
  mins: number;
  status: 'PENDING' | 'DONE';
}

export interface ExamSheetTelemetryInput {
  id: string;
  block_id: string | null;
  started_at: number;
  ended_at: number;
  completed: number;
}

export interface ExamSheetStroke {
  kind: 'TIMED' | 'TICKED';
  mins: number;
  blockId: string | null;
}

export interface ExamSheetDayRow {
  dayIndex: number;
  strokes: ExamSheetStroke[];
  totalMins: number;
  isMissed: boolean;
  isCleared: boolean;
}

export interface ExamSheetModel {
  workspaceId: string;
  workspaceName: string;
  startDateIso: string;
  endDateIso: string;
  generatedDateIso: string;
  days: ExamSheetDayRow[];
  totalTimedMins: number;
  totalTickedMins: number;
  totalStudyMins: number;
  activeDaysCount: number;
  clearedDaysCount: number;
  maxDayMins: number;
  topicsDone: number;
  topicsTotal: number;
}

export function buildExamSheetModel(input: {
  workspace: ExamSheetWorkspaceInput;
  blocks: readonly ExamSheetBlockInput[];
  telemetrySessions: readonly ExamSheetTelemetryInput[];
  topicsDone: number;
  topicsTotal: number;
  todayDayIndex: number;
  todayIso: string;
}): ExamSheetModel {
  const {
    workspace,
    blocks,
    telemetrySessions,
    topicsDone,
    topicsTotal,
    todayDayIndex,
    todayIso,
  } = input;

  const wsBlocks = blocks.filter((b) => b.workspace_id === workspace.id);
  const blockById = new Map<string, ExamSheetBlockInput>();
  for (const b of wsBlocks) {
    blockById.set(b.id, b);
  }

  const startIso = (
    workspace.start_date && /^\d{4}-\d{2}-\d{2}$/.test(workspace.start_date)
      ? workspace.start_date
      : todayIso
  ) as StudyDate;

  const timedBlockIds = new Set<string>();
  const strokesByDay = new Map<number, ExamSheetStroke[]>();
  const addStroke = (dayIndex: number, stroke: ExamSheetStroke) => {
    if (dayIndex < 1) return;
    const list = strokesByDay.get(dayIndex);
    if (list) list.push(stroke);
    else strokesByDay.set(dayIndex, [stroke]);
  };

  let totalTimedMins = 0;
  let totalTickedMins = 0;
  let maxActiveDay = 0;

  // 1. Timed sessions -> solid TIMED strokes (real elapsed minutes)
  for (const session of telemetrySessions) {
    const mins = Math.max(1, Math.round((session.ended_at - session.started_at) / 60_000));
    let targetDay: number | null = null;
    if (session.block_id) {
      const blk = blockById.get(session.block_id);
      if (!blk) continue; // belongs to another workspace
      targetDay = blk.day_index;
      timedBlockIds.add(blk.id);
    } else {
      const sessIso = getLogicalStudyDate(session.started_at);
      const offset = diffDays(startIso, sessIso);
      if (offset >= 0) targetDay = offset + 1;
    }
    if (targetDay !== null && targetDay >= 1) {
      addStroke(targetDay, { kind: 'TIMED', mins, blockId: session.block_id });
      totalTimedMins += mins;
      if (targetDay > maxActiveDay) maxActiveDay = targetDay;
    }
  }

  // 2. DONE blocks without linked telemetry -> outlined TICKED strokes (never double-counted)
  const scheduledByDay = new Map<number, { total: number; done: number }>();
  for (const blk of wsBlocks) {
    const stat = scheduledByDay.get(blk.day_index) ?? { total: 0, done: 0 };
    stat.total += 1;
    if (blk.status === 'DONE') stat.done += 1;
    scheduledByDay.set(blk.day_index, stat);

    if (blk.status === 'DONE' && !timedBlockIds.has(blk.id)) {
      const mins = Math.max(1, Math.round(blk.mins));
      addStroke(blk.day_index, { kind: 'TICKED', mins, blockId: blk.id });
      totalTickedMins += mins;
      if (blk.day_index > maxActiveDay) maxActiveDay = blk.day_index;
    }
  }

  const maxScheduledDay = wsBlocks.reduce((acc, b) => Math.max(acc, b.day_index), 0);
  const spanDays = Math.min(
    120,
    Math.max(14, todayDayIndex, maxActiveDay, Math.min(30, maxScheduledDay)),
  );

  const days: ExamSheetDayRow[] = [];
  let maxDayMins = 0;
  let activeDaysCount = 0;
  let clearedDaysCount = 0;

  for (let d = 1; d <= spanDays; d++) {
    const strokes = strokesByDay.get(d) ?? [];
    const totalMins = strokes.reduce((sum, s) => sum + s.mins, 0);
    const stat = scheduledByDay.get(d);
    const isCleared = Boolean(stat && stat.total > 0 && stat.done === stat.total);
    const isMissed = d <= todayDayIndex && strokes.length === 0;

    if (totalMins > maxDayMins) maxDayMins = totalMins;
    if (strokes.length > 0) activeDaysCount += 1;
    if (isCleared) clearedDaysCount += 1;

    days.push({
      dayIndex: d,
      strokes,
      totalMins,
      isMissed,
      isCleared,
    });
  }

  const endDateIso =
    workspace.exam_date && /^\d{4}-\d{2}-\d{2}$/.test(workspace.exam_date)
      ? workspace.exam_date
      : addDays(startIso, spanDays - 1);

  return {
    workspaceId: workspace.id,
    workspaceName: workspace.name,
    startDateIso: startIso,
    endDateIso,
    generatedDateIso: todayIso,
    days,
    totalTimedMins,
    totalTickedMins,
    totalStudyMins: totalTimedMins + totalTickedMins,
    activeDaysCount,
    clearedDaysCount,
    maxDayMins,
    topicsDone,
    topicsTotal,
  };
}

/**
 * Scales a single stroke's horizontal length proportionally within `trackWidthPx`.
 * Enforces a visible 4px minimum floor for any logged session >= 1m.
 */
export function computeStrokeWidthPx(
  mins: number,
  maxDayMins: number,
  trackWidthPx: number,
): number {
  if (mins <= 0 || maxDayMins <= 0 || trackWidthPx <= 0) return 0;
  const raw = (mins / maxDayMins) * trackWidthPx;
  return Math.max(4, Math.min(trackWidthPx, Math.round(raw)));
}

export function formatMinutesShort(mins: number): string {
  if (mins <= 0) return '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}
