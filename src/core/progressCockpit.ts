// Pure TypeScript Progress Cockpit & Horizon aggregator (zero RN / Expo imports).

export interface CockpitTopicInput {
  id: string;
  subject: string;
  title: string;
  skipped: number;
  mastery_status: 'TODO' | 'OKAY' | 'SOLID';
  subtopics_json?: string;
  subtopics_done_json?: string;
}

export interface CockpitBlockInput {
  day_index: number;
  topic_id: string | null;
  status: 'PENDING' | 'DONE';
  block_kind?: 'STUDY' | 'REVISION' | 'CUSTOM';
}

export interface CockpitTelemetryInput {
  started_at: number;
  ended_at: number;
}

export interface SubjectCockpitRow {
  subject: string;
  total: number;
  done: number;
  revised: number;
  inProgress: number;
  remaining: number;
  pct: number;
}

export interface TopicCockpitStatus {
  id: string;
  subject: string;
  title: string;
  status: 'REVISED' | 'DONE' | 'IN_PROGRESS' | 'TODO';
  doneSubtopics: number;
  totalSubtopics: number;
}

export interface ProgressCockpitSummary {
  totalTopics: number;
  doneTopics: number;
  revisedTopics: number;
  inProgressTopics: number;
  remainingTopics: number;
  doneSubtopics: number;
  totalSubtopics: number;
  totalTimedMinutes: number;
  overallPct: number;
  horizon: {
    todayPending: number;
    todayDone: number;
    tomorrowPending: number;
    tomorrowDone: number;
    weekPending: number;
    weekDone: number;
  };
  bySubject: SubjectCockpitRow[];
  topicLedger: TopicCockpitStatus[];
}

function parseArrayLen(raw: string | undefined): number {
  if (!raw) return 0;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

export function computeProgressCockpit(input: {
  subjects: readonly string[];
  topics: readonly CockpitTopicInput[];
  blocks: readonly CockpitBlockInput[];
  telemetrySessions: readonly CockpitTelemetryInput[];
  todayDayIndex: number;
}): ProgressCockpitSummary {
  const revisedTopicIds = new Set<string>();
  let todayPending = 0;
  let todayDone = 0;
  let tomorrowPending = 0;
  let tomorrowDone = 0;
  let weekPending = 0;
  let weekDone = 0;

  for (const b of input.blocks) {
    if (b.status === 'DONE' && b.block_kind === 'REVISION' && b.topic_id) {
      revisedTopicIds.add(b.topic_id);
    }
    if (b.day_index === input.todayDayIndex) {
      if (b.status === 'DONE') todayDone += 1;
      else todayPending += 1;
    }
    if (b.day_index === input.todayDayIndex + 1) {
      if (b.status === 'DONE') tomorrowDone += 1;
      else tomorrowPending += 1;
    }
    if (b.day_index >= input.todayDayIndex && b.day_index <= input.todayDayIndex + 6) {
      if (b.status === 'DONE') weekDone += 1;
      else weekPending += 1;
    }
  }

  let totalTimedMs = 0;
  for (const ts of input.telemetrySessions) {
    if (ts.ended_at > ts.started_at) {
      totalTimedMs += ts.ended_at - ts.started_at;
    }
  }
  const totalTimedMinutes = Math.round(totalTimedMs / 60_000);

  const activeTopics = input.topics.filter((t) => t.skipped !== 1);
  let doneTopics = 0;
  let revisedTopics = 0;
  let inProgressTopics = 0;
  let doneSubtopics = 0;
  let totalSubtopics = 0;

  const subjectMap = new Map<string, SubjectCockpitRow>();
  for (const s of input.subjects) {
    subjectMap.set(s, {
      subject: s,
      total: 0,
      done: 0,
      revised: 0,
      inProgress: 0,
      remaining: 0,
      pct: 0,
    });
  }

  const topicLedger: TopicCockpitStatus[] = [];

  for (const tp of activeTopics) {
    const totSub = parseArrayLen(tp.subtopics_json);
    const dSub = Math.min(totSub, parseArrayLen(tp.subtopics_done_json));
    doneSubtopics += dSub;
    totalSubtopics += totSub;

    const isDone =
      totSub > 0 ? dSub >= totSub : tp.mastery_status === 'SOLID';
    const isRevised = revisedTopicIds.has(tp.id);
    const isInProg = !isDone && (dSub > 0 || tp.mastery_status === 'OKAY');

    const status: TopicCockpitStatus['status'] = isRevised
      ? 'REVISED'
      : isDone
        ? 'DONE'
        : isInProg
          ? 'IN_PROGRESS'
          : 'TODO';

    topicLedger.push({
      id: tp.id,
      subject: tp.subject,
      title: tp.title,
      status,
      doneSubtopics: dSub,
      totalSubtopics: totSub,
    });

    if (isDone || isRevised) doneTopics += 1;
    if (isRevised) revisedTopics += 1;
    if (isInProg) inProgressTopics += 1;

    let row = subjectMap.get(tp.subject);
    if (!row) {
      row = {
        subject: tp.subject,
        total: 0,
        done: 0,
        revised: 0,
        inProgress: 0,
        remaining: 0,
        pct: 0,
      };
      subjectMap.set(tp.subject, row);
    }
    row.total += 1;
    if (isDone || isRevised) row.done += 1;
    if (isRevised) row.revised += 1;
    if (isInProg) row.inProgress += 1;
  }

  const bySubject = Array.from(subjectMap.values()).map((r) => ({
    ...r,
    remaining: Math.max(0, r.total - r.done),
    pct: r.total > 0 ? Math.round((r.done / r.total) * 100) : 0,
  }));

  const totalTopics = activeTopics.length;
  return {
    totalTopics,
    doneTopics,
    revisedTopics,
    inProgressTopics,
    remainingTopics: Math.max(0, totalTopics - doneTopics),
    doneSubtopics,
    totalSubtopics,
    totalTimedMinutes,
    overallPct: totalTopics > 0 ? Math.round((doneTopics / totalTopics) * 100) : 0,
    horizon: {
      todayPending,
      todayDone,
      tomorrowPending,
      tomorrowDone,
      weekPending,
      weekDone,
    },
    bySubject,
    topicLedger,
  };
}
