import type {
  DbCanonicalTopicRow,
  DbCourseClassRow,
  DbStudyBlockRow,
  DbSubjectConfigRow,
  DbWorkspaceTopicRow,
} from '../../db/repository';
import { computeTopicPartCount, formatPartTitle } from '../topicContinuity';

export interface SpreadScheduleParams {
  workspaceId: string;
  subjects: string[];
  canonicalTopics: DbCanonicalTopicRow[];
  workspaceTopics: DbWorkspaceTopicRow[];
  subjectConfigs?: DbSubjectConfigRow[];
  courseClasses?: DbCourseClassRow[];
  existingBlocks: DbStudyBlockRow[];
  startDay: number;
  topicsPerDay: number;
  minsPerTopic: number;
  includeWeekends: boolean;
  subjectFilter?: string | null;
}

export interface SpreadScheduleResult {
  blocks: DbStudyBlockRow[];
  startDay: number;
  endDay: number;
  addedCount: number;
}

function advanceDay(day: number, includeWeekends: boolean): number {
  if (includeWeekends) return day + 1;
  let next = day + 1;
  while (((next - 1) % 7) >= 5) {
    next++;
  }
  return next;
}

export function normalizeFirstStudyDay(day: number, includeWeekends: boolean): number {
  const safe = Math.max(1, Math.floor(day));
  if (includeWeekends) return safe;
  let cur = safe;
  while (((cur - 1) % 7) >= 5) cur++;
  return cur;
}

export function computeSpreadEndDay(
  startDay: number,
  itemCount: number,
  itemsPerDay: number,
  includeWeekends: boolean,
): number {
  const safeStart = normalizeFirstStudyDay(startDay, includeWeekends);
  if (itemCount <= 0) return safeStart;
  const perDay = Math.max(1, Math.floor(itemsPerDay));
  const totalSlots = Math.ceil(itemCount / perDay);
  let cur = safeStart;
  for (let i = 1; i < totalSlots; i++) {
    cur = advanceDay(cur, includeWeekends);
  }
  return cur;
}

/**
 * Pure TypeScript Multi-Subject Day Scheduler (NO 4-subject cap!).
 * - Respects user priority_order
 * - Skips skipped===1 and already-mastered SOLID topics
 * - Honors Class Mode (classes_per_day) alongside Topic Mode
 * - Accurately skips weekends when includeWeekends===false
 * - Preserves ALL DONE and custom blocks untouched
 */
