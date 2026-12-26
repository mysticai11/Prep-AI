export type TimerMode = 'COUNTDOWN' | 'STOPWATCH';

export interface ActiveTimerSnapshot {
  running: boolean;
  mode: TimerMode;
  targetSec: number;
  accumulatedSec: number;
  startedAtMs: number | null;
  blockId: string | null;
  title: string;
}

/**
 * Pure wall-clock elapsed calculation resilient to Android screen-lock and backgrounding.
 */
export function computeElapsedSec(snap: ActiveTimerSnapshot, nowMs: number = Date.now()): number {
  const base = Math.max(0, snap.accumulatedSec);
  if (!snap.running || snap.startedAtMs === null) return Math.floor(base);
  const delta = Math.max(0, (nowMs - snap.startedAtMs) / 1000);
  return Math.floor(base + delta);
}

export function computeDisplaySec(snap: ActiveTimerSnapshot, nowMs: number = Date.now()): number {
  const elapsed = computeElapsedSec(snap, nowMs);
  if (snap.mode === 'STOPWATCH') return elapsed;
  return Math.max(0, snap.targetSec - elapsed);
}

export function pauseTimerSnapshot(
  snap: ActiveTimerSnapshot,
  nowMs: number = Date.now(),
): ActiveTimerSnapshot {
  if (!snap.running) return snap;
  return {
    ...snap,
    running: false,
    accumulatedSec: computeElapsedSec(snap, nowMs),
    startedAtMs: null,
  };
}

export function startTimerSnapshot(
  snap: ActiveTimerSnapshot,
  nowMs: number = Date.now(),
): ActiveTimerSnapshot {
  if (snap.running) return snap;
  return {
    ...snap,
    running: true,
    startedAtMs: nowMs,
  };
}

export function extendTimerSnapshot(
  snap: ActiveTimerSnapshot,
  extraSec: number,
): ActiveTimerSnapshot {
  return {
    ...snap,
    targetSec: Math.max(60, snap.targetSec + extraSec),
  };
}

/**
 * Duration presets may only change before any time has elapsed so a tap near PAUSE
 * can never silently wipe an active or paused session.
 */
export function canChangePreset(
  snap: ActiveTimerSnapshot,
  nowMs: number = Date.now(),
): boolean {
  return computeElapsedSec(snap, nowMs) === 0;
}

/**
 * Guards against silently overwriting an active/elapsed timer for a different task.
 */
export function canReplaceActiveTimer(
  active: ActiveTimerSnapshot | null,
  incomingBlockId: string | null,
  nowMs: number = Date.now(),
): boolean {
  if (!active) return true;
  if (active.blockId === incomingBlockId) return true;
  return !active.running && computeElapsedSec(active, nowMs) === 0;
}

export function formatTimerMmSs(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
