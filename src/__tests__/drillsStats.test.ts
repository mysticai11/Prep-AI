import { describe, expect, it } from 'vitest';
import { computeDrillSummary, shouldPersistDrillRun } from '../core/drills';
import type { DbDrillSessionRow } from '../db/repository';

const mkRun = (id: string, dateIso: string, takenAt: number, avgSec: number, correct = 8, total = 10): DbDrillSessionRow => ({
  id,
  date_iso: dateIso,
  deck_id: 'MENTAL_MATHS',
  taken_at: takenAt,
  correct_count: correct,
  total_count: total,
  elapsed_sec: Math.round(avgSec * total),
  avg_sec: avgSec,
  input_mode: 'MCQ',
});

describe('Stage 2 — Honest Drills Summary & Morning Persistence', () => {
  it('returns hasAnyHistory=false only when there are zero logged sprints', () => {
    const res = computeDrillSummary([], '2026-12-26');
    expect(res.hasAnyHistory).toBe(false);
    expect(res.totalRuns).toBe(0);
    expect(res.todayCount).toBe(0);
    expect(res.allTimeBestSec).toBeNull();
    expect(res.todayAccPct).toBeNull();
    expect(res.trendLabel).toBe('NO DATA');
  });

  it('preserves all-time history and reports FASTER trend when today has zero runs yet', () => {
    const sessions = [
      mkRun('r1', '2026-12-20', 100, 9.0, 7, 10),
      mkRun('r2', '2026-12-21', 200, 8.8, 7, 10),
      mkRun('r3', '2026-12-22', 300, 8.5, 8, 10),
      mkRun('r4', '2026-12-23', 400, 6.2, 9, 10),
      mkRun('r5', '2026-12-24', 500, 5.8, 9, 10),
      mkRun('r6', '2026-12-25', 600, 5.4, 9, 10),
    ];
    const res = computeDrillSummary(sessions, '2026-12-26');
    expect(res.hasAnyHistory).toBe(true);
    expect(res.totalRuns).toBe(6);
    expect(res.todayCount).toBe(0);
    expect(res.allTimeBestSec).toBe(5.4);
    expect(res.trendLabel).toBe('FASTER');
  });

  it('never persists a 0-attempt timeout drill run', () => {
    expect(shouldPersistDrillRun(0)).toBe(false);
    expect(shouldPersistDrillRun(-1)).toBe(false);
    expect(shouldPersistDrillRun(1)).toBe(true);
    expect(shouldPersistDrillRun(12)).toBe(true);
  });
});
