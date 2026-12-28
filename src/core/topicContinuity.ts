// Pure TypeScript Topic Continuity & Lecture-Friendly Part-Wise Engine (zero RN / Expo imports).
// Enforces max 1 active topic per subject per day with flexible Part 1/N..Part N/N progression
// and a clean final-part wrap choice (Mixed Practice tomorrow vs Add 1 extra day).
import type { DbStudyBlockRow } from '../db/repository';

export type TopicWrapChoice = 'MIXED_PRACTICE' | 'EXTRA_DAY';

export interface FinalPartInfo {
  isFinalPart: boolean;
  topicTitle: string;
  partNumber: number;
  totalParts: number;
}

/**
 * Computes flexible lecture-friendly part count (1..5) from estimated hours and daily subject minutes.
 * Example: at ~45–60 min/day per subject:
 *  - < 1.2h -> 1 part
 *  - 1.2..2.4h -> 2 parts
 *  - 2.5..3.8h -> 3 parts
 *  - 3.9..5.5h -> 4 parts
 *  - > 5.5h -> 5 parts
 */
export function computeTopicPartCount(
  estHours?: number | null,
  dailySubjectMins = 50,
): number {
  const safeHours =
    typeof estHours === 'number' && Number.isFinite(estHours) && estHours > 0
      ? estHours
      : 1;
  const safeDailyHours = Math.max(0.5, Math.min(3, dailySubjectMins / 60));
  // 1-hour topics stay 1 clean day; 1.5–2.2h -> 2 parts, 2.5–3.3h -> 3 parts, capped at 5
  const rawParts = Math.ceil(safeHours / (safeDailyHours * 1.35));
  return Math.max(1, Math.min(5, rawParts));
}

/**
 * Strips any existing "· Part k/N", "(Part k/N)", or "· Extra Part" suffix to recover base topic title.
 */
export function stripPartSuffix(title: string): string {
  return title
    .replace(/\s*[·\-–—]\s*(?:Part\s+\d+(?:\/\d+)?|Extra\s+Part)\s*$/i, '')
    .replace(/\s*\(\s*Part\s+\d+(?:\/\d+)?\s*\)\s*$/i, '')
    .trim();
}

/**
 * Formats a clean lecture-friendly part title:
 * - 1 part -> "Syllogism"
 * - N parts -> "Syllogism · Part 1/3"
 */
export function formatPartTitle(
  topicTitle: string,
  partNumber: number,
  totalParts: number,
): string {
  const base = stripPartSuffix(topicTitle);
  if (totalParts <= 1) return base;
  return `${base} · Part ${partNumber}/${totalParts}`;
}

/**
 * Parses explicit "Part k/N" suffix if present in a block title.
 */
export function parsePartTag(title: string): { partNumber: number; totalParts: number } | null {
  const m = title.match(/(?:·|\()\s*Part\s+(\d+)\s*\/\s*(\d+)\s*\)?\s*$/i);
  if (!m) return null;
  const partNumber = Number(m[1]);
  const totalParts = Number(m[2]);
  if (!Number.isFinite(partNumber) || !Number.isFinite(totalParts) || totalParts < 2) {
    return null;
  }
  return { partNumber, totalParts };
}

/**
 * Detects whether ticking `block` finishes the last planned part of a study topic.
 * Never fires for REVISION/Mixed Practice blocks or single-part blocks.
 */
