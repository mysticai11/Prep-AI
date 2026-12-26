import { describe, expect, it } from 'vitest';
import {
  buildExamSheetModel,
  computeStrokeWidthPx,
  type ExamSheetBlockInput,
  type ExamSheetTelemetryInput,
} from '../core/examSheet';

const BASE_WS = {
  id: 'jkssb',
  name: 'JKSSB Junior Assistant',
  start_date: '2026-12-25',
  exam_date: '2027-02-24',
};

describe('examSheet pure engine', () => {
  it('creates solid TIMED strokes from telemetry and outlined TICKED strokes for done blocks without telemetry', () => {
    const blocks: ExamSheetBlockInput[] = [
      { id: 'b1', workspace_id: 'jkssb', day_index: 1, title: 'Maths 01', subject: 'Maths', mins: 60, status: 'DONE' },
      { id: 'b2', workspace_id: 'jkssb', day_index: 1, title: 'English 01', subject: 'English', mins: 35, status: 'DONE' },
      { id: 'b3', workspace_id: 'jkssb', day_index: 2, title: 'Computers 01', subject: 'Computers', mins: 50, status: 'PENDING' },
    ];
    // 45 minutes actual timed session on b1
    const telemetry: ExamSheetTelemetryInput[] = [
      { id: 't1', block_id: 'b1', started_at: 1_000_000, ended_at: 1_000_000 + 45 * 60_000, completed: 1 },
    ];

    const model = buildExamSheetModel({
      workspace: BASE_WS,
      blocks,
      telemetrySessions: telemetry,
      topicsDone: 4,
      topicsTotal: 60,
      todayDayIndex: 2,
      todayIso: '2026-12-26',
    });

    const d1 = model.days[0];
    expect(d1.dayIndex).toBe(1);
    expect(d1.isCleared).toBe(true);
    expect(d1.isMissed).toBe(false);
    expect(d1.strokes).toHaveLength(2);
    expect(d1.strokes[0]).toEqual({ kind: 'TIMED', mins: 45, blockId: 'b1' });
    expect(d1.strokes[1]).toEqual({ kind: 'TICKED', mins: 35, blockId: 'b2' });
    expect(d1.totalMins).toBe(80);
    expect(model.totalTimedMins).toBe(45);
    expect(model.totalTickedMins).toBe(35);
    expect(model.totalStudyMins).toBe(80);
    expect(model.clearedDaysCount).toBe(1);
    expect(model.activeDaysCount).toBe(1);
  });

  it('never double-counts a DONE block that also has linked telemetry', () => {
    const blocks: ExamSheetBlockInput[] = [
      { id: 'b1', workspace_id: 'jkssb', day_index: 1, title: 'Maths 01', subject: 'Maths', mins: 60, status: 'DONE' },
    ];
    const telemetry: ExamSheetTelemetryInput[] = [
      { id: 't1', block_id: 'b1', started_at: 1_000_000, ended_at: 1_000_000 + 30 * 60_000, completed: 1 },
    ];

    const model = buildExamSheetModel({
      workspace: BASE_WS,
      blocks,
      telemetrySessions: telemetry,
      topicsDone: 1,
      topicsTotal: 10,
      todayDayIndex: 1,
      todayIso: '2026-12-25',
    });

    expect(model.days[0].strokes).toHaveLength(1);
    expect(model.days[0].strokes[0].kind).toBe('TIMED');
    expect(model.days[0].strokes[0].mins).toBe(30);
    expect(model.totalTickedMins).toBe(0);
    expect(model.totalTimedMins).toBe(30);
    expect(model.totalStudyMins).toBe(30);
  });

  it('leaves past/today days with zero activity strictly blank (isMissed: true)', () => {
    const blocks: ExamSheetBlockInput[] = [
      { id: 'b1', workspace_id: 'jkssb', day_index: 1, title: 'Maths 01', subject: 'Maths', mins: 60, status: 'PENDING' },
      { id: 'b2', workspace_id: 'jkssb', day_index: 2, title: 'GK 01', subject: 'GK', mins: 45, status: 'PENDING' },
    ];
    const model = buildExamSheetModel({
      workspace: BASE_WS,
      blocks,
      telemetrySessions: [],
      topicsDone: 0,
      topicsTotal: 60,
      todayDayIndex: 3,
      todayIso: '2026-12-27',
    });

    expect(model.days[0].isMissed).toBe(true);
    expect(model.days[0].strokes).toEqual([]);
    expect(model.days[0].totalMins).toBe(0);
    expect(model.days[2].isMissed).toBe(true);
    // Future day 4 should NOT be marked missed
    expect(model.days[3].isMissed).toBe(false);
  });

  it('returns strictly zero metrics for completely empty user history', () => {
    const model = buildExamSheetModel({
      workspace: BASE_WS,
      blocks: [],
      telemetrySessions: [],
      topicsDone: 0,
      topicsTotal: 0,
      todayDayIndex: 1,
      todayIso: '2026-12-25',
    });

    expect(model.totalTimedMins).toBe(0);
    expect(model.totalTickedMins).toBe(0);
    expect(model.totalStudyMins).toBe(0);
    expect(model.activeDaysCount).toBe(0);
    expect(model.clearedDaysCount).toBe(0);
    expect(model.maxDayMins).toBe(0);
    expect(model.days.length).toBeGreaterThanOrEqual(14);
  });

  it('scales stroke width proportionally, guards maxDayMins = 0, and keeps 1m strokes visible', () => {
    expect(computeStrokeWidthPx(30, 0, 200)).toBe(0);
    expect(computeStrokeWidthPx(0, 120, 200)).toBe(0);
    expect(computeStrokeWidthPx(1, 300, 200)).toBe(4);
    expect(computeStrokeWidthPx(60, 120, 200)).toBe(100);
    expect(computeStrokeWidthPx(120, 120, 200)).toBe(200);
  });
});
