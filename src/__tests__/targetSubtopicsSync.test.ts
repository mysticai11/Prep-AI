import { describe, expect, it } from 'vitest';
import {
  applyScopedSubtopicsCompletion,
  buildMicroTargetBlocks,
  splitListIntoDays,
} from '../core/syllabusSearchTarget';

describe('subtopic-exact micro-target splitting & sync', () => {
  it('splits 1 unit (6 subtopics) across 3 days into 2 subtopics per day', () => {
    const drafts = buildMicroTargetBlocks({
      selections: [
        {
          key: 't_u1',
          kind: 'TOPIC',
          topicId: 'u1',
          subject: 'AHN-I',
          topicTitle: 'Cardiovascular System',
          remainingSubtopics: ['Anatomy', 'ECG Basics', 'Hypertension', 'Heart Failure', 'Arrhythmia', 'Nursing Care'],
          isDone: false,
          estHours: 6,
        },
      ],
      startDayIndex: 5,
      spreadDays: 3,
      minsPerItem: 45,
    });

    expect(drafts).toHaveLength(3);
    expect(drafts.map((d) => d.dayIndex)).toEqual([5, 6, 7]);
    expect(drafts[0].targetSubtopics).toEqual(['Anatomy', 'ECG Basics']);
    expect(drafts[1].targetSubtopics).toEqual(['Hypertension', 'Heart Failure']);
    expect(drafts[2].targetSubtopics).toEqual(['Arrhythmia', 'Nursing Care']);
    expect(drafts[0].title).toContain('Part 1/3');
  });

  it('splits 3 picked subtopics across 3 days with 1 subtopic each', () => {
    const drafts = buildMicroTargetBlocks({
      selections: ['ECG Basics', 'Hypertension', 'Heart Failure'].map((sub, i) => ({
        key: `s_u1_${i}`,
        kind: 'SUBTOPIC' as const,
        topicId: 'u1',
        subject: 'AHN-I',
        topicTitle: 'Cardiovascular System',
        subtopic: sub,
        isDone: false,
        estHours: 1,
      })),
      startDayIndex: 10,
      spreadDays: 3,
      minsPerItem: 40,
    });

    expect(drafts).toHaveLength(3);
    expect(drafts.map((d) => d.dayIndex)).toEqual([10, 11, 12]);
    expect(drafts.map((d) => d.targetSubtopics)).toEqual([
      ['ECG Basics'],
      ['Hypertension'],
      ['Heart Failure'],
    ]);
  });

  it('marks only Day 1 scoped subtopics done (2/6, OKAY) instead of completing the whole unit', () => {
    const allSubs = ['A', 'B', 'C', 'D', 'E', 'F'];
    const res = applyScopedSubtopicsCompletion({
      allSubtopics: allSubs,
      prevDoneSubtopics: [],
      prevMasteryStatus: 'TODO',
      scopedSubtopics: ['A', 'B'],
    });

    expect(res.nextDoneSubtopics).toEqual(['A', 'B']);
    expect(res.nextMasteryStatus).toBe('OKAY');
    expect(res.isNowFullyDone).toBe(false);
  });

  it('transitions unit to SOLID when the final scoped subtopics are completed', () => {
    const allSubs = ['A', 'B', 'C', 'D'];
    const res = applyScopedSubtopicsCompletion({
      allSubtopics: allSubs,
      prevDoneSubtopics: ['A', 'B'],
      prevMasteryStatus: 'OKAY',
      scopedSubtopics: ['C', 'D'],
    });

    expect(res.nextDoneSubtopics).toEqual(['A', 'B', 'C', 'D']);
    expect(res.nextMasteryStatus).toBe('SOLID');
    expect(res.isNowFullyDone).toBe(true);
  });

  it('handles odd remainder distribution without dropping any item', () => {
    const chunks = splitListIntoDays(['1', '2', '3', '4', '5'], 3);
    expect(chunks).toEqual([['1', '2'], ['3', '4'], ['5']]);
  });
});
