// Pure TypeScript partial-completion & real-life disruption helpers (zero RN / Expo imports).
import type { DbStudyBlockRow } from '../db/repository';

export interface PartialBlockSplitInput {
  block: DbStudyBlockRow;
  /** All subtopics currently scoped to this block (empty/length<=1 = no-subtopic mode). */
  blockPoints: readonly string[];
  /** Subtopics ticked as finished today (used in subtopic mode). */
  finishedPoints: readonly string[];
  /** Optional custom "Stopped at" note for no-subtopic tasks (e.g. "page 22"). */
  stoppedAtNote?: string | null;
  /** Explicit done minutes for no-subtopic mode (falls back to 50% split). */
  doneMinsOverride?: number | null;
  /** Target day_index for the continuation block (defaults to block.day_index + 1). */
  targetDayIndex?: number;
  nowStamp?: number;
}

export interface PartialBlockSplitResult {
  mode: 'SUBTOPICS' | 'TIME_NOTE';
  doneBlock: DbStudyBlockRow;
  continuationBlock: DbStudyBlockRow | null;
  finishedPoints: string[];
  remainingPoints: string[];
}

function stripPartSuffix(title: string): string {
  return title
    .replace(/^Continue:\s*/i, '')
    .replace(/\s*\(Part\s+\d+[^)]*\)\s*$/i, '')
    .replace(/\s*\(\d+\s+left\)\s*$/i, '')
    .trim();
}

/**
 * Splits a block when the user finishes part of it today:
 * - Subtopic mode (2+ points): partitions into finished vs remaining points with proportional minutes.
 * - No-subtopic mode (0-1 points): splits time and attaches optional "Stopped at" note.
 * Never marks unfinished concepts as done; continuation keeps pushed_from_day = original day.
 */
