// Pure TypeScript hybrid syllabus spreader (zero RN / Expo imports).
// Spreads either a full syllabus OR selected units/topics evenly across N days,
// interleaving subjects so no single subject takes over an entire week,
// and preserving any existing DONE / STUDIED cards on overlapping dates.
import { addDays } from '../time/studyDate';
import type { StudyDate } from '../../types/schema';
import type { WeeklyCard } from './types';

export interface SpreadTopicInput {
  id: string;
  subject: string;
  title: string;
  mins: number;
  blocks?: number;
  note?: string;
}

export interface BuildSpreadDaysParams {
  workspaceId: string;
  startDateIso: string;
  totalDays: number;
  dailyTasks: number;
  items: readonly SpreadTopicInput[];
  includeSundayRevision?: boolean;
  existingCardsByDate?: Record<string, WeeklyCard[]>;
  nowMs?: number;
}

export interface BuildSpreadDaysResult {
  days: Record<string, WeeklyCard[]>;
  dayCount: number;
  cardCount: number;
  capacity: number;
  overflowCount: number;
  requiredDaily: number;
  preservedPinnedCount: number;
}

function getWeekday(dateIso: string): number {
  const [y, m, d] = dateIso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0).getDay(); // 0 = Sun
}

/**
 * Interleaves items across subjects using round-robin so every week covers a balanced mix.
 * Expands multi-block items into sequential parts (`Title (1/2)`, `Title (2/2)`).
 */
export function interleaveSpreadItems(items: readonly SpreadTopicInput[]): SpreadTopicInput[] {
  const bySubject = new Map<string, SpreadTopicInput[]>();
  const subjectOrder: string[] = [];

  for (const item of items) {
    const key = item.subject || 'General';
    if (!bySubject.has(key)) {
      bySubject.set(key, []);
      subjectOrder.push(key);
    }
    const blockCount = Math.max(1, Math.min(8, Math.round(item.blocks ?? 1)));
    const bucket = bySubject.get(key)!;
    if (blockCount === 1) {
      bucket.push({ ...item, blocks: 1 });
    } else {
      for (let part = 1; part <= blockCount; part++) {
        bucket.push({
          ...item,
          title: `${item.title} (${part}/${blockCount})`,
          blocks: 1,
        });
      }
    }
  }

  const out: SpreadTopicInput[] = [];
  let cursor = 0;
  let remaining = true;
  while (remaining) {
    remaining = false;
    for (const sub of subjectOrder) {
      const bucket = bySubject.get(sub)!;
      if (cursor < bucket.length) {
        out.push(bucket[cursor]);
        remaining = true;
      }
    }
    cursor += 1;
  }
  return out;
}

export function buildSpreadDays(params: BuildSpreadDaysParams): BuildSpreadDaysResult {
  const {
    workspaceId,
    startDateIso,
    totalDays,
    dailyTasks,
    items,
    includeSundayRevision = true,
    existingCardsByDate = {},
    nowMs = Date.now(),
  } = params;

  const safeDays = Math.max(1, Math.min(180, Math.round(totalDays)));
  const safeDaily = Math.max(1, Math.min(6, Math.round(dailyTasks)));
  const expanded = interleaveSpreadItems(items);

  const days: Record<string, WeeklyCard[]> = {};
  const studyDates: string[] = [];

  // Initialize every date in range, preserving existing DONE / STUDIED and pinned cards.
  let preservedPinnedCount = 0;
  const shouldAddSundayRevision = includeSundayRevision && safeDays >= 7 && expanded.length >= 6;
  for (let offset = 0; offset < safeDays; offset++) {
    const dateIso = addDays(startDateIso as StudyDate, offset);
    const preserved = (existingCardsByDate[dateIso] ?? [])
      .filter((c) => {
        const keep = c.state === 'DONE' || c.state === 'STUDIED' || c.pinned;
        if (keep && c.pinned && c.state !== 'DONE' && c.state !== 'STUDIED') {
          preservedPinnedCount += 1;
        }
        return keep;
      })
      .map((c, idx) => ({ ...c, position: idx }));
    days[dateIso] = preserved;

    const isSunday = getWeekday(dateIso) === 0;
    if (shouldAddSundayRevision && isSunday) {
      const revCard: WeeklyCard = {
        id: `wk_sp_${dateIso}_rev_${nowMs.toString(36)}`,
        workspaceId,
        dateIso,
        position: preserved.length,
        subject: 'Revision',
        title: 'Weekly Revision & Recap',
        mins: 45,
        note: 'Revise this week’s ticked topics and weak points.',
        topicId: null,
        state: 'PENDING',
        pinned: false,
        logBlockId: null,
        createdAt: nowMs,
        updatedAt: nowMs,
      };
      days[dateIso].push(revCard);
    } else {
      studyDates.push(dateIso);
    }
  }

  // Fallback: if every day was somehow Sunday (e.g. safeDays = 1 on Sunday), use all dates.
  const targetDates = studyDates.length > 0 ? studyDates : Object.keys(days).sort();
  const capacity = targetDates.length * safeDaily;
  const overflowCount = Math.max(0, expanded.length - capacity);
  const requiredDaily =
    targetDates.length > 0 ? Math.ceil(expanded.length / targetDates.length) : expanded.length;

  let itemIdx = 0;
  for (let pass = 0; pass < safeDaily && itemIdx < expanded.length; pass++) {
    for (const dateIso of targetDates) {
      if (itemIdx >= expanded.length) break;
      const item = expanded[itemIdx++];
      const list = days[dateIso];
      list.push({
        id: `wk_sp_${dateIso}_${list.length}_${itemIdx}_${nowMs.toString(36)}`,
        workspaceId,
        dateIso,
        position: list.length,
        subject: item.subject,
        title: item.title,
        mins: Math.max(15, Math.min(180, Math.round(item.mins || 45))),
        note: item.note,
        topicId: item.id,
        state: 'PENDING',
        pinned: false,
        logBlockId: null,
        createdAt: nowMs,
        updatedAt: nowMs,
      });
    }
  }

  // If more items remain than targetDates * safeDaily, distribute evenly across targetDates (no silent drops!)
  let extraIdx = 0;
  while (itemIdx < expanded.length) {
    const dateIso = targetDates[extraIdx % targetDates.length];
    const item = expanded[itemIdx++];
    const list = days[dateIso];
    list.push({
      id: `wk_sp_${dateIso}_${list.length}_${itemIdx}_${nowMs.toString(36)}`,
      workspaceId,
      dateIso,
      position: list.length,
      subject: item.subject,
      title: item.title,
      mins: Math.max(15, Math.min(180, Math.round(item.mins || 45))),
      note: item.note,
      topicId: item.id,
      state: 'PENDING',
      pinned: false,
      logBlockId: null,
      createdAt: nowMs,
      updatedAt: nowMs,
    });
    extraIdx += 1;
  }

  let dayCount = 0;
  let cardCount = 0;
  for (const list of Object.values(days)) {
    if (list.length > 0) dayCount += 1;
    cardCount += list.length;
  }
  return { days, dayCount, cardCount, capacity, overflowCount, requiredDaily, preservedPinnedCount };
}
