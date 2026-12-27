import { describe, expect, it } from 'vitest';
import { buildAdaptiveStudyPlan } from '../core/syllabusIntelligence/adaptivePlanner';
import { computeIntelligenceAnalytics } from '../core/syllabusIntelligence/analyticsEngine';
import {
  enhanceParsedSyllabus,
  mergeDuplicateDraftTopics,
  suggestOfflineBreakdown,
} from '../core/syllabusIntelligence/importEnhancer';
import {
  classifyMasteryBand,
  evaluateSubtopicState,
  rollupTopicBreakdown,
} from '../core/syllabusIntelligence/masteryEngine';
import {
  buildSubtopicRevisionBlocks,
  computeAdaptiveRevisionOffsets,
} from '../core/syllabusIntelligence/revisionAdapter';
import type {
  DbLearningConceptRow,
  DbLearningSubtopicRow,
  DbPracticeRecordRow,
} from '../core/syllabusIntelligence/types';
import { parseSyllabusText } from '../core/syllabusImport/parseSyllabus';
import type { DbCanonicalTopicRow, DbStudyBlockRow } from '../db/repository';

function makeSub(over: Partial<DbLearningSubtopicRow> = {}): DbLearningSubtopicRow {
  return {
    id: over.id ?? 'sub_1',
    workspace_id: over.workspace_id ?? 'ws_1',
    syllabus_point_id: over.syllabus_point_id ?? 't_ineq',
    title: over.title ?? 'Coded Inequalities',
    description: over.description ?? '',
    difficulty: over.difficulty ?? 'MEDIUM',
    priority: over.priority ?? 'HIGH',
    est_mins: over.est_mins ?? 35,
    order_index: over.order_index ?? 0,
    source_type: over.source_type ?? 'MANUAL',
    original_title: over.original_title ?? null,
    learning_status: over.learning_status ?? 'NOT_STARTED',
    completion_pct: over.completion_pct ?? 0,
    mastery_pct: over.mastery_pct ?? null,
    practice_target: over.practice_target ?? 15,
    last_studied_at: over.last_studied_at ?? null,
    notes: over.notes ?? '',
    created_at: over.created_at ?? 100,
    updated_at: over.updated_at ?? 100,
  };
}

function makeConcept(over: Partial<DbLearningConceptRow> = {}): DbLearningConceptRow {
  return {
    id: over.id ?? 'con_1',
    workspace_id: over.workspace_id ?? 'ws_1',
    subtopic_id: over.subtopic_id ?? 'sub_1',
    title: over.title ?? 'Symbol substitution',
    description: '',
    est_mins: 15,
    order_index: 0,
    source_type: 'MANUAL',
    original_title: null,
    is_done: over.is_done ?? 0,
    practice_target: 5,
    accuracy_pct: null,
    notes: '',
    created_at: 100,
    updated_at: 100,
  };
}

function makePractice(over: Partial<DbPracticeRecordRow> = {}): DbPracticeRecordRow {
  const attempted = over.questions_attempted ?? 10;
  const correct = over.correct_answers ?? 9;
  return {
    id: over.id ?? 'pr_1',
    workspace_id: over.workspace_id ?? 'ws_1',
    syllabus_point_id: over.syllabus_point_id ?? 't_ineq',
    subtopic_id: over.subtopic_id ?? 'sub_1',
    concept_id: over.concept_id ?? null,
    source_kind: over.source_kind ?? 'MANUAL',
    deck_id: over.deck_id ?? null,
    questions_attempted: attempted,
    correct_answers: correct,
    incorrect_answers: attempted - correct,
    time_spent_sec: over.time_spent_sec ?? 300,
    attempted_at: over.attempted_at ?? 1000,
  };
}

function makeTopic(over: Partial<DbCanonicalTopicRow> = {}): DbCanonicalTopicRow {
  return {
    id: over.id ?? 't_ineq',
    title: over.title ?? 'Inequality',
    subject: over.subject ?? 'Reasoning',
    yield_marks: 5,
    est_hours: over.est_hours ?? 2,
    mastery_status: over.mastery_status ?? 'TODO',
    skipped: over.skipped ?? 0,
    pdf_uri: null,
    pdf_page: null,
    subtopics_json: over.subtopics_json ?? '[]',
    subtopics_done_json: over.subtopics_done_json ?? '[]',
    priority_order: over.priority_order ?? 1,
  };
}

