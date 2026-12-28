import { describe, expect, it } from 'vitest';
import {
  findMatchingCanonicalTitle,
  findMatchingLearningSubtopicIds,
  isMultiPartLectureBlockTitle,
} from '../core/syllabusIntelligence/subtopicSync';
import type { DbLearningSubtopicRow } from '../core/syllabusIntelligence/types';
import { buildMultiSubjectSchedule } from '../core/syllabusImport/spreadScheduler';
import { detectWrapDayConflict } from '../core/topicContinuity';
import type { DbCanonicalTopicRow, DbStudyBlockRow } from '../db/repository';

function makeLearningSub(over: Partial<DbLearningSubtopicRow>): DbLearningSubtopicRow {
  return {
    id: over.id ?? 'ls_1',
    workspace_id: over.workspace_id ?? 'ws_1',
    syllabus_point_id: over.syllabus_point_id ?? 't_ineq',
    title: over.title ?? 'Coded Inequalities',
    description: '',
    difficulty: 'MEDIUM',
    priority: 'HIGH',
    est_mins: 30,
    order_index: 0,
    source_type: 'MANUAL',
    original_title: null,
    learning_status: 'NOT_STARTED',
    completion_pct: 0,
    mastery_pct: null,
    practice_target: 10,
    last_studied_at: null,
    notes: '',
    created_at: 1,
    updated_at: 1,
  };
}

function makeBlock(over: Partial<DbStudyBlockRow>): DbStudyBlockRow {
  return {
    id: over.id ?? 'b1',
    workspace_id: over.workspace_id ?? 'ws_1',
    day_index: over.day_index ?? 1,
    topic_id: over.topic_id ?? 't_1',
    title: over.title ?? 'Topic',
    subject: over.subject ?? 'Reasoning',
    mins: over.mins ?? 45,
    status: over.status ?? 'PENDING',
    completed_at: null,
    pushed_from_day: null,
    block_kind: over.block_kind ?? 'STUDY',
    is_locked: over.is_locked ?? 0,
    is_custom: over.is_custom ?? 0,
  };
}

describe('Deep Audit Hardening Fixes (P0–P1)', () => {
  it('identifies multi-part lecture titles so Part 1/3 never auto-ticks all subtopics', () => {
    expect(isMultiPartLectureBlockTitle('Syllogism · Part 1/3')).toBe(true);
    expect(isMultiPartLectureBlockTitle('Syllogism · Part 3/3')).toBe(true);
    expect(isMultiPartLectureBlockTitle('Syllogism (Part 2/3)')).toBe(true);
    expect(isMultiPartLectureBlockTitle('Syllogism · Extra Part')).toBe(true);
    // Scoped Nursing blocks & regular single sessions remain unaffected
    expect(isMultiPartLectureBlockTitle('Unit 1 — Fluid & Electrolytes')).toBe(false);
    expect(isMultiPartLectureBlockTitle('Syllogism')).toBe(false);
  });

  it('matches canonical and learning subtopics bidirectionally with normalization', () => {
    const subs = [
      makeLearningSub({ id: 'ls_1', workspace_id: 'ws_1', syllabus_point_id: 't_ineq', title: 'Coded Inequalities' }),
      makeLearningSub({ id: 'ls_2', workspace_id: 'ws_2', syllabus_point_id: 't_ineq', title: 'Coded Inequalities' }),
    ];
    expect(findMatchingLearningSubtopicIds('  coded   inequalities ', 't_ineq', subs, 'ws_1')).toEqual(['ls_1']);
    expect(findMatchingCanonicalTitle('coded inequalities', ['Direct Comparison', 'Coded Inequalities'])).toBe(
      'Coded Inequalities',
    );
    expect(findMatchingCanonicalTitle('Unrelated', ['Direct Comparison'])).toBeNull();
  });

  it('preserves pending REVISION / Mixed Practice blocks, DONE, custom, and locked blocks on Re-align', () => {
    const topic: DbCanonicalTopicRow = {
      id: 't_syll',
      title: 'Syllogism',
      subject: 'Reasoning',
      yield_marks: 5,
      est_hours: 1,
      mastery_status: 'TODO',
      skipped: 0,
      pdf_uri: null,
      pdf_page: null,
      subtopics_json: '["Basic"]',
      subtopics_done_json: '[]',
      priority_order: 1,
    };
    const existing: DbStudyBlockRow[] = [
      makeBlock({ id: 'b_done', status: 'DONE', topic_id: 't_old', title: 'Done task' }),
      makeBlock({ id: 'b_lock', is_locked: 1, day_index: 2, title: 'Locked task' }),
      makeBlock({ id: 'b_rev', block_kind: 'REVISION', day_index: 3, title: 'Mixed Practice: Inequality' }),
      makeBlock({ id: 'b_custom', is_custom: 1, day_index: 4, title: 'Custom drill' }),
    ];
    const res = buildMultiSubjectSchedule({
      workspaceId: 'ws_1',
      subjects: ['Reasoning'],
      canonicalTopics: [topic],
      workspaceTopics: [{ workspace_id: 'ws_1', topic_id: 't_syll', is_delta: 0, exam_weight: 1 }],
      existingBlocks: existing,
      startDay: 1,
      topicsPerDay: 2,
      minsPerTopic: 50,
      includeWeekends: true,
    });
    expect(res.blocks.some((b) => b.id === 'b_done')).toBe(true);
    expect(res.blocks.some((b) => b.id === 'b_lock')).toBe(true);
    expect(res.blocks.some((b) => b.id === 'b_rev')).toBe(true);
    expect(res.blocks.some((b) => b.id === 'b_custom')).toBe(true);
  });

  it('detects locked same-subject collision on day + 1 when wrapping a topic', () => {
    const p3 = makeBlock({ id: 'p3', day_index: 3, subject: 'Reasoning', title: 'Syllogism · Part 3/3' });
    const lockedTomorrow = makeBlock({
      id: 'lk4',
      day_index: 4,
      subject: 'Reasoning',
      title: 'Coding-Decoding',
      is_locked: 1,
    });
    const otherSubjectTomorrow = makeBlock({
      id: 'm4',
      day_index: 4,
      subject: 'Maths',
      title: 'Percentage',
      is_locked: 1,
    });

    expect(detectWrapDayConflict(p3, [p3, otherSubjectTomorrow])).toBeNull();
    expect(detectWrapDayConflict(p3, [p3, lockedTomorrow])).toContain('Day 4');
    expect(detectWrapDayConflict(p3, [p3, lockedTomorrow])).toContain('Coding-Decoding');
  });
});
