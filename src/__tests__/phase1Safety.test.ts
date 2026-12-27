import { describe, expect, it } from 'vitest';
import {
  removePendingMilestoneBlocks,
  replacePendingMilestoneBlocks,
} from '../core/nursing/examSlicer';
import { getNursingSemesterSeed } from '../seeds/nursing/incBscNursingCurriculum';

describe('Phase 1 safety invariants (J1, I4, J10)', () => {
  it('J1: reading another semester seed is pure and returns non-empty courses', () => {
    const s1 = getNursingSemesterSeed(1);
    const s3 = getNursingSemesterSeed(3);
    expect(s1.semester).toBe(1);
    expect(s3.semester).toBe(3);
    expect(s1.courses.length).toBeGreaterThanOrEqual(4);
    expect(s3.courses.length).toBe(4);
  });

  it('I4: re-spreading a milestone replaces only its PENDING blocks and keeps DONE + other blocks', () => {
    const existing = [
      { id: 'ms_blk_test1_0_100', status: 'DONE' as const },
      { id: 'ms_blk_test1_1_100', status: 'PENDING' as const },
      { id: 'ms_blk_test2_0_100', status: 'PENDING' as const },
      { id: 'blk_custom_1', status: 'PENDING' as const },
    ];
    const fresh = [
      { id: 'ms_blk_test1_0_200', status: 'PENDING' as const },
      { id: 'ms_blk_test1_1_200', status: 'PENDING' as const },
    ];
    const res = replacePendingMilestoneBlocks(existing, 'test1', fresh);
    expect(res.removedIds).toEqual(['ms_blk_test1_1_100']);
    expect(res.blocks.map((b) => b.id)).toEqual([
      'ms_blk_test1_0_100',
      'ms_blk_test2_0_100',
      'blk_custom_1',
      'ms_blk_test1_0_200',
      'ms_blk_test1_1_200',
    ]);
  });

  it('J10: deleting a milestone removes its PENDING blocks while keeping DONE history', () => {
    const existing = [
      { id: 'ms_blk_test1_0_100', status: 'DONE' as const },
      { id: 'ms_blk_test1_1_100', status: 'PENDING' as const },
      { id: 'ms_blk_other_0_100', status: 'PENDING' as const },
    ];
    const res = removePendingMilestoneBlocks(existing, 'test1');
    expect(res.removedIds).toEqual(['ms_blk_test1_1_100']);
    expect(res.remaining.map((b) => b.id)).toEqual([
      'ms_blk_test1_0_100',
      'ms_blk_other_0_100',
    ]);
  });
});
