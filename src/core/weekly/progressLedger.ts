// Pure TypeScript real progress & study history aggregator (zero RN / Expo imports).
// Zero fake defaults: empty logs strictly report 0 minutes / 0 days / [].
import { addDays, getCurrentCalendarDate } from '../time/studyDate';
import type { StudyDate } from '../../types/schema';
import type { MathsHeroLog, ReasoningTopicLog, WeeklyCard } from './types';

export interface LoggedHistoryItem {
  id: string;
  title: string;
  subject: string;
  mins: number;
  kind: 'CARD' | 'MATHS_HERO' | 'REASONING' | 'BLOCK';
  partial?: boolean;
}

export interface DailyHistoryGroup {
  dateIso: string;
  totalMins: number;
  items: LoggedHistoryItem[];
}

export interface WeeklyProgressSummary {
  totalMinsThisWeek: number;
  activeDaysThisWeek: number;
  completedSessionsThisWeek: number;
  weekActiveDates: string[];
}

export interface ProgressLedgerInput {
  todayIso: string;
  cardsByDate: Record<string, WeeklyCard[]>;
  mathsHero: MathsHeroLog;
  reasoning: ReasoningTopicLog;
  studyBlocks: ReadonlyArray<{
    id: string;
    workspace_id: string;
    title: string;
    subject: string;
    duration_mins: number;
    status: string;
    completed_at: number | null;
  }>;
  workspaceId: string;
  limitDays?: number;
}

function getMondayOf(dateIso: string): StudyDate {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  const diffToMon = (dt.getDay() + 6) % 7;
  return addDays(dateIso as StudyDate, -diffToMon);
}

/**
 * Collects deduplicated real completed history grouped by local calendar date (newest first).
 * Deduplicates `study_blocks` rows that are already paired with `cardsByDate`, `mathsHero`, or `reasoning`.
 */
export function buildDailyLoggedHistory(
  input: Omit<ProgressLedgerInput, 'todayIso'>,
): DailyHistoryGroup[] {
  const {
    cardsByDate,
    mathsHero,
    reasoning,
    studyBlocks,
    workspaceId,
    limitDays = 30,
  } = input;

  const byDate = new Map<string, LoggedHistoryItem[]>();
  const pairedBlockIds = new Set<string>();

  const push = (dateIso: string, item: LoggedHistoryItem) => {
    if (!dateIso || !/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return;
    let bucket = byDate.get(dateIso);
    if (!bucket) {
      bucket = [];
      byDate.set(dateIso, bucket);
    }
    bucket.push(item);
  };

  // 1. Weekly cards (DONE / STUDIED)
  for (const [dateIso, list] of Object.entries(cardsByDate)) {
    for (const card of list) {
      if (card.state !== 'DONE' && card.state !== 'STUDIED') continue;
      if (card.logBlockId) pairedBlockIds.add(card.logBlockId);
      push(dateIso, {
        id: `c_${card.id}`,
        title: card.title,
        subject: card.subject,
        mins: Math.max(0, Math.round(card.mins || 0)),
        kind: 'CARD',
        partial: card.state === 'STUDIED',
      });
    }
  }

  // 2. Maths Hero class entries
  for (let i = 0; i < mathsHero.history.length; i += 1) {
    const h = mathsHero.history[i];
    if (h.blockId) pairedBlockIds.add(h.blockId);
    push(h.dateIso, {
      id: `mh_${h.dateIso}_${h.classNumber}_${i}`,
      title: `Maths Hero · Class ${h.classNumber}`,
      subject: 'Maths Hero',
      mins: 120,
      kind: 'MATHS_HERO',
    });
  }

  // 3. Reasoning class entries
  for (let i = 0; i < reasoning.history.length; i += 1) {
    const h = reasoning.history[i];
    if (h.blockId) pairedBlockIds.add(h.blockId);
    push(h.dateIso, {
      id: `rs_${h.dateIso}_${h.topicId}_${h.classNumber}_${i}`,
      title: `${h.topicTitle} · Class ${h.classNumber}`,
      subject: 'Reasoning',
      mins: 45,
      kind: 'REASONING',
    });
  }

  // 4. Standalone completed study blocks (not paired with above)
  for (const b of studyBlocks) {
    if (b.workspace_id !== workspaceId) continue;
    if (b.status !== 'DONE' || !b.completed_at) continue;
    if (pairedBlockIds.has(b.id)) continue;
    const dIso = getCurrentCalendarDate(b.completed_at);
    push(dIso, {
      id: `b_${b.id}`,
      title: b.title,
      subject: b.subject,
      mins: Math.max(0, Math.round(b.duration_mins || 0)),
      kind: 'BLOCK',
    });
  }

  return [...byDate.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, Math.max(1, limitDays))
    .map(([dateIso, items]) => ({
      dateIso,
      totalMins: items.reduce((sum, it) => sum + it.mins, 0),
      items,
    }));
}

/**
 * Computes real study totals for the current Monday–Sunday week containing `todayIso`.
 */
export function computeWeeklyProgressSummary(
  input: ProgressLedgerInput,
): WeeklyProgressSummary {
  const monday = getMondayOf(input.todayIso);
  const sunday = addDays(monday, 6);
  const groups = buildDailyLoggedHistory({
    cardsByDate: input.cardsByDate,
    mathsHero: input.mathsHero,
    reasoning: input.reasoning,
    studyBlocks: input.studyBlocks,
    workspaceId: input.workspaceId,
    limitDays: 365,
  });

  let totalMinsThisWeek = 0;
  let completedSessionsThisWeek = 0;
  const weekActiveDates: string[] = [];

  for (const grp of groups) {
    if (grp.dateIso >= monday && grp.dateIso <= sunday && grp.items.length > 0) {
      totalMinsThisWeek += grp.totalMins;
      completedSessionsThisWeek += grp.items.length;
      weekActiveDates.push(grp.dateIso);
    }
  }

  return {
    totalMinsThisWeek,
    activeDaysThisWeek: weekActiveDates.length,
    completedSessionsThisWeek,
    weekActiveDates: weekActiveDates.sort(),
  };
}
