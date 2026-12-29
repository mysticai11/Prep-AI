import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { getCurrentCalendarDate } from '../time/studyDate';

/**
 * Real local calendar date (00:00 rollover) + current hour that refreshes:
 * 1. whenever the app returns to foreground ('active'), and
 * 2. automatically via a self-rescheduling timeout at the next local 00:00:01.
 */
export function useLiveCalendarDate(): { todayIso: string; hour: number } {
  const [snap, setSnap] = useState(() => {
    const now = new Date();
    return { todayIso: getCurrentCalendarDate(now.getTime()), hour: now.getHours() };
  });

  useEffect(() => {
    const syncNow = () => {
      const now = new Date();
      const nextIso = getCurrentCalendarDate(now.getTime());
      const nextHour = now.getHours();
      setSnap((prev) =>
        prev.todayIso === nextIso && prev.hour === nextHour
          ? prev
          : { todayIso: nextIso, hour: nextHour },
      );
    };

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncNow();
    });

    let timerId: ReturnType<typeof setTimeout> | null = null;
    const scheduleNextMidnight = () => {
      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        1,
      ).getTime();
      const delayMs = Math.max(1_000, nextMidnight - now.getTime());
      timerId = setTimeout(() => {
        syncNow();
        scheduleNextMidnight();
      }, delayMs);
    };
    const intervalId = setInterval(syncNow, 60_000);
    scheduleNextMidnight();

    return () => {
      sub.remove();
      clearInterval(intervalId);
      if (timerId !== null) clearTimeout(timerId);
    };
  }, []);

  return snap;
}

export function getGreetingForHour(hour: number, name?: string): string {
  const base =
    hour >= 5 && hour < 12
      ? 'Good morning'
      : hour >= 12 && hour < 17
        ? 'Good afternoon'
        : hour >= 17 && hour < 22
          ? 'Good evening'
          : 'Late night study';
  const clean = name?.trim();
  return clean ? `${base}, ${clean}` : base;
}
