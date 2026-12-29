import { describe, expect, it } from 'vitest';
import {
  applyOverdueRecovery,
  auditSyllabusCoverage,
  buildRevisionBlocksForTopic,
  computeTodayDayIndex,
  computeTopicProgress,
} from '../core/trustAudit';
import { getLogicalStudyDate } from '../core/time/studyDate';
import { buildMultiSubjectSchedule } from '../core/syllabusImport/spreadScheduler';
import type {
  DbCanonicalTopicRow,
  DbCourseClassRow,
  DbStudyBlockRow,
  DbSubjectConfigRow,
  DbWorkspaceRow,
} from '../db/repository';

const baseWs: DbWorkspaceRow = {
  id: 'ws_1',
  name: 'Test Exam',
  is_dated: 1,
  start_date: '2026-12-25',
  exam_date: '2027-01-10',
  pace_weeks: 4,
  emergency_mode: 0,
  taper_days: 0,
  total_questions: 0,
  max_marks: 0,
  pos_mark: 1,
  neg_mark: 0,
  target_cutoff: 0,
  typing_benchmark_wpm: 0,
  subjects_json: '["Maths","English"]',
  verified_at: null,
  verified_source: null,
  revision_days_json: '[3,7]',
};

const mkTopic = (id: string, title: string, subject: string, subs: string[], done: string[], mastery: 'TODO' | 'OKAY' | 'SOLID' = 'TODO', order = 10): DbCanonicalTopicRow => ({
  id,
  title,
  subject,
  yield_marks: 1,
  est_hours: 1,
  mastery_status: mastery,
  skipped: 0,
  pdf_uri: null,
  pdf_page: null,
  subtopics_json: JSON.stringify(subs),
  subtopics_done_json: JSON.stringify(done),
  priority_order: order,
});

const mkBlock = (id: string, day: number, topicId: string | null, status: 'PENDING' | 'DONE' = 'PENDING', kind: 'STUDY' | 'REVISION' = 'STUDY', revStep: number | null = null): DbStudyBlockRow => ({
  id,
  workspace_id: 'ws_1',
  day_index: day,
  topic_id: topicId,
  title: `Block ${id}`,
  subject: 'Maths',
  mins: 45,
  status,
  completed_at: status === 'DONE' ? 1000 : null,
  pushed_from_day: null,
  block_kind: kind,
  revision_step: revStep,
});

