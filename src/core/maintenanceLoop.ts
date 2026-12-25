import type {
  DbCanonicalTopicRow,
  DbStudyBlockRow,
  DbWorkspaceRow,
  DbWorkspaceTopicRow,
} from '../db/repository';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseIsoUtcMidnight(iso: string): number | null {
  if (!ISO_DATE_RE.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt.getTime();
}

/**
 * Pure calendar day difference between two local YYYY-MM-DD StudyDate strings.
 * Positive when `toIso` is after `fromIso`.
 */
export function getStudyDateDiffDays(fromIso: string, toIso: string): number | null {
  const a = parseIsoUtcMidnight(fromIso);
  const b = parseIsoUtcMidnight(toIso);
  if (a === null || b === null) return null;
  return Math.round((b - a) / 86_400_000);
}

export interface ExamCountdownInfo {
  daysLeft: number | null;
  label: string;
  isPast: boolean;
  suggestTaper: boolean;
}

/**
 * Pure optional Exam Date countdown. Never alters Core Prep horizon length.
 */
export function buildExamCountdown(
  examDateIso: string | null | undefined,
  todayStudyDateIso: string,
): ExamCountdownInfo {
  if (!examDateIso) {
    return {
      daysLeft: null,
      label: 'No exam date set (optional)',
      isPast: false,
      suggestTaper: false,
    };
  }
  const diff = getStudyDateDiffDays(todayStudyDateIso, examDateIso);
  if (diff === null) {
    return {
      daysLeft: null,
      label: 'Invalid exam date',
      isPast: false,
      suggestTaper: false,
    };
  }
  if (diff < 0) {
    return {
      daysLeft: diff,
      label: `Exam date passed (${Math.abs(diff)}d ago)`,
      isPast: true,
      suggestTaper: false,
    };
  }
  if (diff === 0) {
    return {
      daysLeft: 0,
      label: 'Exam day today',
      isPast: false,
      suggestTaper: true,
    };
  }
  return {
    daysLeft: diff,
    label: `${diff} ${diff === 1 ? 'day' : 'days'} to exam`,
    isPast: false,
    suggestTaper: diff <= 10,
  };
}

export interface SharedDeltaSummary {
  totalLinked: number;
  doneLinked: number;
  sharedTotal: number;
  sharedDone: number;
  deltaTotal: number;
  deltaDone: number;
}

/**
 * Computes shared vs. exam-specific (delta) topic progress for overlapping exams.
 * Mastery lives on canonical_topics so completing a topic once counts everywhere.
 */
export function computeSharedAndDeltaCounts(params: {
  workspaceId: string;
  canonicalTopics: DbCanonicalTopicRow[];
  workspaceTopics: DbWorkspaceTopicRow[];
}): SharedDeltaSummary {
  const { workspaceId, canonicalTopics, workspaceTopics } = params;
  const linkById = new Map<string, DbWorkspaceTopicRow>();
  for (const wt of workspaceTopics) {
    if (wt.workspace_id === workspaceId) linkById.set(wt.topic_id, wt);
  }

  let sharedTotal = 0;
  let sharedDone = 0;
  let deltaTotal = 0;
  let deltaDone = 0;

  for (const t of canonicalTopics) {
    const link = linkById.get(t.id);
    if (!link || t.skipped === 1) continue;
    const isDone = t.mastery_status === 'SOLID';
    if (link.is_delta === 1) {
      deltaTotal++;
      if (isDone) deltaDone++;
    } else {
      sharedTotal++;
      if (isDone) sharedDone++;
    }
  }

  return {
    totalLinked: sharedTotal + deltaTotal,
    doneLinked: sharedDone + deltaDone,
    sharedTotal,
    sharedDone,
    deltaTotal,
    deltaDone,
  };
}

function diagnosticPriorityScore(band: DbCanonicalTopicRow['diagnostic_band']): number {
  if (band === 'WEAKNESS') return 4;
  if (band === 'SPEED_GAP') return 3;
  if (band === 'SHAKY') return 2;
  if (band === 'STRENGTH') return 0;
  return 1;
}

/**
 * Generates one repeatable 7-day Mocks, Weak-Area & Revision Maintenance Loop week
 * to run AFTER a fixed Core Prep sprint finishes (6 wks / 2 mos / 3 mos / 4 mos).
 *  - Mon–Fri: Weak-area practice + Mistake review + Quick Grind + Typing practice (log score)
 *  - Sat: Blind mistake retest + weak-topic recall
 *  - Sun: Full Practice Test + error autopsy
 */
export function buildMaintenanceLoopWeek(params: {
  workspace: DbWorkspaceRow;
  startDayIndex: number;
  canonicalTopics: DbCanonicalTopicRow[];
  workspaceTopics: DbWorkspaceTopicRow[];
  weekNumber: number;
}): DbStudyBlockRow[] {
  const { workspace, startDayIndex, canonicalTopics, workspaceTopics, weekNumber } = params;

  let subjects: string[] = ['Computers', 'Maths', 'GK & J&K', 'English'];
  try {
    subjects = JSON.parse(workspace.subjects_json);
  } catch {
    // keep default
  }

  const linkMap = new Map<string, DbWorkspaceTopicRow>();
  for (const wt of workspaceTopics) {
    if (wt.workspace_id === workspace.id) linkMap.set(wt.topic_id, wt);
  }

  // Prioritize active workspace's weakest / un-solid topics first
  const weakQueue = canonicalTopics
    .filter((t) => linkMap.has(t.id) && t.skipped !== 1)
    .sort((a, b) => {
      const pa = diagnosticPriorityScore(a.diagnostic_band);
      const pb = diagnosticPriorityScore(b.diagnostic_band);
      if (pb !== pa) return pb - pa;
      const doneA = a.mastery_status === 'SOLID' ? 1 : 0;
      const doneB = b.mastery_status === 'SOLID' ? 1 : 0;
      if (doneA !== doneB) return doneA - doneB;
      return b.yield_marks - a.yield_marks;
    });

  const blocks: DbStudyBlockRow[] = [];
  const hasTyping = workspace.typing_benchmark_wpm > 0;
  const fallbackSub = subjects[0] ?? 'Computers';
  const mathsSub = subjects.includes('Maths') ? 'Maths' : fallbackSub;
  const revSub = subjects.includes('English') ? 'English' : fallbackSub;
  let seq = 0;

  for (let offset = 0; offset < 7; offset++) {
    const day = startDayIndex + offset;
    const prefix = `ml_${workspace.id}_w${weekNumber}_d${day}`;

    if (offset < 5) {
      const focusTopic = weakQueue.length > 0 ? weakQueue[offset % weakQueue.length] : null;
      blocks.push(
        {
          id: `${prefix}_${++seq}`,
          workspace_id: workspace.id,
          day_index: day,
          topic_id: focusTopic?.id ?? null,
          title: focusTopic
            ? `Weak-area revision: ${focusTopic.title}`
            : `Weak-area revision (${fallbackSub})`,
          subject: focusTopic?.subject ?? fallbackSub,
          mins: 45,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
        {
          id: `${prefix}_${++seq}`,
          workspace_id: workspace.id,
          day_index: day,
          topic_id: null,
          title: 'Mistake review (notebook & flashcards)',
          subject: revSub,
          mins: 25,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
        {
          id: `${prefix}_${++seq}`,
          workspace_id: workspace.id,
          day_index: day,
          topic_id: null,
          title: 'Quick Grind (Speed Maths & Reasoning)',
          subject: mathsSub,
          mins: 20,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
      );
      if (hasTyping) {
        blocks.push({
          id: `${prefix}_${++seq}`,
          workspace_id: workspace.id,
          day_index: day,
          topic_id: null,
          title: 'Typing practice (log score)',
          subject: 'Computers',
          mins: 20,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        });
      }
    } else if (offset === 5) {
      // Saturday Blind Retest
      blocks.push(
        {
          id: `${prefix}_${++seq}`,
          workspace_id: workspace.id,
          day_index: day,
          topic_id: null,
          title: 'Saturday blind mistake retest',
          subject: fallbackSub,
          mins: 45,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
        {
          id: `${prefix}_${++seq}`,
          workspace_id: workspace.id,
          day_index: day,
          topic_id: null,
          title: 'Quick Grind (Speed Maths & Reasoning)',
          subject: mathsSub,
          mins: 25,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
      );
      if (hasTyping) {
        blocks.push({
          id: `${prefix}_${++seq}`,
          workspace_id: workspace.id,
          day_index: day,
          topic_id: null,
          title: 'Typing practice (log score)',
          subject: 'Computers',
          mins: 20,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        });
      }
    } else {
      // Sunday Full Mock + Error Autopsy
      const qLabel = workspace.total_questions > 0 ? `${workspace.total_questions} Qs` : 'Full';
      blocks.push(
        {
          id: `${prefix}_${++seq}`,
          workspace_id: workspace.id,
          day_index: day,
          topic_id: null,
          title: `Sunday Full Practice Test (${qLabel})`,
          subject: fallbackSub,
          mins: workspace.total_questions > 0 ? Math.min(120, Math.max(60, workspace.total_questions)) : 80,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
        {
          id: `${prefix}_${++seq}`,
          workspace_id: workspace.id,
          day_index: day,
          topic_id: null,
          title: 'Test error autopsy & weak-area update',
          subject: subjects.includes('GK & J&K') ? 'GK & J&K' : fallbackSub,
          mins: 60,
          status: 'PENDING',
          completed_at: null,
          pushed_from_day: null,
        },
      );
    }
  }

  return blocks;
}