describe('Syllabus Intelligence Engines', () => {
  it('Mode A preserves structured wording without auto-expanding broad topics', () => {
    const parsed = parseSyllabusText('Reasoning\n- Inequality\n- Syllogism');
    const enhanced = enhanceParsedSyllabus(parsed, 'STRUCTURED');
    expect(enhanced.subjects[0]?.topics[0]?.subtopics).toHaveLength(0);
    expect(enhanced.subjects[0]?.topics[0]?.sourceType).toBe('IMPORTED');
    expect(enhanced.subjects[0]?.topics[0]?.originalTitle).toBe('Inequality');
    expect(enhanced.stats.generatedSubtopicsCount).toBe(0);
  });

  it('Mode B expands broad topics offline and tags generated items honestly', () => {
    const parsed = parseSyllabusText('Reasoning\n- Inequality\n- Syllogism\n- Custom Obscure Unit XYZ');
    const enhanced = enhanceParsedSyllabus(parsed, 'EXPAND_BROAD');
    const ineq = enhanced.subjects[0]?.topics[0];
    const syll = enhanced.subjects[0]?.topics[1];
    const obscure = enhanced.subjects[0]?.topics[2];

    expect(ineq?.subtopics.length).toBeGreaterThanOrEqual(4);
    expect(ineq?.subtopics.every((s) => s.sourceType === 'GENERATED')).toBe(true);
    expect(syll?.subtopics.length).toBeGreaterThanOrEqual(4);
    expect(obscure?.subtopics).toHaveLength(0);
    expect(enhanced.stats.generatedSubtopicsCount).toBeGreaterThanOrEqual(8);
    expect(suggestOfflineBreakdown('Completely Unknown Quantum Widget').length).toBe(0);
  });

  it('detects duplicates and merges duplicate draft topics without losing subtopics', () => {
    const enhanced = enhanceParsedSyllabus(
      {
        workspaceName: 'Test',
        warnings: [],
        subjects: [
          {
            name: 'Reasoning',
            suggestedClassMode: false,
            suggestedClassCount: 0,
            topics: [
              { title: 'Inequality', subtopics: ['Direct'], estHours: 1 },
              { title: 'inequality', subtopics: ['Coded'], estHours: 2 },
            ],
          },
        ],
      },
      'STRUCTURED',
    );
    expect(enhanced.stats.duplicatesCount).toBe(1);
    const merged = mergeDuplicateDraftTopics(enhanced.subjects);
    expect(merged[0]?.topics).toHaveLength(1);
    expect(merged[0]?.topics[0]?.subtopics.map((s) => s.title)).toEqual(['Direct', 'Coded']);
    expect(merged[0]?.topics[0]?.estHours).toBe(2);
  });

  it('strictly separates task completion from mastery and downgrades on poor recent accuracy', () => {
    const sub = makeSub({ completion_pct: 100 });
    const concepts = [makeConcept({ is_done: 1 })];

    // 100% done with zero practice MUST stay LEARNING, never MASTERED!
    const unassessed = evaluateSubtopicState({
      subtopic: sub,
      concepts,
      practiceRecords: [],
    });
    expect(unassessed.completionPct).toBe(100);
    expect(unassessed.masteryBand).toBe('UNASSESSED');
    expect(unassessed.learningStatus).toBe('LEARNING');

    // Good accuracy (9/10 = 90%) -> MASTERED / HIGH_CONFIDENCE
    const strong = evaluateSubtopicState({
      subtopic: sub,
      concepts,
      practiceRecords: [makePractice({ id: 'p1', questions_attempted: 10, correct_answers: 9, attempted_at: 100 })],
    });
    expect(strong.learningStatus).toBe('MASTERED');
    expect(strong.masteryBand).toBe('HIGH_CONFIDENCE');

    // Subsequent poor assessment downgrades back to NEEDS_PRACTICE
    const downgraded = evaluateSubtopicState({
      subtopic: sub,
      concepts,
      practiceRecords: [
        makePractice({ id: 'p1', questions_attempted: 10, correct_answers: 9, attempted_at: 100 }),
        makePractice({ id: 'p2', questions_attempted: 10, correct_answers: 4, attempted_at: 200 }),
        makePractice({ id: 'p3', questions_attempted: 10, correct_answers: 5, attempted_at: 300 }),
        makePractice({ id: 'p4', questions_attempted: 10, correct_answers: 4, attempted_at: 400 }),
      ],
    });
    expect(downgraded.learningStatus).toBe('NEEDS_PRACTICE');
    expect(downgraded.needsAttention).toBe(true);
    expect(classifyMasteryBand(69.9)).toBe('NEEDS_PRACTICE');
    expect(classifyMasteryBand(70)).toBe('DEVELOPING');
    expect(classifyMasteryBand(85)).toBe('STRONG');
    expect(classifyMasteryBand(90)).toBe('HIGH_CONFIDENCE');
  });

  it('rolls up topic completion separately from mastery', () => {
    const s1 = makeSub({ id: 's1', completion_pct: 100 });
    const s2 = makeSub({ id: 's2', completion_pct: 0, order_index: 1 });
    const rollup = rollupTopicBreakdown({
      syllabusPointId: 't_ineq',
      subtopics: [s1, s2],
      concepts: [],
      practiceRecords: [makePractice({ subtopic_id: 's1', questions_attempted: 10, correct_answers: 5 })],
    });
    expect(rollup.subtopicsTotal).toBe(2);
    expect(rollup.subtopicsCompleted).toBe(1);
    expect(rollup.subtopicsMastered).toBe(0);
    expect(rollup.subtopicsNeedsPractice).toBe(1);
    expect(rollup.accuracyPct).toBe(50);
    expect(rollup.status).toBe('NEEDS_PRACTICE');
  });

  it('schedules subtopics instead of indivisible parent topics and preserves locked tasks and locked days', () => {
    const tIneq = makeTopic({ id: 't_ineq', title: 'Inequality', subject: 'Reasoning' });
    const tPct = makeTopic({ id: 't_pct', title: 'Percentage', subject: 'Maths', est_hours: 1 });
    const subs = [
      makeSub({ id: 's1', syllabus_point_id: 't_ineq', title: 'Direct', est_mins: 25, order_index: 0 }),
      makeSub({ id: 's2', syllabus_point_id: 't_ineq', title: 'Coded', est_mins: 35, order_index: 1 }),
    ];
    const lockedBlock: DbStudyBlockRow = {
      id: 'b_lock',
      workspace_id: 'ws_1',
      day_index: 1,
      topic_id: 't_ineq',
      subtopic_id: 's1',
      task_type: 'CONCEPT_LEARNING',
      title: 'Locked Direct',
      subject: 'Reasoning',
      mins: 30,
      status: 'PENDING',
      completed_at: null,
      pushed_from_day: null,
      is_locked: 1,
      is_manual_edit: 0,
    };
    const res = buildAdaptiveStudyPlan({
      workspaceId: 'ws_1',
      canonicalTopics: [tIneq, tPct],
      workspaceTopicIds: ['t_ineq', 't_pct'],
      subtopics: subs,
      concepts: [],
      practiceRecords: [],
      existingBlocks: [lockedBlock],
      startDay: 1,
      targetDays: 10,
      dailyMinsBudget: 60,
      lockedDays: [2],
      nowMs: 5000,
    });

    // Locked block preserved untouched and NOT duplicated
    const lockedMatches = res.blocks.filter((b) => b.id === 'b_lock');
    expect(lockedMatches).toHaveLength(1);
    const dupDirect = res.blocks.filter(
      (b) => b.subtopic_id === 's1' && b.task_type === 'CONCEPT_LEARNING',
    );
    expect(dupDirect).toHaveLength(1);

    // No unlocked blocks scheduled on locked day 2
    expect(res.blocks.filter((b) => b.day_index === 2)).toHaveLength(0);

    // Parent Inequality is NOT scheduled as one indivisible block because subtopics exist
    expect(res.blocks.some((b) => b.topic_id === 't_ineq' && b.subtopic_id === null)).toBe(false);
    expect(res.report.preservedLockedCount).toBe(1);
    expect(res.blocks.some((b) => b.subtopic_id === 's2')).toBe(true);
    expect(res.blocks.some((b) => b.topic_id === 't_pct')).toBe(true);
  });

  it('prevents duplicate subtopic revision records and adjusts intervals by accuracy', () => {
    expect(computeAdaptiveRevisionOffsets(55)).toEqual([1, 3, 5, 10]);
    expect(computeAdaptiveRevisionOffsets(94)).toEqual([2, 5, 10, 21]);
    expect(computeAdaptiveRevisionOffsets(null)).toEqual([1, 3, 7, 14]);

    const first = buildSubtopicRevisionBlocks({
      workspaceId: 'ws_1',
      topicId: 't_ineq',
      subtopicId: 's1',
      subject: 'Reasoning',
      title: 'Coded Inequalities',
      completedOnDay: 3,
      accuracyPct: 60,
      existingBlocks: [],
      nowMs: 1,
    });
    expect(first.map((b) => b.day_index)).toEqual([4, 6, 8, 13]);

    const second = buildSubtopicRevisionBlocks({
      workspaceId: 'ws_1',
      topicId: 't_ineq',
      subtopicId: 's1',
      subject: 'Reasoning',
      title: 'Coded Inequalities',
      completedOnDay: 3,
      accuracyPct: 60,
      existingBlocks: first,
      nowMs: 2,
    });
    expect(second).toHaveLength(0);
  });

  it('keeps analytics strictly empty (null) until real attempts and actual minutes exist', () => {
    const analytics = computeIntelligenceAnalytics({
      workspaceId: 'ws_1',
      topics: [makeTopic()],
      workspaceTopicIds: ['t_ineq'],
      subtopics: [makeSub({ completion_pct: 100 })],
      concepts: [],
      practiceRecords: [],
      blocks: [
        {
          id: 'b1',
          workspace_id: 'ws_1',
          day_index: 1,
          topic_id: 't_ineq',
          title: 'Inequality',
          subject: 'Reasoning',
          mins: 45,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
      ],
      todayDayIndex: 3,
    });
    expect(analytics.coveragePct).toBe(100);
    expect(analytics.masteredSubtopics).toBe(0);
    expect(analytics.overallAccuracyPct).toBeNull();
    expect(analytics.avgSecPerQuestion).toBeNull();
    expect(analytics.actualMinsLogged).toBeNull();
    expect(analytics.missedSessions).toBe(1);
  });
});
