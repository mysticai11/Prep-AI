import { describe, expect, it } from 'vitest';
import {
  addDays,
  enumerateDateRange,
  getDayOfWeek,
  getLogicalStudyDate,
} from '../core/time/studyDate';

describe('studyDate', () => {
  it('rolls over at local midnight 00:00 by default', () => {
    const beforeMidnight = new Date(2027, 0, 1, 23, 59, 59).getTime();
    const afterMidnight = new Date(2027, 0, 2, 0, 0, 1).getTime();
    expect(getLogicalStudyDate(beforeMidnight)).toBe('2027-01-01');
    expect(getLogicalStudyDate(afterMidnight)).toBe('2027-01-02');
  });

  it('still supports explicit custom rolloverHour when passed', () => {
    const dt = new Date(2026, 11, 26, 3, 59, 59).getTime();
    expect(getLogicalStudyDate(dt, 4)).toBe('2026-12-25');
  });

  it('rolls over cleanly at 04:00 AM local', () => {
    const dt = new Date(2026, 11, 26, 4, 0, 0).getTime();
    expect(getLogicalStudyDate(dt, 4)).toBe('2026-12-26');
  });

  it('enumerates exact 62 calendar days from 2026-12-25 through 2027-02-24 with 9 Sundays including baseline', () => {
    const range = enumerateDateRange('2026-12-25', '2027-02-24');
    expect(range.length).toBe(62);
    const sundays = range.filter((d) => getDayOfWeek(d) === 0);
    // Sun 27 Dec (Baseline) + 8 Weekly Sundays (3,10,17,24,31 Jan + 7,14,21 Feb)
    expect(sundays.length).toBe(9);
  });

  it('handles month and year rollover via addDays', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});