export function buildMultiSubjectSchedule(params: SpreadScheduleParams): SpreadScheduleResult {
  const {
    workspaceId,
    subjects,
    canonicalTopics,
    workspaceTopics,
    subjectConfigs = [],
    courseClasses = [],
    existingBlocks,
    topicsPerDay,
    minsPerTopic,
    includeWeekends,
    subjectFilter = null,
  } = params;

  const targetSubs = subjectFilter
    ? subjects.filter((s) => s === subjectFilter)
    : subjects;

  const linkSet = new Set(
    workspaceTopics
      .filter((wt) => wt.workspace_id === workspaceId)
      .map((wt) => wt.topic_id),
  );

  // Build ordered queue per subject with flexible lecture-friendly Part 1/N..Part N/N
  const queues = new Map<string, Array<{ topicId: string | null; classNumber: number | null; subject: string; title: string; pointsJson?: string | null }>>();
  for (const sub of targetSubs) {
    const clsCfg = subjectConfigs.find(
      (c) => c.workspace_id === workspaceId && c.subject_id === sub && c.tracking_mode === 'class_based',
    );
    if (clsCfg) {
      const topicTitleById = new Map<string, string>();
      for (const ct of canonicalTopics) topicTitleById.set(ct.id, ct.title);
      const pending = courseClasses
        .filter((c) => c.workspace_id === workspaceId && c.subject_id === sub && c.status === 'PENDING')
        .sort((a, b) => a.class_number - b.class_number);
      queues.set(
        sub,
        pending.map((c) => {
          let linkedTopicId: string | null = null;
          try {
            const parsed = JSON.parse(c.linked_topic_ids_json || '[]');
            if (Array.isArray(parsed) && typeof parsed[0] === 'string') {
              linkedTopicId = parsed[0];
            }
          } catch {
            linkedTopicId = null;
          }
          const linkedLabel = linkedTopicId ? topicTitleById.get(linkedTopicId) ?? '' : '';
          const suffix = c.title.trim() || linkedLabel;
          return {
            topicId: linkedTopicId,
            classNumber: c.class_number,
            subject: sub,
            title: suffix
              ? `${clsCfg.course_name || sub} — Class ${String(c.class_number).padStart(2, '0')}: ${suffix}`
              : `${clsCfg.course_name || sub} — Class ${String(c.class_number).padStart(2, '0')}`,
          };
        }),
      );
      continue;
    }

    const pendingTopics = canonicalTopics
      .filter((t) => t.subject === sub && linkSet.has(t.id) && t.skipped !== 1 && t.mastery_status !== 'SOLID')
      .sort((a, b) => (a.priority_order ?? 100) - (b.priority_order ?? 100));

    const expandedItems: Array<{ topicId: string | null; classNumber: number | null; subject: string; title: string; pointsJson?: string | null }> = [];
    for (const t of pendingTopics) {
      let allSubs: string[] = [];
      let doneSubs: string[] = [];
      try {
        const p = JSON.parse(t.subtopics_json ?? '[]');
        if (Array.isArray(p)) allSubs = p.filter((x): x is string => typeof x === 'string');
      } catch {
        allSubs = [];
      }
      try {
        const d = JSON.parse(t.subtopics_done_json ?? '[]');
        if (Array.isArray(d)) doneSubs = d.filter((x): x is string => typeof x === 'string');
      } catch {
        doneSubs = [];
      }
      const rem = allSubs.filter((s) => !doneSubs.includes(s));
      const pts = rem.length > 0 ? JSON.stringify(rem) : allSubs.length > 0 ? JSON.stringify(allSubs) : null;
      const totalParts = computeTopicPartCount(t.est_hours, Math.max(30, minsPerTopic));
      for (let p = 1; p <= totalParts; p++) {
        expandedItems.push({
          topicId: t.id,
          classNumber: null,
          subject: sub,
          title: formatPartTitle(t.title, p, totalParts),
          pointsJson: pts,
        });
      }
    }
    queues.set(sub, expandedItems);
  }

  const preserved = existingBlocks.filter((b) => {
    if (b.workspace_id !== workspaceId) return false;
    if (
      b.status === 'DONE' ||
      (b.is_custom ?? 0) === 1 ||
      (b.is_locked ?? 0) === 1 ||
      b.block_kind === 'REVISION'
    ) {
      return true;
    }
    if (subjectFilter && b.subject !== subjectFilter) return true;
    return false;
  });

  const startDay = normalizeFirstStudyDay(params.startDay, includeWeekends);
  const perDay = Math.max(1, Math.min(8, Math.floor(topicsPerDay)));
  const mins = Math.max(15, Math.min(240, Math.round(minsPerTopic)));

  // Strict rule: max 1 active topic per subject per day (if Syllogism takes 3 days, only Syllogism runs for Reasoning on Days 1–3)
  const generated: DbStudyBlockRow[] = [];
  const cursors = new Map<string, number>();
  let curDay = startDay;
  let seq = 0;
  const nowStamp = Date.now();

  while (targetSubs.some((sub) => (cursors.get(sub) ?? 0) < (queues.get(sub)?.length ?? 0))) {
    let addedToday = 0;
    const usedToday = new Set<string>();
    for (const sub of targetSubs) {
      if (addedToday >= perDay) break;
      if (usedToday.has(sub)) continue;
      const q = queues.get(sub) ?? [];
      const cur = cursors.get(sub) ?? 0;
      if (cur >= q.length) continue;
      const item = q[cur];
      cursors.set(sub, cur + 1);
      usedToday.add(sub);
      generated.push({
        id: `sp_${workspaceId}_d${curDay}_${seq++}_${nowStamp}`,
        workspace_id: workspaceId,
        day_index: curDay,
        topic_id: item.topicId,
        title: item.title,
        subject: item.subject,
        mins,
        status: 'PENDING',
        completed_at: null,
        pushed_from_day: null,
        class_number: item.classNumber,
        is_custom: 0,
        block_kind: 'STUDY',
        revision_step: null,
        points_json: item.pointsJson ?? null,
        target_subtopics_json: item.pointsJson ?? null,
      });
      addedToday++;
    }
    if (addedToday === 0) break;
    if (targetSubs.some((sub) => (cursors.get(sub) ?? 0) < (queues.get(sub)?.length ?? 0))) {
      curDay = advanceDay(curDay, includeWeekends);
    }
  }

  const endDay = generated.length > 0 ? curDay : startDay;
  return {
    blocks: [...preserved, ...generated],
    startDay,
    endDay,
    addedCount: generated.length,
  };
}
