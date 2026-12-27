import { describe, expect, it } from 'vitest';
import {
  computeBlockLiveProgress,
  computeDrainingInkRatio,
  computeFittedClockMetrics,
  computeProportionalBlockHeight,
} from '../core/dayScale';
import type { ActiveTimerSnapshot } from '../core/timerEngine';

describe('Stage 3 — Day Drawn to Scale & Draining Clock Math (dayScale.ts)', () => {
  it('scales block heights proportionally from a 72dp floor up to a 220dp cap', () => {
    expect(computeProportionalBlockHeight(15)).toBe(72);
    expect(computeProportionalBlockHeight(30)).toBe(72);
    expect(computeProportionalBlockHeight(35)).toBe(72);
    expect(computeProportionalBlockHeight(45)).toBe(90);
    expect(computeProportionalBlockHeight(60)).toBe(120);
    expect(computeProportionalBlockHeight(90)).toBe(180);
    expect(computeProportionalBlockHeight(180)).toBe(220);
    expect(computeProportionalBlockHeight(60)).toBeGreaterThan(
      computeProportionalBlockHeight(35),
    );
  });

  it('computes live fill progress only for the matching active block', () => {
    const t0 = 1_798_000_000_000;
    const snap: ActiveTimerSnapshot = {
      running: true,
      mode: 'COUNTDOWN',
      targetSec: 30 * 60,
      accumulatedSec: 0,
      startedAtMs: t0,
      blockId: 'blk_target',
      title: 'Maths',
    };

    expect(computeBlockLiveProgress(null, 'blk_target', t0 + 60_000)).toBe(0);
    expect(computeBlockLiveProgress(snap, 'blk_other', t0 + 900_000)).toBe(0);
    expect(computeBlockLiveProgress(snap, 'blk_target', t0 + 900_000)).toBeCloseTo(0.5, 4);
    expect(computeBlockLiveProgress(snap, 'blk_target', t0 + 2_400_000)).toBe(1);
  });

  it('computes draining ink ratio and quantizes to whole minutes under Reduced Motion', () => {
    const t0 = 1_798_000_000_000;
    const snap: ActiveTimerSnapshot = {
      running: true,
      mode: 'COUNTDOWN',
      targetSec: 10 * 60,
      accumulatedSec: 0,
      startedAtMs: t0,
      blockId: 'blk_1',
      title: 'Revision',
    };

    // Start = 1.0, halfway (5m elapsed) = 0.5, end = 0.0
    expect(computeDrainingInkRatio(snap, t0, 10 * 60, false).ratio).toBe(1);
    expect(computeDrainingInkRatio(snap, t0 + 5 * 60 * 1000, 10 * 60, false).ratio).toBeCloseTo(0.5, 4);
    expect(computeDrainingInkRatio(snap, t0 + 10 * 60 * 1000, 10 * 60, false).ratio).toBe(0);

    // Reduced Motion: 4m 30s elapsed -> 5m 30s left -> ceil to 6m / 10m = 0.6
    expect(computeDrainingInkRatio(snap, t0 + 270 * 1000, 10 * 60, true).ratio).toBeCloseTo(0.6, 4);

    // Overtime after +5m extension
    const extended: ActiveTimerSnapshot = { ...snap, targetSec: 15 * 60 };
    expect(computeDrainingInkRatio(extended, t0, 10 * 60, false).isOvertime).toBe(true);
    expect(computeDrainingInkRatio(snap, t0, 10 * 60, false).isOvertime).toBe(false);
  });

  it('fits MM:SS at full hero size and shrinks HH:MM:SS cleanly inside narrow screens', () => {
    for (const width of [276, 320, 360, 412]) {
      const hhmmss = computeFittedClockMetrics('01:04:57', 112, width);
      expect(hhmmss.totalWidth).toBeLessThanOrEqual(width);
      expect(hhmmss.fontSize).toBeGreaterThanOrEqual(24);
      expect(hhmmss.fontSize).toBeLessThanOrEqual(112);

      if (width <= 360) {
        expect(hhmmss.fontSize).toBeLessThan(112);
      }

      const mmss = computeFittedClockMetrics('25:00', 112, width);
      expect(mmss.totalWidth).toBeLessThanOrEqual(width);
      expect(mmss.fontSize).toBeGreaterThanOrEqual(hhmmss.fontSize);
    }
  });
});