describe('3-Layer Prep-Trust Engine (trustAudit.ts)', () => {
  it('never marks a topic with unchecked subtopics as strictly done even if mastery_status is SOLID', () => {
    const t = mkTopic('t1', 'Percentages', 'Maths', ['Basics', 'Successive', 'Venn'], ['Basics'], 'SOLID');
    const prog = computeTopicProgress(t);
    expect(prog.totalSubtopics).toBe(3);
    expect(prog.doneSubtopics).toBe(1);
    expect(prog.isStrictlyDone).toBe(false);
    expect(prog.pct).toBe(33);
  });

  it('marks a topic strictly done only when all subtopics are checked (or SOLID with 0 subtopics)', () => {
    const full = mkTopic('t1', 'Percentages', 'Maths', ['A', 'B'], ['A', 'B'], 'TODO');
    expect(computeTopicProgress(full).isStrictlyDone).toBe(true);
    expect(computeTopicProgress(full).pct).toBe(100);

    const noSubs = mkTopic('t2', 'Overview', 'Maths', [], [], 'SOLID');
    expect(computeTopicProgress(noSubs).isStrictlyDone).toBe(true);
  });

  it('audits syllabus coverage, unscheduled topics, overdue blocks, and exam-date delta', () => {
    const topics = [
      mkTopic('t1', 'T1', 'Maths', ['a'], ['a'], 'SOLID', 10),
      mkTopic('t2', 'T2', 'Maths', ['a', 'b'], ['a'], 'OKAY', 20),
      mkTopic('t3', 'T3', 'English', ['x'], [], 'TODO', 30), // unscheduled!
    ];
    const links = topics.map((t) => ({ workspace_id: 'ws_1', topic_id: t.id, is_delta: 0, exam_weight: 1 }));
    const blocks = [
      mkBlock('b1', 1, 't1', 'DONE'),
      mkBlock('b2', 2, 't2', 'PENDING'), // overdue on day 4
      mkBlock('r1', 5, 't1', 'PENDING', 'REVISION', 1),
    ];

    const audit = auditSyllabusCoverage({
      workspace: baseWs,
      topics,
      workspaceTopics: links,
      blocks,
      currentDayIndex: 4,
      todayIso: '2026-12-28',
    });

    expect(audit.trustStatus).toBe('DRAFT');
    expect(audit.totalTopics).toBe(3);
    expect(audit.doneTopics).toBe(1);
    expect(audit.inProgressTopics).toBe(1);
    expect(audit.scheduledCount).toBe(2);
    expect(audit.unscheduledTopics.map((u) => u.id)).toEqual(['t3']);
    expect(audit.overdueBlocks.map((b) => b.id)).toEqual(['b2']);
    expect(audit.pendingRevisions.map((r) => r.id)).toEqual(['r1']);
    expect(audit.estimatedFinishDay).toBe(4);
    expect(audit.estimatedFinishDate).toBe('2026-12-28');
    expect(audit.daysDeltaVsExam).toBe(13); // Jan 10 - Dec 28
  });

  it('creates idempotent +3d and +7d revision checkpoints without duplicating existing steps', () => {
    const t = mkTopic('t1', 'Algebra', 'Maths', ['Linear'], ['Linear'], 'SOLID');
    const first = buildRevisionBlocksForTopic({
      workspaceId: 'ws_1',
      topic: t,
      completedOnDay: 4,
      revisionOffsets: [3, 7],
      existingBlocks: [],
      nowMs: 100,
    });
    expect(first.length).toBe(2);
    expect(first[0].day_index).toBe(7);
    expect(first[0].block_kind).toBe('REVISION');
    expect(first[0].revision_step).toBe(1);
    expect(first[0].title).toBe('Review: Algebra');
    expect(first[1].day_index).toBe(11);
    expect(first[1].revision_step).toBe(2);

    const second = buildRevisionBlocksForTopic({
      workspaceId: 'ws_1',
      topic: t,
      completedOnDay: 4,
      revisionOffsets: [3, 7],
      existingBlocks: first,
      nowMs: 200,
    });
    expect(second.length).toBe(0);
  });

  it('applies all 3 overdue recovery modes while preserving every DONE block untouched', () => {
    const blocks = [
      mkBlock('done_1', 1, 't1', 'DONE'),
      mkBlock('ov_1', 1, 't2', 'PENDING'),
      mkBlock('ov_2', 2, 't3', 'PENDING'),
      mkBlock('ov_3', 2, 't4', 'PENDING'),
      mkBlock('cur_1', 4, 't5', 'PENDING'),
      mkBlock('fut_1', 5, 't6', 'PENDING'),
    ];

    const moved = applyOverdueRecovery({ mode: 'MOVE_TO_TODAY', workspaceId: 'ws_1', currentDayIndex: 4, blocks });
    expect(moved.find((b) => b.id === 'done_1')?.day_index).toBe(1);
    expect(moved.find((b) => b.id === 'ov_1')?.day_index).toBe(4);
    expect(moved.find((b) => b.id === 'ov_1')?.pushed_from_day).toBe(1);

    const spread = applyOverdueRecovery({ mode: 'SPREAD_3_DAYS', workspaceId: 'ws_1', currentDayIndex: 4, blocks });
    expect(spread.find((b) => b.id === 'ov_1')?.day_index).toBe(4);
    expect(spread.find((b) => b.id === 'ov_2')?.day_index).toBe(5);
    expect(spread.find((b) => b.id === 'ov_3')?.day_index).toBe(6);

    const shifted = applyOverdueRecovery({ mode: 'SHIFT_SCHEDULE_1_DAY', workspaceId: 'ws_1', currentDayIndex: 4, blocks });
    expect(shifted.find((b) => b.id === 'done_1')?.day_index).toBe(1);
    expect(shifted.find((b) => b.id === 'ov_1')?.day_index).toBe(4);
    expect(shifted.find((b) => b.id === 'cur_1')?.day_index).toBe(7);
    expect(shifted.find((b) => b.id === 'fut_1')?.day_index).toBe(8);
  });

  it('links Class-Based blocks to their first tagged syllabus topic title and topic_id', () => {
    const t = mkTopic('t_pct', 'Percentage', 'Maths', ['Fractions', 'Change'], [], 'TODO', 10);
    const cfg: DbSubjectConfigRow = {
      workspace_id: 'ws_1',
      subject_id: 'Maths',
      tracking_mode: 'class_based',
      course_name: 'Maths Hero',
      total_classes: 1,
      classes_per_day: 1,
    };
    const cls: DbCourseClassRow = {
      id: 'c_1',
      workspace_id: 'ws_1',
      subject_id: 'Maths',
      class_number: 5,
      title: '',
      notes: '',
      status: 'PENDING',
      revised: 0,
      linked_topic_ids_json: '["t_pct"]',
      pdf_uri: null,
      pdf_page: null,
      completed_at: null,
    };

    const res = buildMultiSubjectSchedule({
      workspaceId: 'ws_1',
      subjects: ['Maths'],
      canonicalTopics: [t],
      workspaceTopics: [{ workspace_id: 'ws_1', topic_id: 't_pct', is_delta: 0, exam_weight: 1 }],
      subjectConfigs: [cfg],
      courseClasses: [cls],
      existingBlocks: [],
      startDay: 1,
      topicsPerDay: 2,
      minsPerTopic: 60,
      includeWeekends: true,
    });
    expect(res.blocks[0].topic_id).toBe('t_pct');
    expect(res.blocks[0].title).toBe('Maths Hero — Class 05: Percentage');
    expect(res.blocks[0].block_kind).toBe('STUDY');
  });

  it('computes todayDay = 1 with startsInDays > 0 before start_date and produces zero overdue items', () => {
    const futureWs: DbWorkspaceRow = { ...baseWs, start_date: '2027-01-01' };
    const { todayDay, startsInDays } = computeTodayDayIndex(futureWs.start_date, '2026-12-26');
    expect(todayDay).toBe(1);
    expect(startsInDays).toBe(6);

    const blocks = [mkBlock('b1', 1, 't1', 'PENDING'), mkBlock('b2', 2, 't2', 'PENDING')];
    const audit = auditSyllabusCoverage({
      workspace: futureWs,
      topics: [mkTopic('t1', 'T1', 'Maths', [], []), mkTopic('t2', 'T2', 'Maths', [], [])],
      workspaceTopics: [
        { workspace_id: 'ws_1', topic_id: 't1', is_delta: 0, exam_weight: 1 },
        { workspace_id: 'ws_1', topic_id: 't2', is_delta: 0, exam_weight: 1 },
      ],
      blocks,
      currentDayIndex: 10, // even if browsing ahead!
      todayIso: '2026-12-26',
    });
    expect(audit.overdueBlocks).toEqual([]);
  });

  it('advances todayDay across the real local midnight rollover boundary (and explicit 04:00 AM rolloverHour)', () => {
    const beforeMidnight = new Date(2026, 11, 28, 23, 59, 0).getTime();
    const afterMidnight = new Date(2026, 11, 29, 0, 1, 0).getTime();
    expect(computeTodayDayIndex('2026-12-25', getLogicalStudyDate(beforeMidnight))).toEqual({ todayDay: 4, startsInDays: 0 });
    expect(computeTodayDayIndex('2026-12-25', getLogicalStudyDate(afterMidnight))).toEqual({ todayDay: 5, startsInDays: 0 });

    const before4am = new Date(2026, 11, 29, 3, 59, 0).getTime();
    const at4am = new Date(2026, 11, 29, 4, 0, 0).getTime();
    expect(computeTodayDayIndex('2026-12-25', getLogicalStudyDate(before4am, 4))).toEqual({ todayDay: 4, startsInDays: 0 });
    expect(computeTodayDayIndex('2026-12-25', getLogicalStudyDate(at4am, 4))).toEqual({ todayDay: 5, startsInDays: 0 });
  });

  it('viewing Day 10 on Day 5 creates no new overdue items and recovery moves truly overdue items to Day 5', () => {
    const todayInfo = computeTodayDayIndex('2026-12-25', '2026-12-29'); // Day 5
    expect(todayInfo.todayDay).toBe(5);

    const blocks = [
      mkBlock('ov_d2', 2, 't1', 'PENDING'),
      mkBlock('today_d5', 5, 't2', 'PENDING'),
      mkBlock('fut_d7', 7, 't3', 'PENDING'),
    ];
    const audit = auditSyllabusCoverage({
      workspace: baseWs,
      topics: [
        mkTopic('t1', 'T1', 'Maths', [], []),
        mkTopic('t2', 'T2', 'Maths', [], []),
        mkTopic('t3', 'T3', 'Maths', [], []),
      ],
      workspaceTopics: [
        { workspace_id: 'ws_1', topic_id: 't1', is_delta: 0, exam_weight: 1 },
        { workspace_id: 'ws_1', topic_id: 't2', is_delta: 0, exam_weight: 1 },
        { workspace_id: 'ws_1', topic_id: 't3', is_delta: 0, exam_weight: 1 },
      ],
      blocks,
      currentDayIndex: todayInfo.todayDay, // anchored on todayDay (5), NOT viewedDay (10)
      todayIso: '2026-12-29',
    });
    expect(audit.overdueBlocks.map((b) => b.id)).toEqual(['ov_d2']);

    const moved = applyOverdueRecovery({
      mode: 'MOVE_TO_TODAY',
      workspaceId: 'ws_1',
      currentDayIndex: todayInfo.todayDay,
      blocks,
    });
    expect(moved.find((b) => b.id === 'ov_d2')?.day_index).toBe(5);
    expect(moved.find((b) => b.id === 'today_d5')?.day_index).toBe(5);
    expect(moved.find((b) => b.id === 'fut_d7')?.day_index).toBe(7);
  });
});
