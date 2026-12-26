import { describe, expect, it } from 'vitest';
import { USER_PREF_KEYS } from '../core/backup/sqliteBackup';
import {
  computePendingRevisionIdsToDelete,
  parseTickSnapshots,
  popTickSnapshot,
  pushTickSnapshot,
  serializeTickSnapshots,
  TICK_UNDO_PREF_KEY,
  type TickSnapshot,
} from '../core/tickUndo';
import type { DbStudyBlockRow } from '../db/repository';

const mkRevBlock = (id: string, status: 'PENDING' | 'DONE'): DbStudyBlockRow => ({
  id,
  workspace_id: 'ws_1',
  day_index: 5,
  topic_id: 't1',
  title: `Review: ${id}`,
  subject: 'Maths',
  mins: 20,
  status,
  completed_at: status === 'DONE' ? 1000 : null,
  pushed_from_day: 2,
  block_kind: 'REVISION',
  revision_step: 1,
});

describe('P0 #3 — Lossless Untick Snapshots & Revision Cleanup (tickUndo.ts)', () => {
  it('stores and pops exact prior subtopics, mastery, and created revision IDs', () => {
    const snap: TickSnapshot = {
      key: 'blk_1',
      prevSubtopicsDone: ['A', 'B', 'C'],
      prevMasteryStatus: 'OKAY',
      createdRevisionIds: ['rev_1', 'rev_2'],
      createdAtMs: 1000,
    };

    const nextMap = pushTickSnapshot({}, snap, 20);
    const parsed = parseTickSnapshots(serializeTickSnapshots(nextMap));
    const popped = popTickSnapshot(parsed, 'blk_1');

    expect(popped.snapshot).toEqual(snap);
    expect(popped.nextMap.blk_1).toBeUndefined();
  });

  it('caps stored snapshots at 20 entries, evicting the oldest first', () => {
    let map: Record<string, TickSnapshot> = {};
    for (let i = 1; i <= 25; i++) {
      map = pushTickSnapshot(
        map,
        {
          key: `blk_${i}`,
          prevSubtopicsDone: [],
          prevMasteryStatus: 'TODO',
          createdRevisionIds: [],
          createdAtMs: i * 100,
        },
        20,
      );
    }
    expect(Object.keys(map).length).toBe(20);
    expect(map.blk_1).toBeUndefined();
    expect(map.blk_5).toBeUndefined();
    expect(map.blk_6).toBeDefined();
    expect(map.blk_25).toBeDefined();
  });

  it('deletes only PENDING revision blocks created by that tick and never touches pre-existing or DONE ones', () => {
    const snap: TickSnapshot = {
      key: 'blk_1',
      prevSubtopicsDone: ['A', 'B', 'C'],
      prevMasteryStatus: 'OKAY',
      createdRevisionIds: ['rev_new_pending', 'rev_new_done'],
      createdAtMs: 500,
    };
    const blocks = [
      mkRevBlock('rev_preexisting', 'PENDING'),
      mkRevBlock('rev_new_pending', 'PENDING'),
      mkRevBlock('rev_new_done', 'DONE'),
    ];
    expect(computePendingRevisionIdsToDelete(snap, blocks)).toEqual(['rev_new_pending']);
    expect(computePendingRevisionIdsToDelete(null, blocks)).toEqual([]);
  });

  it('keeps tick_undo_snapshots_json out of USER_PREF_KEYS so backup JSON format stays unchanged', () => {
    expect((USER_PREF_KEYS as readonly string[]).includes(TICK_UNDO_PREF_KEY)).toBe(false);
  });
});
