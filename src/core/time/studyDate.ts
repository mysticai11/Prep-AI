import type { StudyDate } from '../../types/schema';

export function formatLocalStudyDate(date: Date): StudyDate {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}` as StudyDate;
}

export function getCurrentCalendarDate(epochMs: number = Date.now()): StudyDate {
  return formatLocalStudyDate(new Date(epochMs));
}

/**
 * Computes the logical study date using a local rollover hour (default 04:00 AM).
 * Prevents UTC midnight shift bugs from ISO string slicing and keeps late-night
 * sessions (e.g., 00:30 AM) attached to the same study day.
 */
export function getLogicalStudyDate(epochMs: number = Date.now(), rolloverHour = 4): StudyDate {
  const shifted = new Date(epochMs - rolloverHour * 3_600_000);
  return formatLocalStudyDate(shifted);
}

export function parseStudyDateNoon(dateStr: StudyDate): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDays(dateStr: StudyDate, deltaDays: number): StudyDate {
  const dt = parseStudyDateNoon(dateStr);
  dt.setDate(dt.getDate() + deltaDays);
  return formatLocalStudyDate(dt);
}

export function diffDays(a: StudyDate, b: StudyDate): number {
  const da = parseStudyDateNoon(a).getTime();
  const db = parseStudyDateNoon(b).getTime();
  return Math.round((db - da) / 86_400_000);
}

export function getDayOfWeek(dateStr: StudyDate): number {
  return parseStudyDateNoon(dateStr).getDay(); // 0 = Sun, 6 = Sat
}

export function enumerateDateRange(start: StudyDate, end: StudyDate): StudyDate[] {
  if (end < start) return [];
  const total = diffDays(start, end);
  const out: StudyDate[] = [];
  for (let i = 0; i <= total; i++) {
    out.push(addDays(start, i));
  }
  return out;
}

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

export function formatFriendlyDate(dateStr: StudyDate): string {
  const dt = parseStudyDateNoon(dateStr);
  return `${SHORT_DAYS[dt.getDay()]}, ${dt.getDate()} ${SHORT_MONTHS[dt.getMonth()]}`;
}

export function getShortWeekday(dateStr: StudyDate): string {
  return SHORT_DAYS[getDayOfWeek(dateStr)];
}

export function getDayOfMonth(dateStr: StudyDate): string {
  return String(parseStudyDateNoon(dateStr).getDate());
}

export function formatDurationCompact(totalMinutes: number): string {
  const rounded = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatClockHms(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
