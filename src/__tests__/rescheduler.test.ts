import { describe, expect, it } from 'vitest';
import {
  absorbMissedTasks,
  applyShortDayThrottle,
  detectMissedTasks,
  rippleMissedTasks,
} from '../core/engine/rescheduler';
import { JKSSB_PROFILE, buildJkssbFullSchedule } from '../seeds/jkssbMaster62Day';

describe('rescheduler', () => {
  it('flags debt over 195m as unsafe for single Absorb pass', () => {
    const { tasks } = buildJkssbFullSchedule();
    const report = detectMissedTasks(tasks, {}, '2026-12-30');
    expect(report.totalRemainingMinutes).toBeGreaterThan(195);
    expect(report.canSafelyAbsorb).toBe(false);
  });

  it('preserves exact minute total on odd-remainder Absorb split within cap', () => {
    const { daySlots, tasks } = buildJkssbFullSchedule();
    const singleDayTask = {
      id: 'odd_1',
      profileId: JKSSB_PROFILE.id,
      scheduledDate: '2026-12-28' as const,
      topicIds: [],
      kind: 'STUDY_TOPIC' as const,
      title: 'Odd minute block',
      plannedMinutes: 61,
      loggedMinutes: 0,
      status: 'PENDING' as const,
      isAnchored: false,
      isCatchUp: false,
    };
    const slotMap = Object.fromEntries(daySlots.map((s) => [s.date, s]));
    const res = absorbMissedTasks({
      allTasks: [singleDayTask],
      daySlots: slotMap,
      bindingsByTopicId: {},
      profile: JKSSB_PROFILE,
      today: '2026-12-29',
      batchId: 'b1',
    });
    const added = res.updatedTasks
      .filter((t) => t.isCatchUp)
      .reduce((s, t) => s + t.plannedMinutes, 0);
    expect(added + res.overflowMinutes).toBe(61);
  });

  it('keeps Sunday Full Mocks strictly anchored during Ripple', () => {
    const { daySlots, tasks } = buildJkssbFullSchedule();
    const sundayBefore = tasks.find((t) => t.scheduledDate === '2027-01-03' && t.kind === 'FULL_MOCK');
    const res = rippleMissedTasks({ allTasks: tasks, daySlots, today: '2026-12-30' });
    const sundayAfter = res.updatedTasks.find((t) => t.id === sundayBefore?.id);
    expect(sundayAfter?.scheduledDate).toBe('2027-01-03');
  });

  it('defers excess tasks to tomorrow on Short Day (2h)', () => {
    const { tasks } = buildJkssbFullSchedule();
    const res = applyShortDayThrottle({ allTasks: tasks, today: '2026-12-28', targetMinutes: 120 });
    expect(res.deferredCount).toBeGreaterThan(0);
  });
});
