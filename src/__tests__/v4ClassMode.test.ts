import { describe, expect, it } from 'vitest';
import {
  buildInitialCourseClasses,
  findClassesLinkedToTopic,
  formatCourseClassTitle,
  getNextPendingClass,
  getWorkspaceMaxDay,
  reconcileFutureClassBlocks,
  reorderTopicPriorityList,
  scheduleSubjectTopicsDayWise,
} from '../core/schedule';
import type {
  DbCanonicalTopicRow,
  DbCourseClassRow,
  DbStudyBlockRow,
  DbSubjectConfigRow,
} from '../db/repository';

const MATHS_CFG: DbSubjectConfigRow = {
  workspace_id: 'jkssb',
  subject_id: 'Maths',
  tracking_mode: 'class_based',
  course_name: 'Maths Hero',
  total_classes: 90,
  classes_per_day: 1,
};

describe('Kuon v4.2 Dual Tracking Mode — Class Sequencing Engine', () => {
  it('generates clean pending 01..N rows with zero fake completions', () => {
    const rows = buildInitialCourseClasses(MATHS_CFG);
    expect(rows).toHaveLength(90);
    expect(rows[0].class_number).toBe(1);
    expect(rows[89].class_number).toBe(90);
    expect(rows.every((r) => r.status === 'PENDING' && r.revised === 0 && r.title === '')).toBe(true);
  });

  it('preserves existing DONE status, notes, and PDF links when resizing total_classes upward', () => {
    const initial = buildInitialCourseClasses({ ...MATHS_CFG, total_classes: 5 });
    initial[2] = {
      ...initial[2],
      title: 'Successive %',
      status: 'DONE',
      revised: 1,
      notes: 'Revise ratio chain',
      completed_at: 1700000000000,
    };
    const resized = buildInitialCourseClasses({ ...MATHS_CFG, total_classes: 10 }, initial);
    expect(resized).toHaveLength(10);
    expect(resized[2].status).toBe('DONE');
    expect(resized[2].title).toBe('Successive %');
    expect(resized[2].revised).toBe(1);
    expect(resized[9].status).toBe('PENDING');
  });

  it('formats class titles with optional note subtitle and handles blank titles cleanly', () => {
    expect(formatCourseClassTitle('Maths Hero', 'Maths', 15, '')).toBe('Maths Hero — Class 15');
    expect(formatCourseClassTitle('Maths Hero', 'Maths', 14, 'Successive % & Mixture')).toBe(
      'Maths Hero — Class 14: Successive % & Mixture',
    );
    expect(formatCourseClassTitle('', 'Computers', 3, null)).toBe('Computers — Class 03');
  });

  it('auto-advances to Class 16 on Day+1 when Class 15 is completed (pace = 1/day)', () => {
    const classes = buildInitialCourseClasses({ ...MATHS_CFG, total_classes: 20 });
    for (let i = 0; i < 15; i++) {
      classes[i] = { ...classes[i], status: 'DONE', completed_at: 1700000000000 + i };
    }
    const existingBlocks: DbStudyBlockRow[] = [
      {
        id: 'done_15',
        workspace_id: 'jkssb',
        day_index: 1,
        topic_id: null,
        title: 'Maths Hero — Class 15',
        subject: 'Maths',
        mins: 60,
        status: 'DONE',
        completed_at: 1700000009999,
        pushed_from_day: null,
        class_number: 15,
        is_custom: 0,
      },
    ];
    const next = reconcileFutureClassBlocks({
      allBlocks: existingBlocks,
      config: MATHS_CFG,
      classes,
      startFromDay: 2,
      totalDays: 14,
      isDated: true,
      taperDays: 2,
    });
    expect(next.find((b) => b.id === 'done_15')?.status).toBe('DONE');
    const day1Maths = next.filter((b) => b.day_index === 1 && b.subject === 'Maths');
    expect(day1Maths).toHaveLength(1);
    const day2Maths = next.filter((b) => b.day_index === 2 && b.subject === 'Maths');
    expect(day2Maths).toHaveLength(1);
    expect(day2Maths[0].class_number).toBe(16);
    expect(day2Maths[0].title).toBe('Maths Hero — Class 16');
  });

  it('respects classes_per_day = 2 and keeps Sat/Sun mock & taper days untouched', () => {
    const classes = buildInitialCourseClasses({ ...MATHS_CFG, total_classes: 20 });
    const cfg: DbSubjectConfigRow = { ...MATHS_CFG, classes_per_day: 2 };
    const result = reconcileFutureClassBlocks({
      allBlocks: [],
      config: cfg,
      classes,
      startFromDay: 5, // Friday
      totalDays: 14,
      isDated: true,
      taperDays: 2, // Days 13, 14 are taper
    });
    expect(result.filter((b) => b.day_index === 5).map((b) => b.class_number)).toEqual([1, 2]);
    // Sat (6) & Sun (7) skipped
    expect(result.filter((b) => b.day_index === 6 || b.day_index === 7)).toHaveLength(0);
    // Mon (8) picks up Class 3 & 4
    expect(result.filter((b) => b.day_index === 8).map((b) => b.class_number)).toEqual([3, 4]);
    // Taper days (13, 14) untouched
    expect(result.filter((b) => b.day_index >= 13)).toHaveLength(0);
  });

  it('never overwrites user-customized (is_custom = 1) blocks during reconciliation', () => {
    const classes = buildInitialCourseClasses({ ...MATHS_CFG, total_classes: 5 });
    const customBlock: DbStudyBlockRow = {
      id: 'custom_d1',
      workspace_id: 'jkssb',
      day_index: 1,
      topic_id: null,
      title: 'Custom PYQ Speed Drill',
      subject: 'Maths',
      mins: 45,
      status: 'PENDING',
      completed_at: null,
      pushed_from_day: null,
      class_number: null,
      is_custom: 1,
    };
    const result = reconcileFutureClassBlocks({
      allBlocks: [customBlock],
      config: MATHS_CFG,
      classes,
      startFromDay: 1,
      totalDays: 5,
      isDated: true,
      taperDays: 0,
    });
    expect(result.some((b) => b.id === 'custom_d1' && b.title === 'Custom PYQ Speed Drill')).toBe(true);
    // Day 1 already filled by custom block (perDay = 1), so Class 1 queues on Day 2
    expect(result.find((b) => b.day_index === 2 && b.class_number === 1)).toBeTruthy();
  });

  it('links PYQ diagnostic topics back to tagged classes and skips malformed JSON safely', () => {
    const classes: DbCourseClassRow[] = [
      ...buildInitialCourseClasses({ ...MATHS_CFG, total_classes: 3 }),
    ];
    classes[0] = { ...classes[0], linked_topic_ids_json: '["math_pct","math_ratio"]' };
    classes[1] = { ...classes[1], linked_topic_ids_json: '{bad json' };
    classes[2] = { ...classes[2], linked_topic_ids_json: '["math_pct"]' };

    const linked = findClassesLinkedToTopic(classes, 'jkssb', 'math_pct');
    expect(linked.map((c) => c.class_number)).toEqual([1, 3]);
    expect(getNextPendingClass(classes, 'jkssb', 'Maths')?.class_number).toBe(1);
  });

  it('computes dynamic workspace horizon beyond 62 days for 3/4-month plans', () => {
    expect(getWorkspaceMaxDay([], { id: 'jkssb', is_dated: 1, pace_weeks: 16 })).toBe(112);
    expect(getWorkspaceMaxDay([], { id: 'jkssb', is_dated: 1, pace_weeks: 8 })).toBe(62);
  });

  it('swaps topic priority order cleanly and returns empty on out-of-bounds move', () => {
    const sample: DbCanonicalTopicRow[] = [
      { id: 't1', title: 'A', subject: 'Maths', yield_marks: 4, est_hours: 2, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null, priority_order: 10 },
      { id: 't2', title: 'B', subject: 'Maths', yield_marks: 4, est_hours: 2, mastery_status: 'TODO', skipped: 0, pdf_uri: null, pdf_page: null, priority_order: 20 },
    ];
    expect(reorderTopicPriorityList(sample, 't1', 'UP')).toEqual([]);
    expect(reorderTopicPriorityList(sample, 't2', 'DOWN')).toEqual([]);
    const swapped = reorderTopicPriorityList(sample, 't2', 'UP');
    expect(swapped).toEqual([
      { id: 't2', priority_order: 10 },
      { id: 't1', priority_order: 20 },
    ]);
  });

  it('schedules a full subject syllabus day-wise with weekend skip and preserves DONE blocks', () => {
    const doneBlock: DbStudyBlockRow = {
      id: 'done_c1',
      workspace_id: 'jkssb',
      day_index: 5,
      topic_id: null,
      title: 'Already Done Computer Basics',
      subject: 'Computers',
      mins: 60,
      status: 'DONE',
      completed_at: 1700000000000,
      pushed_from_day: null,
      is_custom: 0,
    };
    const oldPending: DbStudyBlockRow = {
      id: 'old_pend_c2',
      workspace_id: 'jkssb',
      day_index: 5,
      topic_id: null,
      title: 'Old Auto Block',
      subject: 'Computers',
      mins: 45,
      status: 'PENDING',
      completed_at: null,
      pushed_from_day: null,
      is_custom: 0,
    };
    const res = scheduleSubjectTopicsDayWise({
      allBlocks: [doneBlock, oldPending],
      workspaceId: 'jkssb',
      subject: 'Computers',
      entries: [
        { topicId: 't1', title: 'MS Word' },
        { topicId: 't2', title: 'MS Excel' },
        { topicId: 't3', title: 'PowerPoint' },
      ],
      startDay: 5, // Friday
      topicsPerDay: 2,
      minsPerBlock: 60,
      includeWeekends: false,
      replacePendingForSubject: true,
    });
    expect(res.count).toBe(3);
    expect(res.startDay).toBe(5);
    expect(res.endDay).toBe(8); // Mon (skipped Sat 6 & Sun 7)
    expect(res.blocks.some((b) => b.id === 'done_c1' && b.status === 'DONE')).toBe(true);
    expect(res.blocks.some((b) => b.id === 'old_pend_c2')).toBe(false);
    expect(res.blocks.filter((b) => b.day_index === 5 && b.status === 'PENDING').map((b) => b.title)).toEqual([
      'MS Word',
      'MS Excel',
    ]);
    expect(res.blocks.filter((b) => b.day_index === 8).map((b) => b.title)).toEqual(['PowerPoint']);
  });
});
