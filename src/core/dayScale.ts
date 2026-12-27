// Pure TypeScript math for Day Drawn to Scale & The Draining Clock (zero RN / Expo imports).
import { computeDisplaySec, computeElapsedSec, type ActiveTimerSnapshot } from './timerEngine';

export const MIN_BLOCK_HEIGHT_DP = 72;
export const MAX_BLOCK_HEIGHT_DP = 220;

/**
 * Proportional row height: max(72, minutes * 2) dp, capped at 220dp so a
 * long mock exam never swallows the entire viewport.
 */
export function computeProportionalBlockHeight(mins: number): number {
  const safe = Number.isFinite(mins) ? Math.max(0, mins) : 0;
  return Math.max(MIN_BLOCK_HEIGHT_DP, Math.min(MAX_BLOCK_HEIGHT_DP, Math.round(safe * 2)));
}

/**
 * Returns 0..1 elapsed progress for the row matching the active timer session.
 */
export function computeBlockLiveProgress(
  activeTimer: ActiveTimerSnapshot | null,
  blockId: string,
  nowMs: number = Date.now(),
): number {
  if (!activeTimer || activeTimer.blockId !== blockId) return 0;
  if (activeTimer.targetSec <= 0) return 0;
  const elapsed = computeElapsedSec(activeTimer, nowMs);
  return Math.max(0, Math.min(1, elapsed / activeTimer.targetSec));
}

/**
 * Computes the remaining ink fill ratio (1.0 -> 0.0) for the Draining Clock vessel.
 * Quantizes to whole minutes under Reduced Motion so it updates calmly without motion churn.
 * Flags `isOvertime` when the target was extended beyond the initial planned duration (+5M).
 */
export function computeDrainingInkRatio(
  snap: ActiveTimerSnapshot,
  nowMs: number,
  initialPlannedSec: number,
  reducedMotion: boolean,
): { ratio: number; isOvertime: boolean } {
  const isOvertime = snap.targetSec > Math.max(60, initialPlannedSec);
  if (snap.mode === 'STOPWATCH') {
    const cycleSec = Math.max(60, snap.targetSec || 25 * 60);
    const elapsed = computeElapsedSec(snap, nowMs);
    const stepped = reducedMotion ? Math.floor(elapsed / 60) * 60 : elapsed;
    const raw = (stepped % cycleSec) / cycleSec;
    return { ratio: Math.max(0, Math.min(1, raw)), isOvertime };
  }

  const target = Math.max(1, snap.targetSec);
  const remaining = computeDisplaySec(snap, nowMs);
  const effectiveRemaining = reducedMotion
    ? Math.min(target, Math.ceil(remaining / 60) * 60)
    : remaining;
  return {
    ratio: Math.max(0, Math.min(1, effectiveRemaining / target)),
    isOvertime,
  };
}

/**
 * Pure width-fitting math for condensed clock numerals (MM:SS, HH:MM:SS, 100:00:00).
 * Ensures the rendered digit row total width never exceeds `maxWidth`.
 */
export function computeFittedClockMetrics(
  value: string,
  maxFontSize: number,
  maxWidth?: number,
): { fontSize: number; digitWidth: number; colonWidth: number; totalWidth: number } {
  const relUnits = value.split('').reduce((sum, ch) => {
    if (ch === ':') return sum + 0.25;
    if (ch === ' ') return sum + 0.17;
    return sum + 0.52;
  }, 0);
  const safeMax = Math.max(24, Math.floor(maxFontSize));
  const fontSize =
    maxWidth && maxWidth > 0 && relUnits > 0
      ? Math.max(24, Math.min(safeMax, Math.floor(maxWidth / relUnits)))
      : safeMax;
  const digitWidth = Math.round(fontSize * 0.50);
  const colonWidth = Math.round(fontSize * 0.24);
  const spaceWidth = Math.round(colonWidth * 0.7);
  const totalWidth = value.split('').reduce((sum, ch) => {
    if (ch === ':') return sum + colonWidth;
    if (ch === ' ') return sum + spaceWidth;
    return sum + digitWidth;
  }, 0);
  return { fontSize, digitWidth, colonWidth, totalWidth };
}
