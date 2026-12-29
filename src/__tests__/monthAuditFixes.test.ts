import { describe, expect, it } from 'vitest';
import { USER_PREF_KEYS } from '../core/backup/sqliteBackup';
import { buildSpreadDays } from '../core/weekly/syllabusSpreader';
import { mergeImportedDayCards, JAN_2027_WEEK_PRESETS } from '../core/weekly/weeklyImport';
import type { WeeklyCard } from '../core/weekly/types';
import {
  expandCleanOrAtomicIdsToAtomic,
  findCleanChapterForAtomicId,
  findIncAtomicSeedById,
  getNursingSubjectTags,
  isCleanOrAtomicTopicDone,
  resolveMilestoneProgress,
} from '../seeds/nursing/nursingIdBridge';
import { SEM3_CLEAN_CHAPTERS } from '../seeds/nursing/sem3CleanChapters';

describe('30-day audit regression fixes', () => {
  it('bridges s3c_* clean chapters to official 1-based inc_s3_* atomic IDs for SPREAD TEST & Class Tests', () => {
    const sample = SEM3_CLEAN_CHAPTERS[0]; // AHN-I Unit 1
    const expanded = expandCleanOrAtomicIdsToAtomic([sample.id]);
    expect(expanded.length).toBeGreaterThan(0);
    expect(expanded.every((id) => id.startsWith('inc_s3_'))).toBe(true);

    // Reverse lookup resolves unitLabel context in CardActionSheet
    const reverse = findCleanChapterForAtomicId(expanded[0]);
    expect(reverse?.courseCode).toBe(sample.courseCode);
    expect(reverse?.incUnitNumber).toBe(sample.incUnitNumber);

    // Completing all official atomic points completes the s3c_* chapter & milestone progress
    const doneSet = new Set(expanded);
    expect(isCleanOrAtomicTopicDone(sample.id, doneSet)).toBe(true);
    const prog = resolveMilestoneProgress([sample.id, SEM3_CLEAN_CHAPTERS[1].id], doneSet);
    expect(prog.done).toBe(1);
    expect(prog.total).toBe(2);
    expect(prog.leftIds).toEqual([SEM3_CLEAN_CHAPTERS[1].id]);
  });

  it('resolves any INC atomic topic seed for defensive toggleTopicLearned upsert', () => {
    const expanded = expandCleanOrAtomicIdsToAtomic([SEM3_CLEAN_CHAPTERS[0].id]);
    const info = findIncAtomicSeedById(expanded[0]);
    expect(info).not.toBeNull();
    expect(info?.semester).toBe(3);
    expect(getNursingSubjectTags(3).length).toBeGreaterThanOrEqual(4);
    expect(getNursingSubjectTags(3)).toContain('General');
    expect(getNursingSubjectTags(1)).toContain('General');
  });

  it('preserves pinned PENDING cards, flags overflow, and skips Sunday recap on tiny spreads', () => {
    const pinned: WeeklyCard = {
      id: 'wk_pin_1',
      workspaceId: 'ws_his',
      dateIso: '2026-12-29',
      position: 0,
      subject: 'English',
      title: 'Pinned Essay',
      mins: 45,
      state: 'PENDING',
      pinned: true,
      logBlockId: null,
      createdAt: 1,
      updatedAt: 1,
    };
    const tiny = buildSpreadDays({
      workspaceId: 'ws_his',
      startDateIso: '2026-12-29',
      totalDays: 7,
      dailyTasks: 2,
      items: [{ id: 't1', subject: 'English', title: 'Tenses', mins: 45 }],
      includeSundayRevision: true,
      existingCardsByDate: { '2026-12-29': [pinned] },
      nowMs: 1000,
    });
    expect(tiny.days['2026-12-29'].some((c) => c.id === 'wk_pin_1')).toBe(true);
    expect(tiny.preservedPinnedCount).toBe(1);
    expect(Object.values(tiny.days).flat().some((c) => c.title === 'Weekly Revision & Recap')).toBe(false);

    const overflow = buildSpreadDays({
      workspaceId: 'ws_her',
      startDateIso: '2026-12-29',
      totalDays: 5,
      dailyTasks: 2,
      items: Array.from({ length: 16 }, (_, i) => ({
        id: `inc_${i}`,
        subject: 'AHN-I',
        title: `Topic ${i}`,
        mins: 30,
      })),
      includeSundayRevision: false,
      nowMs: 2000,
    });
    expect(overflow.capacity).toBe(10);
    expect(overflow.overflowCount).toBe(6);
    expect(overflow.requiredDaily).toBe(4);
  });

  it('deduplicates keepDone imports by topicId even when a DONE card was renamed', () => {
    const doneRenamed: WeeklyCard = {
      id: 'wk_d1',
      workspaceId: 'ws_his',
      dateIso: '2027-01-01',
      position: 0,
      subject: 'Computers',
      title: 'CPU Pipelining (renamed)',
      mins: 45,
      topicId: 'tri_c_cpu_pipe',
      state: 'DONE',
      pinned: false,
      logBlockId: 'snap_1',
      createdAt: 1,
      updatedAt: 1,
    };
    const merged = mergeImportedDayCards(
      [doneRenamed],
      JAN_2027_WEEK_PRESETS[0].payload.days['2027-01-01'],
      { workspaceId: 'ws_his', dateIso: '2027-01-01', keepDone: true, now: 99 },
    );
    expect(merged.filter((c) => c.topicId === 'tri_c_cpu_pipe')).toHaveLength(1);
  });

  it('includes her_favorite_note_indices in USER_PREF_KEYS for backup round-trip', () => {
    expect(USER_PREF_KEYS).toContain('her_favorite_note_indices');
  });
});
