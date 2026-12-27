// Pure TypeScript weekly truth analytics (zero RN / Expo imports, zero synthetic defaults).
import type { DbCanonicalTopicRow, DbDailyNoteRow, DbStudyBlockRow } from '../../db/repository';

export interface WeeklyTruthReview {
  weekNumber: number;
  hasAnyActivity: boolean;
  totalBlocks: number;
  doneBlocks: number;
  completionPct: number | null; // null when zero scheduled blocks
  plannedMins: number;
  completedMins: number;
  studyStreakDays: number | null; // null when zero DONE blocks exist
  notesLoggedCount: number;
  weakTopicTitles: string[];
}

export function computeWeeklyTruthReview(params: {
  workspaceId: string;
  weekNumber: number;
  todayDayIndex: number;
  blocks: readonly DbStudyBlockRow[];
  dailyNotes: readonly DbDailyNoteRow[];
  topics: readonly DbCanonicalTopicRow[];
}): WeeklyTruthReview {
  const wkStart = (Math.max(1, params.weekNumber) - 1) * 7 + 1;
  const wkEnd = wkStart + 6;

  const wsBlocks = params.blocks.filter((b) => b.workspace_id === params.workspaceId);
  const wkBlocks = wsBlocks.filter((b) => b.day_index >= wkStart && b.day_index <= wkEnd);
  const doneWk = wkBlocks.filter((b) => b.status === 'DONE');

  const plannedMins = wkBlocks.reduce((sum, b) => sum + b.mins, 0);
  const completedMins = doneWk.reduce((sum, b) => sum + b.mins, 0);
  const completionPct =
    wkBlocks.length > 0 ? Math.round((doneWk.length / wkBlocks.length) * 100) : null;

  // Real study-day streak ending at todayDayIndex (or yesterday if today has nothing done yet)
  const doneDays = new Set(
    wsBlocks.filter((b) => b.status === 'DONE').map((b) => b.day_index),
  );
  let studyStreakDays: number | null = null;
  if (doneDays.size > 0) {
    let cursor = doneDays.has(params.todayDayIndex)
      ? params.todayDayIndex
      : doneDays.has(params.todayDayIndex - 1)
        ? params.todayDayIndex - 1
        : -1;
    let streak = 0;
    while (cursor >= 1 && doneDays.has(cursor)) {
      streak += 1;
      cursor -= 1;
    }
    studyStreakDays = streak;
  }

  const wkNotes = params.dailyNotes.filter(
    (n) =>
      n.workspace_id === params.workspaceId &&
      n.day_index >= wkStart &&
      n.day_index <= wkEnd &&
      n.body.trim().length > 0,
  );

  // Pull real weak/shaky topics flagged by diagnostics or notes
  const weakSet = new Set<string>();
  for (const tp of params.topics) {
    if (tp.skipped === 1) continue;
    if (tp.diagnostic_band === 'WEAKNESS' || tp.diagnostic_band === 'SHAKY') {
      weakSet.add(tp.title);
    }
  }
  const weakRe = /\b(struggled|strugld|forgot|weak|confused|hard|doubt|revisit|mushkil)\b/i;
  for (const note of wkNotes) {
    if (!weakRe.test(note.body)) continue;
    for (const tp of params.topics) {
      const firstWord = tp.title.toLowerCase().split(/[\s,(]+/)[0];
      if (firstWord && firstWord.length >= 4 && note.body.toLowerCase().includes(firstWord)) {
        weakSet.add(tp.title);
      }
    }
  }

  return {
    weekNumber: params.weekNumber,
    hasAnyActivity: doneWk.length > 0 || wkNotes.length > 0,
    totalBlocks: wkBlocks.length,
    doneBlocks: doneWk.length,
    completionPct,
    plannedMins,
    completedMins,
    studyStreakDays,
    notesLoggedCount: wkNotes.length,
    weakTopicTitles: Array.from(weakSet).slice(0, 4),
  };
}