export function buildPartialBlockSplit(
  input: PartialBlockSplitInput,
): PartialBlockSplitResult {
  const { block, blockPoints, finishedPoints, stoppedAtNote, doneMinsOverride } = input;
  const nowStamp = input.nowStamp ?? Date.now();
  const targetDayIndex = Math.max(1, Math.round(input.targetDayIndex ?? block.day_index + 1));
  const baseTitle = stripPartSuffix(block.title) || block.title;
  const safeTotalMins = Math.max(10, Math.round(block.mins));

  // Subtopic mode when block has 2+ concepts to partition
  if (blockPoints.length >= 2) {
    const allowedSet = new Set(blockPoints);
    const doneUnique = Array.from(new Set(finishedPoints.filter((p) => allowedSet.has(p))));
    const doneSet = new Set(doneUnique);
    const remaining = blockPoints.filter((p) => !doneSet.has(p));

    // Edge case: user actually ticked every single remaining concept -> normal DONE, no continuation
    if (remaining.length === 0 && doneUnique.length > 0) {
      const ptsJson = JSON.stringify(doneUnique);
      return {
        mode: 'SUBTOPICS',
        doneBlock: {
          ...block,
          status: 'DONE',
          completed_at: nowStamp,
          points_json: ptsJson,
          target_subtopics_json: ptsJson,
        },
        continuationBlock: null,
        finishedPoints: doneUnique,
        remainingPoints: [],
      };
    }

    const doneCount = Math.max(1, doneUnique.length);
    const rawDoneMins = Math.round((safeTotalMins * doneCount) / blockPoints.length);
    const doneMins = Math.max(5, Math.min(safeTotalMins - 5, rawDoneMins));
    const remMins = Math.max(5, safeTotalMins - doneMins);

    const donePtsJson = doneUnique.length > 0 ? JSON.stringify(doneUnique) : block.points_json ?? null;
    const remPtsJson = JSON.stringify(remaining);

    return {
      mode: 'SUBTOPICS',
      doneBlock: {
        ...block,
        title: `${baseTitle} (Part 1 · ${doneUnique.length}/${blockPoints.length})`,
        mins: doneMins,
        status: 'DONE',
        completed_at: nowStamp,
        points_json: donePtsJson,
        target_subtopics_json: donePtsJson,
      },
      continuationBlock: {
        id: `cont_${block.id}_${nowStamp}`,
        workspace_id: block.workspace_id,
        day_index: targetDayIndex,
        topic_id: block.topic_id,
        title: `Continue: ${baseTitle} (${remaining.length} left)`,
        subject: block.subject,
        mins: remMins,
        status: 'PENDING',
        completed_at: null,
        pushed_from_day: block.pushed_from_day ?? block.day_index,
        class_number: block.class_number ?? null,
        is_custom: block.is_custom ?? 0,
        block_kind: block.block_kind ?? 'STUDY',
        revision_step: block.revision_step ?? null,
        track_kind: block.track_kind ?? 'PRIMARY',
        points_json: remPtsJson,
        target_subtopics_json: remPtsJson,
        plan_id: block.plan_id ?? null,
        sort_order: -1,
      },
      finishedPoints: doneUnique,
      remainingPoints: remaining,
    };
  }

  // No-subtopic / custom task mode: split minutes + optional "Stopped at" note
  const cleanNote = (stoppedAtNote ?? '').trim();
  const fallbackHalf = Math.max(5, Math.round(safeTotalMins / 2));
  const rawDoneMins =
    doneMinsOverride && Number.isFinite(doneMinsOverride)
      ? Math.round(doneMinsOverride)
      : fallbackHalf;
  const doneMins = Math.max(5, Math.min(safeTotalMins - 5, rawDoneMins));
  const remMins = Math.max(5, safeTotalMins - doneMins);

  const noteSuffix = cleanNote ? ` · ${cleanNote}` : '';
  const contTitle = cleanNote
    ? `Continue: ${baseTitle} (from ${cleanNote})`
    : `Continue: ${baseTitle}`;

  return {
    mode: 'TIME_NOTE',
    doneBlock: {
      ...block,
      title: `${baseTitle} (Part 1${noteSuffix})`,
      mins: doneMins,
      status: 'DONE',
      completed_at: nowStamp,
    },
    continuationBlock: {
      id: `cont_${block.id}_${nowStamp}`,
      workspace_id: block.workspace_id,
      day_index: targetDayIndex,
      topic_id: block.topic_id,
      title: contTitle,
      subject: block.subject,
      mins: remMins,
      status: 'PENDING',
      completed_at: null,
      pushed_from_day: block.pushed_from_day ?? block.day_index,
      class_number: block.class_number ?? null,
      is_custom: block.is_custom ?? 0,
      block_kind: block.block_kind ?? 'STUDY',
      revision_step: block.revision_step ?? null,
      track_kind: block.track_kind ?? 'PRIMARY',
      points_json: block.points_json ?? null,
      target_subtopics_json: block.target_subtopics_json ?? null,
      plan_id: block.plan_id ?? null,
      sort_order: -1,
    },
    finishedPoints: [],
    remainingPoints: [],
  };
}

/**
 * Shifts ONLY PENDING blocks in the given workspace on or after `fromDayIndex` by `deltaDays`.
 * DONE blocks and blocks before `fromDayIndex` are never modified.
 */
export function shiftPendingBlocksByDays(
  blocks: readonly DbStudyBlockRow[],
  workspaceId: string,
  fromDayIndex: number,
  deltaDays: number,
): DbStudyBlockRow[] {
  if (deltaDays === 0) return [...blocks];
  return blocks.map((b) => {
    if (b.workspace_id !== workspaceId) return b;
    if (b.status !== 'PENDING') return b;
    if (b.day_index < fromDayIndex) return b;
    const nextDay = Math.max(1, b.day_index + deltaDays);
    return {
      ...b,
      day_index: nextDay,
      pushed_from_day: b.pushed_from_day ?? b.day_index,
    };
  });
}

/**
 * Deterministic ordering helper so "Make Next" survives restarts cleanly.
 */
export function sortPendingDayBlocks(blocks: readonly DbStudyBlockRow[]): DbStudyBlockRow[] {
  return [...blocks].sort((a, b) => {
    const sa = a.sort_order ?? 0;
    const sb = b.sort_order ?? 0;
    if (sa !== sb) return sa - sb;
    return 0;
  });
}