export function detectFinalPartInfo(
  block: DbStudyBlockRow,
  allBlocks: readonly DbStudyBlockRow[],
): FinalPartInfo {
  const baseTitle = stripPartSuffix(block.title);
  if (
    block.block_kind === 'REVISION' ||
    /^Mixed\s+Practice:/i.test(block.title) ||
    block.status === 'DONE'
  ) {
    return { isFinalPart: false, topicTitle: baseTitle, partNumber: 1, totalParts: 1 };
  }

  // Case 1: Explicit "· Part k/N" or "(Part k/N)" title tag
  const tag = parsePartTag(block.title);
  if (tag) {
    const hasPendingLaterPart =
      block.topic_id !== null &&
      allBlocks.some(
        (b) =>
          b.id !== block.id &&
          b.workspace_id === block.workspace_id &&
          b.topic_id === block.topic_id &&
          (b.block_kind ?? 'STUDY') === 'STUDY' &&
          b.status === 'PENDING' &&
          b.day_index > block.day_index,
      );
    const isExtraPart = /·\s*Extra\s+Part\s*$/i.test(block.title);
    const isFinal =
      !isExtraPart && tag.partNumber >= tag.totalParts && !hasPendingLaterPart;
    return {
      isFinalPart: isFinal,
      topicTitle: baseTitle,
      partNumber: tag.partNumber,
      totalParts: tag.totalParts,
    };
  }

  // Case 2: Extra Part -> ask again when ticked so user can finally move to Mixed Practice
  if (/·\s*Extra\s+Part\s*$/i.test(block.title)) {
    return {
      isFinalPart: true,
      topicTitle: baseTitle,
      partNumber: 2,
      totalParts: 2,
    };
  }

  // Case 3: Multiple study blocks sharing the same topic_id
  if (block.topic_id) {
    const siblings = allBlocks
      .filter(
        (b) =>
          b.workspace_id === block.workspace_id &&
          b.topic_id === block.topic_id &&
          (b.block_kind ?? 'STUDY') === 'STUDY',
      )
      .sort((a, b) => a.day_index - b.day_index);
    if (siblings.length >= 2) {
      const idx = siblings.findIndex((b) => b.id === block.id);
      const isLast = idx === siblings.length - 1;
      const anyOtherPendingLater = siblings.some(
        (b) => b.id !== block.id && b.status === 'PENDING' && b.day_index > block.day_index,
      );
      return {
        isFinalPart: isLast && !anyOtherPendingLater,
        topicTitle: baseTitle,
        partNumber: Math.max(1, idx + 1),
        totalParts: siblings.length,
      };
    }
  }

  return { isFinalPart: false, topicTitle: baseTitle, partNumber: 1, totalParts: 1 };
}

/**
 * Applies the user's final-part check-in choice cleanly without collisions:
 * - MIXED_PRACTICE: adds "Mixed Practice: <Topic>" on day + 1
 * - EXTRA_DAY: adds "<Topic> · Extra Part" on day + 1
 * Shifts future PENDING unlocked STUDY blocks of the SAME SUBJECT at >= day + 1 forward by +1 day
 * so two different topics of the same subject never collide on the same day.
 * Never touches DONE blocks, locked blocks, custom blocks, or other subjects.
 */
export function applyTopicWrapChoice(params: {
  choice: TopicWrapChoice;
  block: DbStudyBlockRow;
  allBlocks: readonly DbStudyBlockRow[];
  nowMs?: number;
}): DbStudyBlockRow[] {
  const { choice, block, allBlocks, nowMs = Date.now() } = params;
  const targetDay = block.day_index + 1;
  const baseTitle = stripPartSuffix(block.title);
  const subjectKey = block.subject.trim().toLowerCase();

  const shifted = allBlocks.map((b) => {
    if (b.workspace_id !== block.workspace_id) return b;
    if (b.status !== 'PENDING') return b;
    if ((b.is_locked ?? 0) === 1 || (b.is_custom ?? 0) === 1) return b;
    if ((b.block_kind ?? 'STUDY') !== 'STUDY') return b;
    if (b.subject.trim().toLowerCase() !== subjectKey) return b;
    if (b.day_index < targetDay) return b;
    return {
      ...b,
      day_index: b.day_index + 1,
      pushed_from_day: b.pushed_from_day ?? b.day_index,
    };
  });

  const newBlock: DbStudyBlockRow =
    choice === 'MIXED_PRACTICE'
      ? {
          id: `mix_${block.workspace_id}_d${targetDay}_${nowMs}`,
          workspace_id: block.workspace_id,
          day_index: targetDay,
          topic_id: block.topic_id,
          subtopic_id: null,
          concept_id: null,
          task_type: 'QUESTION_PRACTICE',
          title: `Mixed Practice: ${baseTitle}`,
          subject: block.subject,
          mins: Math.min(60, Math.max(30, block.mins)),
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: block.day_index,
          class_number: null,
          is_custom: 0,
          block_kind: 'REVISION',
          revision_step: null,
          track_kind: block.track_kind ?? 'PRIMARY',
          is_locked: 0,
          is_manual_edit: 1,
          actual_mins: null,
        }
      : {
          id: `ext_${block.workspace_id}_d${targetDay}_${nowMs}`,
          workspace_id: block.workspace_id,
          day_index: targetDay,
          topic_id: block.topic_id,
          subtopic_id: null,
          concept_id: null,
          task_type: 'CONCEPT_LEARNING',
          title: `${baseTitle} · Extra Part`,
          subject: block.subject,
          mins: Math.min(60, Math.max(30, block.mins)),
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: block.day_index,
          class_number: null,
          is_custom: 0,
          block_kind: 'STUDY',
          revision_step: null,
          track_kind: block.track_kind ?? 'PRIMARY',
          points_json: block.points_json ?? block.target_subtopics_json ?? null,
          target_subtopics_json: block.target_subtopics_json ?? block.points_json ?? null,
          is_locked: 0,
          is_manual_edit: 1,
          actual_mins: null,
        };

  return [...shifted, newBlock].sort(
    (a, b) => a.day_index - b.day_index || (a.sort_order ?? 999) - (b.sort_order ?? 999),
  );
}

