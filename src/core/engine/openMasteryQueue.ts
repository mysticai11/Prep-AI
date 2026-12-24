import type {
  CanonicalTopic,
  ExamTopicBinding,
  RevisionCheckpoint,
  StudyDate,
  SubjectSection,
} from '../../types/schema';
import { getDueCheckpointsForToday } from './memoryEngine';

export interface AdaptiveQueueItem {
  canonicalTopicId: string;
  sectionId: string;
  title: string;
  kind: 'MEMORY_CHECK' | 'STUDY';
  minutes: number;
  reason: string;
}

export function buildOpenMasteryDailyQueue(params: {
  sections: SubjectSection[];
  bindings: ExamTopicBinding[];
  canonicalById: Record<string, CanonicalTopic>;
  revisions: RevisionCheckpoint[];
  weeklyLoggedBySection: Record<string, number>;
  dailyBudgetMinutes: number;
  today: StudyDate;
}): AdaptiveQueueItem[] {
  const {
    sections,
    bindings,
    canonicalById,
    revisions,
    weeklyLoggedBySection,
    dailyBudgetMinutes,
    today,
  } = params;

  let remaining = dailyBudgetMinutes;
  const queue: AdaptiveQueueItem[] = [];

  const seenTopicIds = new Set<string>();

  const due = getDueCheckpointsForToday(revisions, today);
  let revBudget = Math.floor(dailyBudgetMinutes * 0.3);
  for (const r of due) {
    if (revBudget < 10) break;
    const topic = canonicalById[r.canonicalTopicId];
    if (!topic || seenTopicIds.has(r.canonicalTopicId)) continue;
    if (topic.status !== 'FIRST_PASS_DONE' && topic.status !== 'MASTERED') continue;
    seenTopicIds.add(r.canonicalTopicId);
    queue.push({
      canonicalTopicId: r.canonicalTopicId,
      sectionId: r.sectionId,
      title: topic.title,
      kind: 'MEMORY_CHECK',
      minutes: 10,
      reason: `Day ${r.intervalDays} memory check`,
    });
    revBudget -= 10;
    remaining -= 10;
  }

  const sectionById = Object.fromEntries(sections.map((s) => [s.id, s]));
  const scored = bindings
    .filter((b) => {
      const c = canonicalById[b.canonicalTopicId];
      return b.courseFilter !== 'SKIP' && c && c.status !== 'MASTERED' && !seenTopicIds.has(c.id);
    })
    .map((b) => {
      const c = canonicalById[b.canonicalTopicId];
      const sec = sectionById[b.sectionId];
      const target = sec?.weeklyTargetMinutes ?? 180;
      const logged = weeklyLoggedBySection[b.sectionId] ?? 0;
      const deficitRatio = Math.max(0, (target - logged) / Math.max(1, target));
      const inProgressBoost = c.status === 'IN_PROGRESS' ? 40 : 0;
      const confGap = (4 - c.confidence) * 20;
      return { b, c, score: inProgressBoost + deficitRatio * 35 + confGap };
    })
    .sort((a, b) => b.score - a.score);

  const usedSections = new Set<string>();
  for (const { b, c } of scored) {
    if (remaining < 25) break;
    if (seenTopicIds.has(c.id)) continue;
    if (usedSections.has(b.sectionId) && usedSections.size < sections.length) continue;
    const mins = Math.min(remaining, Math.min(50, Math.max(25, b.estimatedMinutes)));
    const tierLabel = b.tier === 'T1' ? 'Core Basics' : b.tier === 'T2' ? 'Exam Speed' : 'Advanced';
    const subSummary = c.subtopics.slice(0, 2).join(' · ') || tierLabel;
    seenTopicIds.add(c.id);
    queue.push({
      canonicalTopicId: c.id,
      sectionId: b.sectionId,
      title: c.title,
      kind: 'STUDY',
      minutes: mins,
      reason:
        c.status === 'IN_PROGRESS'
          ? `Continue · ${subSummary}`
          : c.confidence === 1
          ? `Needs review · ${subSummary}`
          : `${tierLabel} · ${subSummary}`,
    });
    usedSections.add(b.sectionId);
    remaining -= mins;
  }

  return queue;
}
