import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { buildAdaptiveStudyPlan } from '../core/syllabusIntelligence/adaptivePlanner';
import { computeIntelligenceAnalytics } from '../core/syllabusIntelligence/analyticsEngine';
import { enhanceParsedSyllabus } from '../core/syllabusIntelligence/importEnhancer';
import { evaluateSubtopicState } from '../core/syllabusIntelligence/masteryEngine';
import { buildSubtopicRevisionBlocks } from '../core/syllabusIntelligence/revisionAdapter';
import { parseSyllabusText } from '../core/syllabusImport/parseSyllabus';
import {
  insertPracticeRecord,
  loadLearningConcepts,
  loadLearningSubtopics,
  loadPracticeRecords,
  upsertLearningConcept,
  upsertLearningSubtopic,
} from '../db/learningRepository';
import { runMigrations } from '../db/migrations';
import type { DbCanonicalTopicRow, DbStudyBlockRow } from '../db/repository';

function createDb() {
  const raw = new DatabaseSync(':memory:');
  const adapter = {
    raw,
    execSync: (sql: string) => raw.exec(sql),
    runSync: (sql: string, params: Array<string | number | null> = []) =>
      raw.prepare(sql).run(...params),
    getAllSync: <T>(sql: string, params: Array<string | number | null> = []): T[] =>
      raw.prepare(sql).all(...params) as T[],
    getFirstSync: <T>(sql: string, params: Array<string | number | null> = []): T | null =>
      (raw.prepare(sql).get(...params) as T | undefined) ?? null,
    withTransactionSync: (fn: () => void) => {
      raw.exec('BEGIN IMMEDIATE;');
      try {
        fn();
        raw.exec('COMMIT;');
      } catch (err) {
        raw.exec('ROLLBACK;');
        throw err;
      }
    },
  };
  runMigrations(adapter as unknown as Parameters<typeof runMigrations>[0]);
  return adapter;
}

