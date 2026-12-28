// Pure TypeScript bidirectional matching helper between canonical_topics.subtopics_json
// and learning_subtopics rows (zero RN / Expo / Zustand imports — no circular imports).
import type { DbLearningSubtopicRow } from './types';

function normSub(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9&]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findMatchingLearningSubtopicIds(
  subtopicTitle: string,
  syllabusPointId: string,
  learningSubtopics: readonly DbLearningSubtopicRow[],
  workspaceId?: string,
): string[] {
  const target = normSub(subtopicTitle);
  if (!target) return [];
  return learningSubtopics
    .filter((ls) => {
      if (ls.syllabus_point_id !== syllabusPointId) return false;
      if (workspaceId && ls.workspace_id !== workspaceId) return false;
      return normSub(ls.title) === target;
    })
    .map((ls) => ls.id);
}

export function findMatchingCanonicalTitle(
  learningTitle: string,
  canonicalSubtopics: readonly string[],
): string | null {
  const target = normSub(learningTitle);
  if (!target) return null;
  const hit = canonicalSubtopics.find((c) => normSub(c) === target);
  return hit ?? null;
}

/**
 * Pure guard: returns true for lecture-style multi-part blocks ("· Part 1/3", "(Part 2/3)", "· Extra Part")
 * so ticking an early part does NOT prematurely mark all topic subtopics DONE or SOLID.
 */
export function isMultiPartLectureBlockTitle(title: string): boolean {
  return (
    /(?:·|\()\s*Part\s+\d+\s*\/\s*\d+\s*\)?\s*$/i.test(title) ||
    /·\s*Extra\s+Part\s*$/i.test(title)
  );
}
