// Pure TypeScript mastery & completion engine (zero RN / Expo imports).
// Strictly separates Completion (tasks ticked) from Mastery (evidence from practice/assessments).
import {
  DEFAULT_MASTERY_THRESHOLDS,
  type DbLearningConceptRow,
  type DbLearningSubtopicRow,
  type DbPracticeRecordRow,
  type LearningStatus,
  type MasteryBand,
  type MasteryThresholds,
} from './types';

export function normalizeMasteryThresholds(
  raw?: Partial<MasteryThresholds> | null,
): MasteryThresholds {
  const needsPracticeMax = clampInt(
    raw?.needsPracticeMax ?? DEFAULT_MASTERY_THRESHOLDS.needsPracticeMax,
    30,
    85,
  );
  const developingMax = clampInt(
    raw?.developingMax ?? DEFAULT_MASTERY_THRESHOLDS.developingMax,
    needsPracticeMax + 5,
    95,
  );
  const strongMax = clampInt(
    raw?.strongMax ?? DEFAULT_MASTERY_THRESHOLDS.strongMax,
    developingMax + 1,
    100,
  );
  const masteryMinAttempts = clampInt(
    raw?.masteryMinAttempts ?? DEFAULT_MASTERY_THRESHOLDS.masteryMinAttempts,
    1,
    100,
  );
  const masteryAccuracyMin = clampInt(
    raw?.masteryAccuracyMin ?? DEFAULT_MASTERY_THRESHOLDS.masteryAccuracyMin,
    50,
    100,
  );
  return {
    needsPracticeMax,
    developingMax,
    strongMax,
    masteryMinAttempts,
    masteryAccuracyMin,
  };
}

export function parseMasteryThresholdsJson(raw?: string | null): MasteryThresholds {
  if (!raw) return DEFAULT_MASTERY_THRESHOLDS;
  try {
    return normalizeMasteryThresholds(JSON.parse(raw) as Partial<MasteryThresholds>);
  } catch {
    return DEFAULT_MASTERY_THRESHOLDS;
  }
}

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function computeAccuracyPct(
  correct: number,
  attempted: number,
): number | null {
  if (!Number.isFinite(attempted) || attempted <= 0) return null;
  const safeCorrect = Math.max(0, Math.min(attempted, correct));
  return Number(((safeCorrect / attempted) * 100).toFixed(1));
}

export function classifyMasteryBand(
  accuracyPct: number | null,
  thresholds: MasteryThresholds = DEFAULT_MASTERY_THRESHOLDS,
): MasteryBand {
  if (accuracyPct === null || !Number.isFinite(accuracyPct)) return 'UNASSESSED';
  if (accuracyPct < thresholds.needsPracticeMax) return 'NEEDS_PRACTICE';
  if (accuracyPct < thresholds.developingMax) return 'DEVELOPING';
  if (accuracyPct < thresholds.strongMax) return 'STRONG';
  return 'HIGH_CONFIDENCE';
}

export function bandLabel(band: MasteryBand): string {
  switch (band) {
    case 'NEEDS_PRACTICE':
      return 'Needs practice';
    case 'DEVELOPING':
      return 'Developing';
    case 'STRONG':
      return 'Strong';
    case 'HIGH_CONFIDENCE':
      return 'High confidence';
    default:
      return 'Not assessed';
  }
}

export function learningStatusLabel(status: LearningStatus): string {
  switch (status) {
    case 'LEARNING':
      return 'Learning';
    case 'NEEDS_PRACTICE':
      return 'Needs practice';
    case 'MASTERED':
      return 'Mastered';
    default:
      return 'Not started';
  }
}

/**
 * Evaluates a subtopic's learning status & mastery honestly:
 * - Completing tasks alone NEVER yields MASTERED.
 * - MASTERED requires completion >= 100 AND practice attempts >= minAttempts AND accuracy >= masteryAccuracyMin.
 * - Low accuracy downgrades a previously MASTERED subtopic back to NEEDS_PRACTICE.
 */
