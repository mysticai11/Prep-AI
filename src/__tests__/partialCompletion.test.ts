import { describe, expect, it } from 'vitest';
import {
  buildPartialBlockSplit,
  shiftPendingBlocksByDays,
  sortPendingDayBlocks,
} from '../core/partialCompletion';
import type { DbStudyBlockRow } from '../db/repository';

const baseBlock: DbStudyBlockRow = {
  id: 'blk_syllogism',
  workspace_id: 'tri_exam_hybrid',
  day_index: 3,
  topic_id: 't_reas_syllogism',
  title: 'Syllogism (Venn & Possibility)',
  subject: 'Reasoning',
  mins: 45,
  status: 'PENDING',
  completed_at: null,
  pushed_from_day: null,
  block_kind: 'STUDY',
  track_kind: 'PRIMARY',
  points_json: JSON.stringify(['All/Some basics', 'No/Some Not', 'Either-Or', 'Possibility cases']),
  target_subtopics_json: JSON.stringify(['All/Some basics', 'No/Some Not', 'Either-Or', 'Possibility cases']),
};

describe('partialCompletion.ts', () => {
  it('splits a 4-concept block 2/4 done with proportional minutes and continuation on tomorrow', () => {
    const res = buildPartialBlockSplit({
      block: baseBlock,
      blockPoints: ['All/Some basics', 'No/Some Not', 'Either-Or', 'Possibility cases'],
      finishedPoints: ['All/Some basics', 'No/Some Not'],
      targetDayIndex: 4,
      nowStamp: 1000,
    });

    expect(res.mode).toBe('SUBTOPICS');
    expect(res.doneBlock.status).toBe('DONE');
    expect(res.doneBlock.title).toContain('Part 1 · 2/4');
    expect(res.doneBlock.mins + (res.continuationBlock?.mins ?? 0)).toBe(45);
    expect(res.continuationBlock).not.toBeNull();
    expect(res.continuationBlock?.day_index).toBe(4);
    expect(res.continuationBlock?.pushed_from_day).toBe(3);
    expect(res.continuationBlock?.title).toBe('Continue: Syllogism (Venn & Possibility) (2 left)');
    expect(res.remainingPoints).toEqual(['Either-Or', 'Possibility cases']);
  });

  it('handles 1-of-3 odd-minute rounding without dropping or inventing minutes', () => {
    const block: DbStudyBlockRow = { ...baseBlock, mins: 31 };
    const res = buildPartialBlockSplit({
      block,
      blockPoints: ['A', 'B', 'C'],
      finishedPoints: ['A'],
      nowStamp: 2000,
    });
    expect(res.doneBlock.mins).toBeGreaterThanOrEqual(5);
    expect(res.continuationBlock?.mins).toBeGreaterThanOrEqual(5);
    expect(res.doneBlock.mins + (res.continuationBlock?.mins ?? 0)).toBe(31);
  });

  it('creates no continuation block if user ticks all remaining concepts', () => {
    const res = buildPartialBlockSplit({
      block: baseBlock,
      blockPoints: ['A', 'B'],
      finishedPoints: ['A', 'B'],
      nowStamp: 3000,
    });
    expect(res.doneBlock.status).toBe('DONE');
    expect(res.continuationBlock).toBeNull();
    expect(res.remainingPoints).toEqual([]);
  });

  it('splits a no-subtopic custom task using optional stopped-at note and custom minutes', () => {
    const custom: DbStudyBlockRow = {
      ...baseBlock,
      id: 'blk_custom',
      topic_id: null,
      title: 'Read Economy Chapter 4',
      mins: 60,
      points_json: null,
      target_subtopics_json: null,
    };
    const res = buildPartialBlockSplit({
      block: custom,
      blockPoints: [],
      finishedPoints: [],
      stoppedAtNote: 'page 22',
      doneMinsOverride: 25,
      targetDayIndex: 5,
      nowStamp: 4000,
    });

    expect(res.mode).toBe('TIME_NOTE');
    expect(res.doneBlock.title).toBe('Read Economy Chapter 4 (Part 1 · page 22)');
    expect(res.doneBlock.mins).toBe(25);
    expect(res.continuationBlock?.mins).toBe(35);
    expect(res.continuationBlock?.day_index).toBe(5);
    expect(res.continuationBlock?.title).toBe('Continue: Read Economy Chapter 4 (from page 22)');
  });

  it('takeRestDay shifts ONLY PENDING blocks >= fromDayIndex and leaves DONE/earlier untouched', () => {
    const blocks: DbStudyBlockRow[] = [
      { ...baseBlock, id: 'done_today', day_index: 3, status: 'DONE' },
      { ...baseBlock, id: 'pend_prev', day_index: 2, status: 'PENDING' },
      { ...baseBlock, id: 'pend_today', day_index: 3, status: 'PENDING' },
      { ...baseBlock, id: 'pend_next', day_index: 4, status: 'PENDING' },
      { ...baseBlock, id: 'other_ws', workspace_id: 'other', day_index: 3, status: 'PENDING' },
    ];
    const shifted = shiftPendingBlocksByDays(blocks, 'tri_exam_hybrid', 3, 1);
    const byId = new Map(shifted.map((b) => [b.id, b]));
    expect(byId.get('done_today')?.day_index).toBe(3);
    expect(byId.get('pend_prev')?.day_index).toBe(2);
    expect(byId.get('pend_today')?.day_index).toBe(4);
    expect(byId.get('pend_next')?.day_index).toBe(5);
    expect(byId.get('other_ws')?.day_index).toBe(3);
  });

  it('sortPendingDayBlocks places Make-Next negative sort_order first cleanly', () => {
    const ordered = sortPendingDayBlocks([
      { ...baseBlock, id: 'a', sort_order: 2 },
      { ...baseBlock, id: 'b', sort_order: -5 },
      { ...baseBlock, id: 'c', sort_order: 0 },
    ]);
    expect(ordered.map((b) => b.id)).toEqual(['b', 'c', 'a']);
  });
});