describe('Syllabus Intelligence End-to-End Integration (Tests 1–10)', () => {
  it('runs import -> broad expansion -> 30d plan -> partial completion -> poor accuracy -> rebalance -> idempotent revision -> multi-workspace isolation', () => {
    const db = createDb();

    // 1. Structured vs Broad Import
    const parsed = parseSyllabusText('Reasoning\n- Inequality\n- Syllogism');
    const expanded = enhanceParsedSyllabus(parsed, 'EXPAND_BROAD');
    expect(expanded.subjects[0]?.name).toBe('Reasoning');
    expect(expanded.stats.generatedSubtopicsCount).toBeGreaterThanOrEqual(8);

    // Seed workspace 1 & workspace 2 topics
    const ws1Topic: DbCanonicalTopicRow = {
      id: 't_ineq',
      title: 'Inequality',
      subject: 'Reasoning',
      yield_marks: 5,
      est_hours: 3,
      mastery_status: 'TODO',
      skipped: 0,
      pdf_uri: null,
      pdf_page: null,
      subtopics_json: '[]',
      subtopics_done_json: '[]',
      priority_order: 1,
    };
    const ws2Topic: DbCanonicalTopicRow = {
      ...ws1Topic,
      id: 't_anat',
      title: 'Cardiovascular Unit',
      subject: 'MSN-I',
    };

    const ineqSubs = expanded.subjects[0].topics[0].subtopics;
    ineqSubs.forEach((st, idx) => {
      upsertLearningSubtopic(db, {
        id: `ws1_sub_${idx}`,
        workspace_id: 'ws_1',
        syllabus_point_id: 't_ineq',
        title: st.title,
        description: '',
        difficulty: st.difficulty,
        priority: st.priority,
        est_mins: st.estMins,
        order_index: idx,
        source_type: st.sourceType,
        original_title: st.originalTitle,
        learning_status: 'NOT_STARTED',
        completion_pct: 0,
        mastery_pct: null,
        practice_target: 15,
        last_studied_at: null,
        notes: '',
        created_at: 100,
        updated_at: 100,
      });
      if (idx === 0) {
        upsertLearningConcept(db, {
          id: 'ws1_con_0',
          workspace_id: 'ws_1',
          subtopic_id: `ws1_sub_${idx}`,
          title: 'Symbol chart',
          description: '',
          est_mins: 10,
          order_index: 0,
          source_type: 'MANUAL',
          original_title: null,
          is_done: 1,
          practice_target: 5,
          accuracy_pct: null,
          notes: '',
          created_at: 100,
          updated_at: 100,
        });
      }
    });

    // Separate workspace 2 subtopic
    upsertLearningSubtopic(db, {
      id: 'ws2_sub_0',
      workspace_id: 'ws_2',
      syllabus_point_id: 't_anat',
      title: 'Heart valves',
      description: '',
      difficulty: 'MEDIUM',
      priority: 'HIGH',
      est_mins: 30,
      order_index: 0,
      source_type: 'IMPORTED',
      original_title: 'Heart valves',
      learning_status: 'NOT_STARTED',
      completion_pct: 0,
      mastery_pct: null,
      practice_target: 10,
      last_studied_at: null,
      notes: '',
      created_at: 100,
      updated_at: 100,
    });

    // Record poor practice accuracy on subtopic 0 -> must flag weak / NEEDS_PRACTICE
    insertPracticeRecord(db, {
      id: 'pr_weak',
      workspace_id: 'ws_1',
      syllabus_point_id: 't_ineq',
      subtopic_id: 'ws1_sub_0',
      concept_id: null,
      source_kind: 'MANUAL',
      deck_id: null,
      questions_attempted: 10,
      correct_answers: 4,
      incorrect_answers: 6,
      time_spent_sec: 480,
      attempted_at: 500,
    });

    const subsWs1 = loadLearningSubtopics(db, 'ws_1');
    const consWs1 = loadLearningConcepts(db, 'ws_1');
    const pracWs1 = loadPracticeRecords(db, 'ws_1');
    expect(loadLearningSubtopics(db, 'ws_2')).toHaveLength(1);
    expect(loadPracticeRecords(db, 'ws_2')).toHaveLength(0);

    const eval0 = evaluateSubtopicState({
      subtopic: subsWs1[0],
      concepts: consWs1,
      practiceRecords: pracWs1,
    });
    expect(eval0.learningStatus).toBe('NEEDS_PRACTICE');
    expect(eval0.needsAttention).toBe(true);

    // Build 30-day adaptive plan preserving a locked task on Day 1
    const locked: DbStudyBlockRow = {
      id: 'blk_locked',
      workspace_id: 'ws_1',
      day_index: 1,
      topic_id: 't_ineq',
      subtopic_id: 'ws1_sub_1',
      task_type: 'CONCEPT_LEARNING',
      title: 'Locked user session',
      subject: 'Reasoning',
      mins: 30,
      status: 'PENDING',
      completed_at: null,
      pushed_from_day: null,
      is_locked: 1,
      is_manual_edit: 1,
    };

    const plan1 = buildAdaptiveStudyPlan({
      workspaceId: 'ws_1',
      canonicalTopics: [ws1Topic, ws2Topic],
      workspaceTopicIds: ['t_ineq'],
      subtopics: subsWs1,
      concepts: consWs1,
      practiceRecords: pracWs1,
      existingBlocks: [locked],
      startDay: 1,
      targetDays: 30,
      dailyMinsBudget: 90,
      mode: 'GENERATE',
      nowMs: 1000,
    });
    expect(plan1.blocks.some((b) => b.id === 'blk_locked')).toBe(true);
    expect(plan1.blocks.some((b) => b.subtopic_id === 'ws1_sub_0' && b.task_type === 'QUESTION_PRACTICE')).toBe(true);

    // Idempotent revision creation on poor accuracy subtopic (shortened interval [1,3,5,10])
    const revs1 = buildSubtopicRevisionBlocks({
      workspaceId: 'ws_1',
      topicId: 't_ineq',
      subtopicId: 'ws1_sub_0',
      subject: 'Reasoning',
      title: subsWs1[0].title,
      completedOnDay: 1,
      accuracyPct: 40,
      existingBlocks: plan1.blocks,
      nowMs: 2000,
    });
    expect(revs1.map((r) => r.day_index)).toEqual([2, 4, 6, 11]);
    const revsDup = buildSubtopicRevisionBlocks({
      workspaceId: 'ws_1',
      topicId: 't_ineq',
      subtopicId: 'ws1_sub_0',
      subject: 'Reasoning',
      title: subsWs1[0].title,
      completedOnDay: 1,
      accuracyPct: 40,
      existingBlocks: [...plan1.blocks, ...revs1],
      nowMs: 3000,
    });
    expect(revsDup).toHaveLength(0);

    // Missed days rebalance respects locked task and never includes ws_2 data
    const plan2 = buildAdaptiveStudyPlan({
      workspaceId: 'ws_1',
      canonicalTopics: [ws1Topic, ws2Topic],
      workspaceTopicIds: ['t_ineq'],
      subtopics: subsWs1,
      concepts: consWs1,
      practiceRecords: pracWs1,
      existingBlocks: [...plan1.blocks, ...revs1],
      startDay: 4,
      targetDays: 20,
      dailyMinsBudget: 90,
      mode: 'REBALANCE_MISSED',
      nowMs: 4000,
    });
    expect(plan2.blocks.some((b) => b.id === 'blk_locked')).toBe(true);
    expect(plan2.blocks.every((b) => b.workspace_id === 'ws_1')).toBe(true);

    // Analytics separates coverage vs mastery
    const analytics = computeIntelligenceAnalytics({
      workspaceId: 'ws_1',
      topics: [ws1Topic],
      workspaceTopicIds: ['t_ineq'],
      subtopics: subsWs1,
      concepts: consWs1,
      practiceRecords: pracWs1,
      blocks: plan2.blocks,
      todayDayIndex: 4,
    });
    // Subtopic 0 has 1/1 concept ticked (completion = 100%) yet 40% accuracy -> completed=1, mastered=0, needsPractice=1!
    expect(analytics.completedSubtopics).toBe(1);
    expect(analytics.masteredSubtopics).toBe(0);
    expect(analytics.needsPracticeSubtopics).toBe(1);
    expect(analytics.overallAccuracyPct).toBe(40);
    expect(analytics.weakSubtopics).toHaveLength(1);
  });
});
