import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { getCurrentCalendarDate } from '../time/studyDate';

/**
 * Real local calendar date (00:00 rollover) + current hour that refreshes
 * whenever the app returns to foreground ('active').
 */
export function useLiveCalendarDate(): { todayIso: string; hour: number } {
  const [snap, setSnap] = useState(() => {
    const now = new Date();
    return { todayIso: getCurrentCalendarDate(now.getTime()), hour: now.getHours() };
  });

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        const now = new Date();
        const nextIso = getCurrentCalendarDate(now.getTime());
        const nextHour = now.getHours();
        setSnap((prev) =>
          prev.todayIso === nextIso && prev.hour === nextHour
            ? prev
            : { todayIso: nextIso, hour: nextHour },
        );
      }
    });
    return () => sub.remove();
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
