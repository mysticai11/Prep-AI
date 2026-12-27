import { describe, expect, it } from 'vitest';
import {
  computeTickSessionSync,
  computeUntickSessionSync,
  findOverstatedUnits,
  inferLegacyBlockPoints,
  reconcilePendingSessionsOnManualPointTick,
} from '../core/pointSync';

const TEN_POINTS = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10'];

describe('P0 pointSync — exact session <-> syllabus progress', () => {
  it('ticks 1 point of a 10-point unit and records 1 of 10 (OKAY, not SOLID)', () => {
    const res = computeTickSessionSync({
      allPoints: TEN_POINTS,
      prevDonePoints: [],
      sessionPoints: ['P1'],
    });
    expect(res.addedPoints).toEqual(['P1']);
    expect(res.nextDonePoints).toEqual(['P1']);
    expect(res.nextDonePoints.length).toBe(1);
    expect(res.nextMastery).toBe('OKAY');
    expect(res.isNowFullyDone).toBe(false);
  });

  it('completes all parts sequentially and marks SOLID only on the last point', () => {
    let done: string[] = [];
    for (let i = 0; i < 9; i++) {
      const r = computeTickSessionSync({
        allPoints: TEN_POINTS,
        prevDonePoints: done,
        sessionPoints: [TEN_POINTS[i]],
      });
      done = r.nextDonePoints;
      expect(r.isNowFullyDone).toBe(false);
      expect(r.nextMastery).toBe('OKAY');
    }
    const last = computeTickSessionSync({
      allPoints: TEN_POINTS,
      prevDonePoints: done,
      sessionPoints: ['P10'],
    });
    expect(last.nextDonePoints.length).toBe(10);
    expect(last.nextMastery).toBe('SOLID');
    expect(last.isNowFullyDone).toBe(true);
  });

  it('unticking removes only points added by that tick and keeps overlapping/manual points done', () => {
    const res = computeUntickSessionSync({
      allPoints: TEN_POINTS,
      currentDonePoints: ['P1', 'P2', 'P3', 'P4'],
      addedByThisTick: ['P1', 'P2', 'P3'],
      otherDoneSessionPoints: ['P2'],
      manuallyTickedPoints: ['P3'],
    });
    expect(res.nextDonePoints).toEqual(['P2', 'P3', 'P4']);
    expect(res.nextMastery).toBe('OKAY');
  });

  it('manual syllabus tick removes point from pending sessions and auto-completes empty sessions', () => {
    const blocks = [
      {
        id: 'b1',
        topic_id: 'u1',
        title: 'Part 1',
        status: 'PENDING' as const,
        block_kind: 'STUDY' as const,
        points_json: JSON.stringify(['P1', 'P2']),
      },
      {
        id: 'b2',
        topic_id: 'u1',
        title: 'Single P1',
        status: 'PENDING' as const,
        block_kind: 'STUDY' as const,
        points_json: JSON.stringify(['P1']),
      },
    ];
    const res = reconcilePendingSessionsOnManualPointTick({
      blocks,
      topicId: 'u1',
      tickedPoint: 'P1',
      nowMs: 12345,
    });
    expect(res.autoCompletedIds).toEqual(['b2']);
    expect(res.blocks[0].status).toBe('PENDING');
    expect(JSON.parse(res.blocks[0].points_json ?? '[]')).toEqual(['P2']);
    expect(res.blocks[1].status).toBe('DONE');
    expect(JSON.parse(res.blocks[1].points_json ?? '[]')).toEqual([]);
  });

  it('infers legacy Part k/n or exact point title, and returns null when ambiguous', () => {
    expect(inferLegacyBlockPoints('Respiratory · Part 2/5 (2 subtopics)', TEN_POINTS)).toEqual([
      'P3',
      'P4',
    ]);
    expect(inferLegacyBlockPoints('P4 — Unit Title', TEN_POINTS)).toEqual(['P4']);
    expect(inferLegacyBlockPoints('P7 (Unit Title)', TEN_POINTS)).toEqual(['P7']);
    expect(inferLegacyBlockPoints('Unit 4 — Respiratory Problems', TEN_POINTS)).toBeNull();
  });

  it('detects legacy overstated completed units without mutating anything', () => {
    const topics = [
      {
        id: 'u1',
        title: 'Unit 1',
        subject: 'AHN-I',
        mastery_status: 'SOLID' as const,
        subtopics_json: JSON.stringify(['A', 'B', 'C']),
        subtopics_done_json: JSON.stringify(['A', 'B', 'C']),
      },
      {
        id: 'u2',
        title: 'Unit 2',
        subject: 'AHN-I',
        mastery_status: 'SOLID' as const,
        subtopics_json: JSON.stringify(['X', 'Y']),
        subtopics_done_json: JSON.stringify(['X', 'Y']),
      },
    ];
    const studyBlocks = [
      {
        id: 'old1',
        topic_id: 'u1',
        title: 'Unit 1',
        status: 'DONE' as const,
        block_kind: 'STUDY' as const,
        points_json: null,
      },
      {
        id: 'new2',
        topic_id: 'u2',
        title: 'Unit 2',
        status: 'DONE' as const,
        block_kind: 'STUDY' as const,
        points_json: JSON.stringify(['X', 'Y']),
      },
    ];
    const flagged = findOverstatedUnits({ topics, studyBlocks });
    expect(flagged.map((t) => t.id)).toEqual(['u1']);
  });
});