/**
 * Returns an honest warning when a locked same-subject block already occupies `day + 1`
 * so the user is never silently surprised by two same-subject blocks on one day.
 */
export function detectWrapDayConflict(
  block: DbStudyBlockRow,
  allBlocks: readonly DbStudyBlockRow[],
): string | null {
  const targetDay = block.day_index + 1;
  const subjectKey = block.subject.trim().toLowerCase();
  const conflict = allBlocks.find(
    (b) =>
      b.workspace_id === block.workspace_id &&
      b.day_index === targetDay &&
      b.status === 'PENDING' &&
      (b.block_kind ?? 'STUDY') === 'STUDY' &&
      ((b.is_locked ?? 0) === 1 || (b.is_custom ?? 0) === 1) &&
      b.subject.trim().toLowerCase() === subjectKey,
  );
  if (!conflict) return null;
  return `Note: Day ${targetDay} already has a locked ${block.subject} block ("${conflict.title}").`;
}

export interface SubtopicMatchResult {
  matchedOfficial: string[];
  extraCustom: string[];
}

function normSubText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9&]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Matches free-text covered notes (comma, semicolon, or newline separated)
 * against a topic's official/existing syllabus subtopics cleanly.
 * - Matches exact normalized text, substring containment (len >= 4), or >= 60% token overlap.
 * - Preserves unmatched entries as `extraCustom` so lecture-only concepts are never dropped.
 */
export function matchCoveredSubtopicsFromInput(
  rawInput: string,
  officialSubtopics: readonly string[],
): SubtopicMatchResult {
  const entries = rawInput
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
  if (entries.length === 0) {
    return { matchedOfficial: [], extraCustom: [] };
  }

  const matchedSet = new Set<string>();
  const extraCustom: string[] = [];

  for (const entry of entries) {
    const nEntry = normSubText(entry);
    if (!nEntry) continue;
    const entryTokens = nEntry.split(' ').filter((w) => w.length >= 3);

    let bestMatch: string | null = null;
    let bestScore = 0;

    for (const off of officialSubtopics) {
      const nOff = normSubText(off);
      if (!nOff) continue;
      if (nOff === nEntry) {
        bestMatch = off;
        bestScore = 10;
        break;
      }
      if (
        (nEntry.length >= 4 && nOff.includes(nEntry)) ||
        (nOff.length >= 4 && nEntry.includes(nOff))
      ) {
        const sc = 3 + Math.min(nEntry.length, nOff.length) / Math.max(nEntry.length, nOff.length);
        if (sc > bestScore) {
          bestScore = sc;
          bestMatch = off;
        }
        continue;
      }
      if (entryTokens.length > 0) {
        const offTokens = new Set(nOff.split(' ').filter((w) => w.length >= 3));
        const hits = entryTokens.filter((tk) => offTokens.has(tk)).length;
        const ratio = hits / entryTokens.length;
        if (hits >= 1 && ratio >= 0.6 && ratio > bestScore) {
          bestScore = ratio;
          bestMatch = off;
        }
      }
    }

    if (bestMatch) {
      matchedSet.add(bestMatch);
    } else if (!extraCustom.some((x) => normSubText(x) === nEntry)) {
      extraCustom.push(entry);
    }
  }

  return {
    matchedOfficial: Array.from(matchedSet),
    extraCustom,
  };
}

/**
 * Computes an honest coverage summary & next-step suggestion for a topic after logging a part.
 */
export function buildPartCoverageSuggestion(
  allSubtopics: readonly string[],
  doneSubtopics: readonly string[],
): {
  doneCount: number;
  totalCount: number;
  remaining: string[];
  allCovered: boolean;
  suggestion: string;
} {
  if (allSubtopics.length === 0) {
    return {
      doneCount: 0,
      totalCount: 0,
      remaining: [],
      allCovered: false,
      suggestion: 'No subtopic list yet — add what you covered above if you want to track it.',
    };
  }
  const doneSet = new Set(doneSubtopics);
  const doneCount = allSubtopics.filter((s) => doneSet.has(s)).length;
  const remaining = allSubtopics.filter((s) => !doneSet.has(s));
  const allCovered = remaining.length === 0;
  const suggestion = allCovered
    ? 'All listed subtopics are covered — ready for Mixed Practice.'
    : `${remaining.length} subtopic${remaining.length === 1 ? '' : 's'} still left to cover.`;

  return {
    doneCount,
    totalCount: allSubtopics.length,
    remaining,
    allCovered,
    suggestion,
  };
}

