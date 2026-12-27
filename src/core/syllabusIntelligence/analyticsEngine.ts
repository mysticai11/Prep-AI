// Pure TypeScript Coverage vs Mastery Analytics Engine (zero RN / Expo imports).
// Zero fake defaults: returns null when no real attempts or study logs exist.
import type { DbCanonicalTopicRow, DbStudyBlockRow } from '../../db/repository';
import { computeTopicProgress } from '../trustAudit';
import { computeAccuracyPct, evaluateSubtopicState } from './masteryEngine';
import type {
  DbLearningConceptRow,
  DbLearningSubtopicRow,
  DbPracticeRecordRow,
  MasteryThresholds,
} from './types';

export interface WeakSubtopicStat {
  subtopicId: string;
  topicId: string;
  topicTitle: string;
  subtopicTitle: string;
  attempted: number;
  correct: number;
  accuracyPct: number | null;
}

export interface SyllabusIntelligenceAnalytics {
  // Coverage (separate from mastery!)
  totalPoints: number;
  completedPoints: number;
  totalSubtopics: number;
  completedSubtopics: number;
  totalConcepts: number;
  completedConcepts: number;
  coveragePct: number | null;

  // Mastery
  masteredSubtopics: number;
  needsPracticeSubtopics: number;
  learningSubtopics: number;
  revisionDueCount: number;
  weakSubtopics: WeakSubtopicStat[];
  strongSubtopicsCount: number;

  // Practice performance (null when no real records exist!)
  totalQuestionsAttempted: number;
  totalCorrect: number;
  totalIncorrect: number;
  overallAccuracyPct: number | null;
  avgSecPerQuestion: number | null;

  // Study consistency
  estimatedMinsPlanned: number;
  actualMinsLogged: number | null;
  completedSessions: number;
  missedSessions: number;
}

export function computeIntelligenceAnalytics(params: {
  workspaceId: string;
  topics: DbCanonicalTopicRow[];
  workspaceTopicIds: string[];
  subtopics: DbLearningSubtopicRow[];
  concepts: DbLearningConceptRow[];
  practiceRecords: DbPracticeRecordRow[];
  blocks: DbStudyBlockRow[];
  todayDayIndex: number;
  thresholds?: MasteryThresholds;
}): SyllabusIntelligenceAnalytics {
  const {
    workspaceId,
    topics,
    workspaceTopicIds,
    subtopics,
    concepts,
    practiceRecords,
    blocks,
    todayDayIndex,
    thresholds,
  } = params;

  const linkedSet = new Set(workspaceTopicIds);
  const wsTopics = topics.filter((t) => linkedSet.has(t.id) && t.skipped !== 1);
  const topicById = new Map(wsTopics.map((t) => [t.id, t]));
  const wsSubs = subtopics.filter((s) => s.workspace_id === workspaceId);
  const subIdSet = new Set(wsSubs.map((s) => s.id));
  const wsConcepts = concepts.filter(
    (c) => c.workspace_id === workspaceId && subIdSet.has(c.subtopic_id),
  );
  const wsPractice = practiceRecords.filter((p) => p.workspace_id === workspaceId);
  const wsBlocks = blocks.filter((b) => b.workspace_id === workspaceId);

  const completedPoints = wsTopics.filter((t) => computeTopicProgress(t).isStrictlyDone).length;
  let completedSubtopics = 0;
  let masteredSubtopics = 0;
  let needsPracticeSubtopics = 0;
  let learningSubtopics = 0;
  let strongSubtopicsCount = 0;
  const weakSubtopics: WeakSubtopicStat[] = [];

  for (const s of wsSubs) {
    const ev = evaluateSubtopicState({
      subtopic: s,
      concepts: wsConcepts,
      practiceRecords: wsPractice,
      thresholds,
    });
    if (ev.completionPct >= 100) completedSubtopics++;
    if (ev.learningStatus === 'MASTERED') masteredSubtopics++;
    else if (ev.learningStatus === 'NEEDS_PRACTICE') needsPracticeSubtopics++;
    else if (ev.learningStatus === 'LEARNING') learningSubtopics++;

    if (ev.masteryBand === 'STRONG' || ev.masteryBand === 'HIGH_CONFIDENCE') {
      strongSubtopicsCount++;
    }
    if (ev.needsAttention) {
      weakSubtopics.push({
        subtopicId: s.id,
        topicId: s.syllabus_point_id,
        topicTitle: topicById.get(s.syllabus_point_id)?.title ?? 'Topic',
        subtopicTitle: s.title,
        attempted: ev.attemptedCount,
        correct: ev.correctCount,
        accuracyPct: ev.accuracyPct,
      });
    }
  }
  weakSubtopics.sort((a, b) => (a.accuracyPct ?? 0) - (b.accuracyPct ?? 0));

  const completedConcepts = wsConcepts.filter((c) => c.is_done === 1).length;
  const coveragePct =
    wsSubs.length > 0
      ? Math.round((completedSubtopics / wsSubs.length) * 100)
      : wsTopics.length > 0
        ? Math.round((completedPoints / wsTopics.length) * 100)
        : null;

  const totalQuestionsAttempted = wsPractice.reduce(
    (sum, p) => sum + Math.max(0, p.questions_attempted),
    0,
  );
  const totalCorrect = wsPractice.reduce((sum, p) => sum + Math.max(0, p.correct_answers), 0);
  const totalIncorrect = wsPractice.reduce((sum, p) => sum + Math.max(0, p.incorrect_answers), 0);
  const totalSec = wsPractice.reduce((sum, p) => sum + Math.max(0, p.time_spent_sec), 0);

  const overallAccuracyPct = computeAccuracyPct(totalCorrect, totalQuestionsAttempted);
  const avgSecPerQuestion =
    totalQuestionsAttempted > 0 && totalSec > 0
      ? Number((totalSec / totalQuestionsAttempted).toFixed(1))
      : null;

  const revisionDueCount = wsBlocks.filter(
    (b) =>
      b.status === 'PENDING' &&
      b.block_kind === 'REVISION' &&
      b.day_index <= Math.max(1, todayDayIndex),
  ).length;

  const estimatedMinsPlanned = wsBlocks.reduce((sum, b) => sum + Math.max(0, b.mins), 0);
  const actualRows = wsBlocks.filter((b) => typeof b.actual_mins === 'number' && b.actual_mins > 0);
  const actualMinsLogged =
    actualRows.length > 0
      ? actualRows.reduce((sum, b) => sum + (b.actual_mins ?? 0), 0)
      : null;
  const completedSessions = wsBlocks.filter((b) => b.status === 'DONE').length;
  const missedSessions = wsBlocks.filter(
    (b) => b.status === 'PENDING' && b.day_index < Math.max(1, todayDayIndex),
  ).length;

  return {
    totalPoints: wsTopics.length,
    completedPoints,
    totalSubtopics: wsSubs.length,
    completedSubtopics,
    totalConcepts: wsConcepts.length,
    completedConcepts,
    coveragePct,
    masteredSubtopics,
    needsPracticeSubtopics,
    learningSubtopics,
    revisionDueCount,
    weakSubtopics,
    strongSubtopicsCount,
    totalQuestionsAttempted,
    totalCorrect,
    totalIncorrect,
    overallAccuracyPct,
    avgSecPerQuestion,
    estimatedMinsPlanned,
    actualMinsLogged,
    completedSessions,
    missedSessions,
  };
}
