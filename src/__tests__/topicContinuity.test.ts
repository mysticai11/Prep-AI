import { describe, expect, it } from 'vitest';
import {
  applyTopicWrapChoice,
  buildPartCoverageSuggestion,
  computeTopicPartCount,
  detectFinalPartInfo,
  formatPartTitle,
  matchCoveredSubtopicsFromInput,
  parsePartTag,
  stripPartSuffix,
} from '../core/topicContinuity';
import { buildMultiSubjectSchedule } from '../core/syllabusImport/spreadScheduler';
import { compileHybridTriExamPlan, compileIntelligentPlan } from '../core/onboarding/intelligentSpreader';
import { buildAdaptiveStudyPlan } from '../core/syllabusIntelligence/adaptivePlanner';
import type { DbCanonicalTopicRow, DbStudyBlockRow } from '../db/repository';

function makeBlock(over: Partial<DbStudyBlockRow> = {}): DbStudyBlockRow {
  return {
    id: over.id ?? 'b1',
    workspace_id: over.workspace_id ?? 'ws_1',
    day_index: over.day_index ?? 1,
    topic_id: over.topic_id ?? 't_syll',
    title: over.title ?? 'Syllogism · Part 3/3',
    subject: over.subject ?? 'Reasoning',
    mins: over.mins ?? 45,
    status: over.status ?? 'PENDING',
    completed_at: over.completed_at ?? null,
    pushed_from_day: over.pushed_from_day ?? null,
    block_kind: over.block_kind ?? 'STUDY',
    is_locked: over.is_locked ?? 0,
    is_custom: over.is_custom ?? 0,
  };
}

function makeTopic(id: string, subject: string, title: string, estHours: number): DbCanonicalTopicRow {
  return {
    id,
    title,
    subject,
    yield_marks: 5,
    est_hours: estHours,
    mastery_status: 'TODO',
    skipped: 0,
    pdf_uri: null,
    pdf_page: null,
    subtopics_json: '["A","B","C"]',
    subtopics_done_json: '[]',
    priority_order: 1,
  };
}

