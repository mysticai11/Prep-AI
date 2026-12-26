import { describe, expect, it } from 'vitest';
import {
  canChangePreset,
  canReplaceActiveTimer,
  computeDisplaySec,
  computeElapsedSec,
  extendTimerSnapshot,
  formatTimerMmSs,
  pauseTimerSnapshot,
  startTimerSnapshot,
  type ActiveTimerSnapshot,
} from '../core/timerEngine';

describe('Phase C — Wall-Clock Study Timer Engine', () => {
  it('computes accurate elapsed and countdown across simulated screen-lock/background sleep', () => {
    const t0 = 1_798_000_000_000;
    const base: ActiveTimerSnapshot = {
      running: true,
      mode: 'COUNTDOWN',
      targetSec: 25 * 60,
      accumulatedSec: 0,
      startedAtMs: t0,
      blockId: 'blk_1',
      title: 'Test Block',
    };
    // Simulate 12 minutes of phone locked
    const t1 = t0 + 12 * 60 * 1000;
    expect(computeElapsedSec(base, t1)).toBe(12 * 60);
    expect(computeDisplaySec(base, t1)).toBe(13 * 60);
    expect(formatTimerMmSs(computeDisplaySec(base, t1))).toBe('13:00');

    // Pause, wait 5 minutes while paused (must NOT count), then resume for 3 minutes
    const paused = pauseTimerSnapshot(base, t1);
    const t2 = t1 + 5 * 60 * 1000;
    expect(computeElapsedSec(paused, t2)).toBe(12 * 60);

    const resumed = startTimerSnapshot(paused, t2);
    const t3 = t2 + 3 * 60 * 1000;
    expect(computeElapsedSec(resumed, t3)).toBe(15 * 60);
    expect(computeDisplaySec(resumed, t3)).toBe(10 * 60);

    // +5m extension
    const extended = extendTimerSnapshot(resumed, 5 * 60);
    expect(computeDisplaySec(extended, t3)).toBe(15 * 60);
  });

  it('formats stopwatch hours cleanly when over 60 minutes', () => {
    expect(formatTimerMmSs(3661)).toBe('01:01:01');
    expect(formatTimerMmSs(0)).toBe('00:00');
  });

  it('locks duration presets once elapsed time is greater than zero', () => {
    const t0 = 1_798_000_000_000;
    const fresh: ActiveTimerSnapshot = {
      running: true,
      mode: 'COUNTDOWN',
      targetSec: 25 * 60,
      accumulatedSec: 0,
      startedAtMs: t0,
      blockId: 'blk_1',
      title: 'Maths',
    };
    expect(canChangePreset(fresh, t0)).toBe(true);
    expect(canChangePreset(fresh, t0 + 1500)).toBe(false);
    const pausedAfter = pauseTimerSnapshot(fresh, t0 + 5000);
    expect(canChangePreset(pausedAfter, t0 + 6000)).toBe(false);
  });

  it('blocks silently replacing an active or elapsed session for a different task', () => {
    const t0 = 1_798_000_000_000;
    const active: ActiveTimerSnapshot = {
      running: true,
      mode: 'COUNTDOWN',
      targetSec: 25 * 60,
      accumulatedSec: 120,
      startedAtMs: t0,
      blockId: 'blk_A',
      title: 'Block A',
    };
    expect(canReplaceActiveTimer(null, 'blk_B', t0)).toBe(true);
    expect(canReplaceActiveTimer(active, 'blk_A', t0)).toBe(true);
    expect(canReplaceActiveTimer(active, 'blk_B', t0)).toBe(false);
    expect(canReplaceActiveTimer(active, null, t0)).toBe(false);

    const idleFresh: ActiveTimerSnapshot = {
      running: false,
      mode: 'COUNTDOWN',
      targetSec: 25 * 60,
      accumulatedSec: 0,
      startedAtMs: null,
      blockId: 'blk_A',
      title: 'Block A',
    };
    expect(canReplaceActiveTimer(idleFresh, 'blk_B', t0)).toBe(true);
  });
});
