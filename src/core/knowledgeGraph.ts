import type { DbCanonicalTopicRow, DbWorkspaceTopicRow } from '../db/repository';

export type MasteryCycle = 'TODO' | 'OKAY' | 'SOLID';

export interface EnrichedTopic {
  topic: DbCanonicalTopicRow;
  ptsPerHour: number;
  sharedAcrossCount: number;
  isDelta: boolean;
  examWeight: number;
}

export function cycleMasteryStatus(current: MasteryCycle): MasteryCycle {
  if (current === 'TODO') return 'OKAY';
  if (current === 'OKAY') return 'SOLID';
  return 'TODO';
}

export function computeMarksPerHour(yieldMarks: number, estHours: number): number {
  const hrs = Math.max(0.25, estHours);
  return Number((yieldMarks / hrs).toFixed(2));
}

export function projectWorkspaceTopics(params: {
  workspaceId: string;
  canonicalTopics: DbCanonicalTopicRow[];
  workspaceTopics: DbWorkspaceTopicRow[];
  sortByYield?: boolean;
}): EnrichedTopic[] {
  const { workspaceId, canonicalTopics, workspaceTopics, sortByYield = true } = params;
  const topicById = new Map(canonicalTopics.map((t) => [t.id, t]));

  const sharedCounts = new Map<string, number>();
  for (const wt of workspaceTopics) {
    sharedCounts.set(wt.topic_id, (sharedCounts.get(wt.topic_id) ?? 0) + 1);
  }

  const rows: EnrichedTopic[] = [];
  for (const wt of workspaceTopics) {
    if (wt.workspace_id !== workspaceId) continue;
    const topic = topicById.get(wt.topic_id);
    if (!topic) continue;
    rows.push({
      topic,
      ptsPerHour: computeMarksPerHour(topic.yield_marks * wt.exam_weight, topic.est_hours),
      sharedAcrossCount: sharedCounts.get(wt.topic_id) ?? 1,
      isDelta: wt.is_delta === 1,
      examWeight: wt.exam_weight,
    });
  }

  if (sortByYield) {
    rows.sort((a, b) => b.ptsPerHour - a.ptsPerHour);
  } else {
    rows.sort(
      (a, b) =>
        (a.topic.priority_order ?? 100) - (b.topic.priority_order ?? 100) ||
        a.topic.title.localeCompare(b.topic.title),
    );
  }
  return rows;
}

export function getTop60HighYieldTopicIds(topics: EnrichedTopic[]): Set<string> {
  const sorted = [...topics]
    .filter((t) => t.topic.skipped === 0)
    .sort((a, b) => b.ptsPerHour - a.ptsPerHour);
  const cutoff = Math.max(1, Math.ceil(sorted.length * 0.6));
  return new Set(sorted.slice(0, cutoff).map((t) => t.topic.id));
}

export function computeCrossExamReadinessPct(topics: EnrichedTopic[]): {
  done: number;
  total: number;
  pct: number;
} {
  const active = topics.filter((t) => t.topic.skipped === 0);
  if (active.length === 0) return { done: 0, total: 0, pct: 0 };
  const score = active.reduce((sum, t) => {
    if (t.topic.mastery_status === 'SOLID') return sum + 1;
    if (t.topic.mastery_status === 'OKAY') return sum + 0.5;
    return sum;
  }, 0);
  const solidCount = active.filter((t) => t.topic.mastery_status === 'SOLID').length;
  return {
    done: solidCount,
    total: active.length,
    pct: Math.round((score / active.length) * 100),
  };
}