describe('Topic Continuity & Lecture-Friendly Part-Wise Engine', () => {
  it('computes realistic part counts and formats clean part titles', () => {
    expect(computeTopicPartCount(0.5, 50)).toBe(1);
    expect(computeTopicPartCount(2, 50)).toBeGreaterThanOrEqual(2);
    expect(computeTopicPartCount(3, 50)).toBeGreaterThanOrEqual(3);
    expect(computeTopicPartCount(10, 50)).toBe(5);

    expect(formatPartTitle('Syllogism', 1, 1)).toBe('Syllogism');
    expect(formatPartTitle('Syllogism', 2, 3)).toBe('Syllogism · Part 2/3');
    expect(stripPartSuffix('Syllogism · Part 2/3')).toBe('Syllogism');
    expect(stripPartSuffix('Syllogism (Part 1/2)')).toBe('Syllogism');
    expect(parsePartTag('Syllogism · Part 3/3')).toEqual({ partNumber: 3, totalParts: 3 });
  });

  it('detects final part accurately and ignores earlier parts and revision blocks', () => {
    const p1 = makeBlock({ id: 'p1', day_index: 1, title: 'Syllogism · Part 1/3' });
    const p2 = makeBlock({ id: 'p2', day_index: 2, title: 'Syllogism · Part 2/3' });
    const p3 = makeBlock({ id: 'p3', day_index: 3, title: 'Syllogism · Part 3/3' });
    const rev = makeBlock({ id: 'r1', day_index: 4, title: 'Mixed Practice: Syllogism', block_kind: 'REVISION' });

    expect(detectFinalPartInfo(p1, [p1, p2, p3]).isFinalPart).toBe(false);
    expect(detectFinalPartInfo(p2, [p1, p2, p3]).isFinalPart).toBe(false);
    expect(detectFinalPartInfo(p3, [p1, p2, p3]).isFinalPart).toBe(true);
    expect(detectFinalPartInfo(rev, [p1, p2, p3, rev]).isFinalPart).toBe(false);
  });

  it('applies MIXED_PRACTICE and EXTRA_DAY without colliding with later topics or touching DONE/locked/other subjects', () => {
    const doneP3 = makeBlock({ id: 'p3', day_index: 3, title: 'Syllogism · Part 3/3', status: 'DONE' });
    const nextReasoning = makeBlock({ id: 'cd1', day_index: 4, topic_id: 't_cd', title: 'Coding-Decoding · Part 1/2', subject: 'Reasoning' });
    const lockedReasoning = makeBlock({ id: 'lk1', day_index: 5, topic_id: 't_bl', title: 'Blood Relations', subject: 'Reasoning', is_locked: 1 });
    const mathsBlock = makeBlock({ id: 'm1', day_index: 4, topic_id: 't_pct', title: 'Percentage', subject: 'Maths' });

    const mixRes = applyTopicWrapChoice({
      choice: 'MIXED_PRACTICE',
      block: doneP3,
      allBlocks: [doneP3, nextReasoning, lockedReasoning, mathsBlock],
      nowMs: 100,
    });
    expect(mixRes.find((b) => b.title === 'Mixed Practice: Syllogism')?.day_index).toBe(4);
    expect(mixRes.find((b) => b.id === 'cd1')?.day_index).toBe(5);
    expect(mixRes.find((b) => b.id === 'lk1')?.day_index).toBe(5);
    expect(mixRes.find((b) => b.id === 'm1')?.day_index).toBe(4);

    const extraRes = applyTopicWrapChoice({
      choice: 'EXTRA_DAY',
      block: doneP3,
      allBlocks: [doneP3, nextReasoning, mathsBlock],
      nowMs: 200,
    });
    expect(extraRes.find((b) => b.title === 'Syllogism · Extra Part')?.day_index).toBe(4);
    expect(extraRes.find((b) => b.id === 'cd1')?.day_index).toBe(5);
    expect(extraRes.find((b) => b.id === 'm1')?.day_index).toBe(4);
  });

  it('spreadScheduler never puts two different topics of the same subject on the same day', () => {
    const t1 = makeTopic('t_syll', 'Reasoning', 'Syllogism', 2.5);
    const t2 = makeTopic('t_cd', 'Reasoning', 'Coding-Decoding', 2.0);
    const t3 = makeTopic('t_pct', 'Maths', 'Percentage', 1.5);
    const res = buildMultiSubjectSchedule({
      workspaceId: 'ws_1',
      subjects: ['Reasoning', 'Maths'],
      canonicalTopics: [t1, t2, t3],
      workspaceTopics: [
        { workspace_id: 'ws_1', topic_id: 't_syll', is_delta: 0, exam_weight: 1 },
        { workspace_id: 'ws_1', topic_id: 't_cd', is_delta: 0, exam_weight: 1 },
        { workspace_id: 'ws_1', topic_id: 't_pct', is_delta: 0, exam_weight: 1 },
      ],
      existingBlocks: [],
      startDay: 1,
      topicsPerDay: 4,
      minsPerTopic: 50,
      includeWeekends: true,
    });

    const byDay = new Map<number, DbStudyBlockRow[]>();
    for (const b of res.blocks) {
      byDay.set(b.day_index, [...(byDay.get(b.day_index) ?? []), b]);
    }
    for (const blocks of byDay.values()) {
      const seenSubjects = new Set<string>();
      for (const b of blocks) {
        expect(seenSubjects.has(b.subject)).toBe(false);
        seenSubjects.add(b.subject);
      }
    }
    // Reasoning runs all Syllogism parts before starting Coding-Decoding
    const reasoningSeq = res.blocks.filter((b) => b.subject === 'Reasoning').map((b) => b.topic_id);
    const firstCd = reasoningSeq.indexOf('t_cd');
    const lastSyll = reasoningSeq.lastIndexOf('t_syll');
    expect(lastSyll).toBeLessThan(firstCd);
  });

  it('compileIntelligentPlan keeps max 1 topic per subject per day', () => {
    const res = compileIntelligentPlan({
      workspaceId: 'ws_1',
      totalDays: 20,
      dailyMinutes: 150,
      topics: [
        { id: 'r1', subject: 'Reasoning', title: 'Syllogism', estHours: 2.5, trackKind: 'PRIMARY' },
        { id: 'r2', subject: 'Reasoning', title: 'Coding-Decoding', estHours: 2, trackKind: 'PRIMARY' },
        { id: 'm1', subject: 'Maths', title: 'Percentage', estHours: 2, trackKind: 'PRIMARY' },
      ],
    });

    const studyByDay = new Map<number, DbStudyBlockRow[]>();
    for (const b of res.blocks) {
      if (b.block_kind !== 'STUDY' || b.subject === 'Mock Test') continue;
      studyByDay.set(b.day_index, [...(studyByDay.get(b.day_index) ?? []), b]);
    }
    for (const blocks of studyByDay.values()) {
      const subs = blocks.map((b) => b.subject);
      expect(new Set(subs).size).toBe(subs.length);
    }
  });

  it('compileHybridTriExamPlan enforces max 1 active topic per subject per day and completes parts before switching', () => {
    const res = compileHybridTriExamPlan({
      workspaceId: 'ws_1',
      lockedExamIds: ['jkbank_ba'],
      todayIso: '2026-12-28',
      totalDays: 14,
      dailyMinutes: 180,
      mathsHeroEnabled: false,
      includeMocks: false,
      topics: [
        { id: 'r1', subject: 'Reasoning', title: 'Syllogism', exams: ['jkbank_ba'], tier: 1, estHours: 3.0, yieldMarks: 5, cognitiveKind: 'ANALYTICAL', subtopics: ['Basic', 'Venn', 'Either-Or'] },
        { id: 'r2', subject: 'Reasoning', title: 'Coding-Decoding', exams: ['jkbank_ba'], tier: 1, estHours: 2.0, yieldMarks: 5, cognitiveKind: 'ANALYTICAL', subtopics: ['Shift', 'Chinese'] },
        { id: 'e1', subject: 'English', title: 'Grammar', exams: ['jkbank_ba'], tier: 1, estHours: 2.0, yieldMarks: 5, cognitiveKind: 'DECLARATIVE', subtopics: ['Tenses', 'Prepositions'] },
      ],
    });

    const studyByDay = new Map<number, DbStudyBlockRow[]>();
    for (const b of res.blocks) {
      if (b.block_kind !== 'STUDY' || !b.topic_id) continue;
      studyByDay.set(b.day_index, [...(studyByDay.get(b.day_index) ?? []), b]);
    }
    for (const blocks of studyByDay.values()) {
      const subs = blocks.map((b) => b.subject);
      expect(new Set(subs).size).toBe(subs.length);
    }
    const reasOrder = res.blocks.filter((b) => b.subject === 'Reasoning' && b.block_kind === 'STUDY').map((b) => b.topic_id);
    if (reasOrder.includes('r2')) {
      expect(reasOrder.lastIndexOf('r1')).toBeLessThan(reasOrder.indexOf('r2'));
    }
  });

  it('buildAdaptiveStudyPlan never puts two different topics of the same subject on the same day', () => {
    const t1 = makeTopic('t_syll', 'Reasoning', 'Syllogism', 2);
    const t2 = makeTopic('t_cd', 'Reasoning', 'Coding-Decoding', 2);
    const res = buildAdaptiveStudyPlan({
      workspaceId: 'ws_1',
      canonicalTopics: [t1, t2],
      workspaceTopicIds: ['t_syll', 't_cd'],
      subtopics: [],
      concepts: [],
      practiceRecords: [],
      existingBlocks: [],
      startDay: 1,
      targetDays: 10,
      dailyMinsBudget: 180,
    });
    const byDay = new Map<number, DbStudyBlockRow[]>();
    for (const b of res.blocks) {
      if (b.block_kind !== 'STUDY') continue;
      byDay.set(b.day_index, [...(byDay.get(b.day_index) ?? []), b]);
    }
    for (const blocks of byDay.values()) {
      const subs = blocks.map((b) => b.subject);
      expect(new Set(subs).size).toBe(subs.length);
    }
  });

  it('matches typed covered subtopics against official syllabus and suggests remaining vs mixed practice', () => {
    const official = [
      'Basic Inequality Rules',
      'Direct Comparison',
      'Coded Inequalities',
      'Either-Or Cases',
      'Conclusion-Based Questions',
    ];
    const match = matchCoveredSubtopicsFromInput('basic rules, coded, teacher special shortcut', official);
    expect(match.matchedOfficial).toContain('Coded Inequalities');
    expect(match.matchedOfficial).toContain('Basic Inequality Rules');
    expect(match.extraCustom).toEqual(['teacher special shortcut']);

    const partial = buildPartCoverageSuggestion(official, match.matchedOfficial);
    expect(partial.allCovered).toBe(false);
    expect(partial.doneCount).toBe(2);
    expect(partial.remaining).toHaveLength(3);
    expect(partial.suggestion).toContain('3 subtopics still left');

    const full = buildPartCoverageSuggestion(official, official);
    expect(full.allCovered).toBe(true);
    expect(full.suggestion).toContain('Mixed Practice');
  });
});