export function evaluateSubtopicState(params: {
  subtopic: DbLearningSubtopicRow;
  concepts: DbLearningConceptRow[];
  practiceRecords: DbPracticeRecordRow[];
  thresholds?: MasteryThresholds;
}): {
  completionPct: number;
  attemptedCount: number;
  correctCount: number;
  accuracyPct: number | null;
  masteryBand: MasteryBand;
  learningStatus: LearningStatus;
  needsAttention: boolean;
} {
  const { subtopic, concepts, practiceRecords } = params;
  const th = normalizeMasteryThresholds(params.thresholds);

  const subConcepts = concepts.filter((c) => c.subtopic_id === subtopic.id);
  const completionPct =
    subConcepts.length > 0
      ? Math.round(
          (subConcepts.filter((c) => c.is_done === 1).length / subConcepts.length) * 100,
        )
      : Math.max(0, Math.min(100, Math.round(subtopic.completion_pct)));

  const linkedPractice = practiceRecords.filter((p) => p.subtopic_id === subtopic.id);
  const attemptedCount = linkedPractice.reduce((s, p) => s + Math.max(0, p.questions_attempted), 0);
  const correctCount = linkedPractice.reduce((s, p) => s + Math.max(0, p.correct_answers), 0);
  const accuracyPct = computeAccuracyPct(correctCount, attemptedCount);

  // Recent accuracy (latest 3 attempts) catches forgetting / repeated mistakes even after older wins.
  const recent = [...linkedPractice]
    .sort((a, b) => b.attempted_at - a.attempted_at)
    .slice(0, 3);
  const recentAttempted = recent.reduce((s, p) => s + Math.max(0, p.questions_attempted), 0);
  const recentCorrect = recent.reduce((s, p) => s + Math.max(0, p.correct_answers), 0);
  const recentAcc = recentAttempted >= 3 ? computeAccuracyPct(recentCorrect, recentAttempted) : accuracyPct;
  const effectiveAcc = recentAcc ?? accuracyPct;

  const masteryBand = classifyMasteryBand(effectiveAcc, th);

  let learningStatus: LearningStatus = 'NOT_STARTED';
  if (effectiveAcc !== null && effectiveAcc < th.needsPracticeMax && attemptedCount > 0) {
    learningStatus = 'NEEDS_PRACTICE';
  } else if (
    completionPct >= 100 &&
    attemptedCount >= th.masteryMinAttempts &&
    effectiveAcc !== null &&
    effectiveAcc >= th.masteryAccuracyMin
  ) {
    learningStatus = 'MASTERED';
  } else if (
    completionPct >= 100 &&
    attemptedCount > 0 &&
    effectiveAcc !== null &&
    effectiveAcc < th.masteryAccuracyMin
  ) {
    learningStatus = 'NEEDS_PRACTICE';
  } else if (completionPct > 0 || attemptedCount > 0 || subtopic.last_studied_at !== null) {
    learningStatus = 'LEARNING';
  } else {
    learningStatus = 'NOT_STARTED';
  }

  const needsAttention =
    learningStatus === 'NEEDS_PRACTICE' ||
    (effectiveAcc !== null && effectiveAcc < th.needsPracticeMax);

  return {
    completionPct,
    attemptedCount,
    correctCount,
    accuracyPct: effectiveAcc,
    masteryBand,
    learningStatus,
    needsAttention,
  };
}

export interface TopicBreakdownRollup {
  subtopicsTotal: number;
  subtopicsCompleted: number;
  subtopicsMastered: number;
  subtopicsNeedsPractice: number;
  conceptsTotal: number;
  conceptsCompleted: number;
  completionPct: number | null;
  masteryPct: number | null;
  attemptedCount: number;
  correctCount: number;
  accuracyPct: number | null;
  status: LearningStatus;
  band: MasteryBand;
}

/**
 * Rolls up separate completion, subtopic progress, concept progress, and mastery for a syllabus point.
 */
export function rollupTopicBreakdown(params: {
  syllabusPointId: string;
  subtopics: DbLearningSubtopicRow[];
  concepts: DbLearningConceptRow[];
  practiceRecords: DbPracticeRecordRow[];
  thresholds?: MasteryThresholds;
}): TopicBreakdownRollup {
  const th = normalizeMasteryThresholds(params.thresholds);
  const subs = params.subtopics.filter((s) => s.syllabus_point_id === params.syllabusPointId);
  const subIdSet = new Set(subs.map((s) => s.id));
  const cons = params.concepts.filter((c) => subIdSet.has(c.subtopic_id));

  // Include direct topic-level practice records as well as subtopic records.
  const topicPractice = params.practiceRecords.filter(
    (p) =>
      p.syllabus_point_id === params.syllabusPointId ||
      (p.subtopic_id !== null && subIdSet.has(p.subtopic_id)),
  );
  const attemptedCount = topicPractice.reduce((s, p) => s + Math.max(0, p.questions_attempted), 0);
  const correctCount = topicPractice.reduce((s, p) => s + Math.max(0, p.correct_answers), 0);
  const accuracyPct = computeAccuracyPct(correctCount, attemptedCount);

  if (subs.length === 0) {
    const band = classifyMasteryBand(accuracyPct, th);
    return {
      subtopicsTotal: 0,
      subtopicsCompleted: 0,
      subtopicsMastered: 0,
      subtopicsNeedsPractice: 0,
      conceptsTotal: 0,
      conceptsCompleted: 0,
      completionPct: null,
      masteryPct: accuracyPct,
      attemptedCount,
      correctCount,
      accuracyPct,
      status:
        accuracyPct !== null && accuracyPct < th.needsPracticeMax
          ? 'NEEDS_PRACTICE'
          : attemptedCount > 0
            ? 'LEARNING'
            : 'NOT_STARTED',
      band,
    };
  }

  let completed = 0;
  let mastered = 0;
  let needsPractice = 0;
  let completionSum = 0;
  let learningAny = false;

  for (const s of subs) {
    const ev = evaluateSubtopicState({
      subtopic: s,
      concepts: cons,
      practiceRecords: params.practiceRecords,
      thresholds: th,
    });
    completionSum += ev.completionPct;
    if (ev.completionPct >= 100) completed++;
    if (ev.learningStatus === 'MASTERED') mastered++;
    if (ev.learningStatus === 'NEEDS_PRACTICE') needsPractice++;
    if (ev.learningStatus === 'LEARNING') learningAny = true;
  }

  const completionPct = Math.round(completionSum / subs.length);
  const status: LearningStatus =
    needsPractice > 0
      ? 'NEEDS_PRACTICE'
      : mastered === subs.length
        ? 'MASTERED'
        : completed > 0 || learningAny
          ? 'LEARNING'
          : 'NOT_STARTED';

  return {
    subtopicsTotal: subs.length,
    subtopicsCompleted: completed,
    subtopicsMastered: mastered,
    subtopicsNeedsPractice: needsPractice,
    conceptsTotal: cons.length,
    conceptsCompleted: cons.filter((c) => c.is_done === 1).length,
    completionPct,
    masteryPct: accuracyPct,
    attemptedCount,
    correctCount,
    accuracyPct,
    status,
    band: classifyMasteryBand(accuracyPct, th),
  };
}
