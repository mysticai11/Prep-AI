import { describe, expect, it } from 'vitest';
import {
  countPlanPoints,
  countSemesterPoints,
  filterUnitsAndPoints,
  type NursingTopicLike,
} from '../core/nursing/nursingCounts';

describe('nursingCounts', () => {
  const unitPartial: NursingTopicLike = {
    id: 'u1',
    mastery_status: 'IN_PROGRESS',
    subtopics_json: JSON.stringify(['p1', 'p2', 'p3', 'p4']),
    subtopics_done_json: JSON.stringify(['p1']),
  };
  const unitDone: NursingTopicLike = {
    id: 'u2',
    mastery_status: 'SOLID',
    subtopics_json: JSON.stringify(['a', 'b']),
    subtopics_done_json: JSON.stringify(['a', 'b']),
  };
  const unitFresh: NursingTopicLike = {
    id: 'u3',
    mastery_status: 'TODO',
    subtopics_json: JSON.stringify(['x', 'y', 'z']),
    subtopics_done_json: JSON.stringify([]),
  };
  const unitSkipped: NursingTopicLike = {
    id: 'u4',
    skipped: 1,
    mastery_status: 'TODO',
    subtopics_json: JSON.stringify(['s1', 's2']),
    subtopics_done_json: JSON.stringify([]),
  };
  const unitNoPtsDone: NursingTopicLike = {
    id: 'u5',
    mastery_status: 'SOLID',
    subtopics_json: '[]',
    subtopics_done_json: '[]',
  };

  it('counts semester points excluding skipped units', () => {
    const res = countSemesterPoints([unitPartial, unitDone, unitFresh, unitSkipped, unitNoPtsDone]);
    expect(res).toEqual({ donePoints: 4, totalPoints: 10 });
  });

  it('counts unique plan points from live canonical topic ticks', () => {
    const map = new Map([
      ['u1', unitPartial],
      ['u2', unitDone],
    ]);
    const res = countPlanPoints(
      [
        { topic_id: 'u1', points_json: JSON.stringify(['p1', 'p2']), status: 'PENDING' },
        // duplicate point p2 across another session must only count once
        { topic_id: 'u1', points_json: JSON.stringify(['p2', 'p3']), status: 'PENDING' },
        { topic_id: 'u2', points_json: JSON.stringify(['a']), status: 'DONE' },
      ],
      map,
    );
    expect(res).toEqual({ donePoints: 2, totalPoints: 4 });
  });

  it('shows partial unit in COVERED with only its done points', () => {
    const res = filterUnitsAndPoints([unitPartial, unitDone, unitFresh], 'COVERED');
    expect(res.map((r) => r.unit.id)).toEqual(['u1', 'u2']);
    expect(res[0].visiblePoints).toEqual(['p1']);
    expect(res[1].visiblePoints).toEqual(['a', 'b']);
  });

  it('shows partial unit in REMAINING with only its undone points', () => {
    const res = filterUnitsAndPoints([unitPartial, unitDone, unitFresh], 'REMAINING');
    expect(res.map((r) => r.unit.id)).toEqual(['u1', 'u3']);
    expect(res[0].visiblePoints).toEqual(['p2', 'p3', 'p4']);
    expect(res[1].visiblePoints).toEqual(['x', 'y', 'z']);
  });

  it('shows all units and all points under ALL', () => {
    const res = filterUnitsAndPoints([unitPartial, unitDone, unitFresh], 'ALL');
    expect(res.map((r) => r.unit.id)).toEqual(['u1', 'u2', 'u3']);
    expect(res[0].visiblePoints).toEqual(['p1', 'p2', 'p3', 'p4']);
  });

  it('handles units with zero subtopics cleanly under COVERED and REMAINING', () => {
    const unitNoPtsTodo: NursingTopicLike = {
      id: 'u6',
      mastery_status: 'TODO',
      subtopics_json: '[]',
      subtopics_done_json: '[]',
    };
    expect(filterUnitsAndPoints([unitNoPtsDone, unitNoPtsTodo], 'COVERED').map((r) => r.unit.id)).toEqual(['u5']);
    expect(filterUnitsAndPoints([unitNoPtsDone, unitNoPtsTodo], 'REMAINING').map((r) => r.unit.id)).toEqual(['u6']);
  });
});
