// Pure TypeScript Revision Engine Adapter (zero RN / Expo imports).
// Extends Kuon's existing D+1 / D+3 / D+7 / D+14 revision framework with optional subtopic links,
// performance-aware interval adjustment, and strict deduplication.
import type { DbStudyBlockRow } from '../../db/repository';
import { DEFAULT_MASTERY_THRESHOLDS, type MasteryThresholds } from './types';

export const STANDARD_REVISION_OFFSETS = [1, 3, 7, 14] as const;

/**
 * Adjusts revision offsets using real practice accuracy without deleting existing history:
 * - Low accuracy (< needsPracticeMax): reinforces early with [1, 3, 5, 10]
 * - High accuracy (>= strongMax): keeps calm spaced checks with [2, 5, 10, 21]
 * - Otherwise / unassessed: standard [1, 3, 7, 14]
 */
export function computeAdaptiveRevisionOffsets(
  accuracyPct: number | null,
  baseOffsets: readonly number[] = STANDARD_REVISION_OFFSETS,
  thresholds: MasteryThresholds = DEFAULT_MASTERY_THRESHOLDS,
): number[] {
  if (accuracyPct === null || !Number.isFinite(accuracyPct)) {
    return [...baseOffsets];
  }
  if (accuracyPct < thresholds.needsPracticeMax) {
    return [1, 3, 5, 10];
  }
  if (accuracyPct >= thresholds.strongMax) {
    return [2, 5, 10, 21];
  }
  return [...baseOffsets];
}

/**
 * Builds idempotent revision blocks for a syllabus point or specific subtopic.
 * Deduplicates strictly on (workspace_id, topic_id, subtopic_id, block_kind='REVISION', revision_step).
 */
export function buildSubtopicRevisionBlocks(params: {
  workspaceId: string;
  topicId: string;
  subtopicId?: string | null;
  subject: string;
  title: string;
  completedOnDay: number;
  accuracyPct: number | null;
  existingBlocks: DbStudyBlockRow[];
  baseOffsets?: readonly number[];
  thresholds?: MasteryThresholds;
  nowMs?: number;
}): DbStudyBlockRow[] {
  const {
    workspaceId,
    topicId,
    subtopicId = null,
    subject,
    title,
    completedOnDay,
    accuracyPct,
    existingBlocks,
    baseOffsets,
    thresholds,
    nowMs = Date.now(),
  } = params;

  const offsets = computeAdaptiveRevisionOffsets(accuracyPct, baseOffsets, thresholds);
  const created: DbStudyBlockRow[] = [];

  offsets.forEach((offset, idx) => {
    const step = idx + 1;
    const exists = existingBlocks.some(
      (b) =>
        b.workspace_id === workspaceId &&
        b.topic_id === topicId &&
        (b.subtopic_id ?? null) === subtopicId &&
        b.block_kind === 'REVISION' &&
        b.revision_step === step,
    );
    if (exists) return;

    const targetDay = Math.max(1, completedOnDay + offset);
    const idTail = subtopicId ? `${subtopicId}_s${step}` : `${topicId}_s${step}`;
    created.push({
      id: `rev_${workspaceId}_${idTail}_${nowMs}`,
      workspace_id: workspaceId,
      day_index: targetDay,
      topic_id: topicId,
      subtopic_id: subtopicId,
      concept_id: null,
      task_type: 'REVISION',
      title: `Review (D+${offset}): ${title}`,
      subject,
      mins: accuracyPct !== null && accuracyPct < 70 ? 25 : 15,
      status: 'PENDING',
      completed_at: null,
      pushed_from_day: completedOnDay,
      class_number: null,
      is_custom: 0,
      block_kind: 'REVISION',
      revision_step: step,
      is_locked: 0,
      is_manual_edit: 0,
      actual_mins: null,
    });
  });

  return created;
}
