// Pure TypeScript 3-Phase Multi-Track Intelligent Syllabus Spreader (zero RN / Expo imports).
import type { DbStudyBlockRow } from '../../db/repository';
import {
  computePhaseBreakdown,
  type PhaseBreakdown,
  type TrackKind,
} from './durationRecommender';

export interface SpreaderTopicInput {
  id: string;
  title: string;
  subject: string;
  estHours?: number;
  classNumber?: number | null;
  trackKind: TrackKind;
}

export interface SpreaderParams {
  workspaceId: string;
  topics: readonly SpreaderTopicInput[];
  existingBlocks?: readonly DbStudyBlockRow[];
  startDay?: number;
  totalDays: number;
  dailyMinutes: number;
  sideTrackDailyMinutes?: number;
  studyDaysPerWeek?: 5 | 6 | 7;
  includeMocks?: boolean;
  revisionOffsets?: readonly number[];
  nowStamp?: number;
}

export interface SpreaderResult {
  blocks: DbStudyBlockRow[];
  phases: PhaseBreakdown;
  startDay: number;
  endDay: number;
  coverageEndDay: number;
  consolidationEndDay: number;
  primaryTopicsScheduled: number;
  sideTopicsScheduled: number;
  totalBlocks: number;
  day1Preview: DbStudyBlockRow[];
}

function isRestDay(dayIndex: number, studyDaysPerWeek: 5 | 6 | 7, includeMocks: boolean): boolean {
  const dow = ((dayIndex - 1) % 7) + 1; // 1..7
  if (studyDaysPerWeek === 7) return false;
  if (studyDaysPerWeek === 6) {
    if (dow === 7) return !includeMocks; // allow weekly mock on day 7 if mocks on
    return false;
  }
  // 5 study days/week: days 6 & 7 rest (unless mock day)
  if (dow === 7 && includeMocks) return false;
  return dow >= 6;
}

function roundRobinBySubject(items: readonly SpreaderTopicInput[]): SpreaderTopicInput[] {
  const bySub = new Map<string, SpreaderTopicInput[]>();
  for (const item of items) {
    const q = bySub.get(item.subject);
    if (q) q.push(item);
    else bySub.set(item.subject, [item]);
  }
  const subjects = Array.from(bySub.keys());
  const out: SpreaderTopicInput[] = [];
  const cursors = new Map<string, number>();
  let progressed = true;
  while (progressed) {
    progressed = false;
    for (const sub of subjects) {
      const q = bySub.get(sub) ?? [];
      const cur = cursors.get(sub) ?? 0;
      if (cur < q.length) {
        out.push(q[cur]);
        cursors.set(sub, cur + 1);
        progressed = true;
      }
    }
  }
  return out;
}

function clampBlockMins(estHours?: number, fallback = 45): number {
  if (!estHours || !Number.isFinite(estHours) || estHours <= 0) return fallback;
  const mins = Math.round(estHours * 35); // realistic single-block chunk
  return Math.max(25, Math.min(90, mins));
}

/**
 * Compiles a complete, zero-drop 3-phase multi-track study plan across exact `totalDays`:
 * - Phase 1 (Coverage + Spaced Revision + Optional Weekly Mocks): ~75–80% of days
 * - Phase 2 (Full Revision & Mock Consolidation): ~10–15% of days
 * - Phase 3 (Final Taper — high-yield recall only, zero new STUDY topics): ~5–10% of days
 * Preserves all DONE and custom blocks when re-spreading an existing workspace.
 */
export function compileIntelligentPlan(params: SpreaderParams): SpreaderResult {
  const {
    workspaceId,
    topics,
    existingBlocks = [],
    totalDays,
    dailyMinutes,
    sideTrackDailyMinutes = 0,
    studyDaysPerWeek = 7,
    includeMocks = true,
    nowStamp = Date.now(),
  } = params;

  const startDay = Math.max(1, Math.floor(params.startDay ?? 1));
  const safeTotalDays = Math.max(7, Math.min(365, Math.round(totalDays)));
  const phases = computePhaseBreakdown(safeTotalDays, includeMocks);

  const coverageEndDay = startDay + phases.coverageDays - 1;
  const consolidationEndDay = coverageEndDay + phases.consolidationDays;
  const endDay = startDay + safeTotalDays - 1;

  // Preserve DONE & custom blocks untouched
  const preserved = existingBlocks.filter(
    (b) =>
      b.workspace_id === workspaceId &&
      (b.status === 'DONE' || (b.is_custom ?? 0) === 1),
  );
  const doneTopicIds = new Set(
    preserved
      .filter((b) => b.status === 'DONE' && b.topic_id)
      .map((b) => b.topic_id as string),
  );

  const pendingPrimary = roundRobinBySubject(
    topics.filter((t) => t.trackKind === 'PRIMARY' && !doneTopicIds.has(t.id)),
  );
  const pendingSide = roundRobinBySubject(
    topics.filter((t) => t.trackKind === 'SIDE' && !doneTopicIds.has(t.id)),
  );

  const generated: DbStudyBlockRow[] = [];
  let seq = 0;
  const pushBlock = (
    dayIndex: number,
    subject: string,
    title: string,
    mins: number,
    trackKind: TrackKind,
    blockKind: 'STUDY' | 'REVISION',
    topicId: string | null = null,
    classNumber: number | null = null,
  ) => {
    seq += 1;
    generated.push({
      id: `ip_${workspaceId}_d${dayIndex}_${seq}_${nowStamp}`,
      workspace_id: workspaceId,
      day_index: dayIndex,
      topic_id: topicId,
      title,
      subject,
      mins: Math.max(15, Math.min(180, Math.round(mins))),
      status: 'PENDING',
      completed_at: null,
      pushed_from_day: null,
      class_number: classNumber,
      is_custom: 0,
      block_kind: blockKind,
      revision_step: null,
      track_kind: trackKind,
    });
  };

  // --- Gather active study days & mock days in Phase 1 ---
  const p1StudyDays: number[] = [];
  const p1MockDays = new Set<number>();
  for (let d = startDay; d <= coverageEndDay; d++) {
    const dow = ((d - 1) % 7) + 1;
    const isWeeklyMock = includeMocks && safeTotalDays >= 14 && dow === 7 && d !== startDay;
    if (isWeeklyMock) {
      p1MockDays.add(d);
      continue;
    }
    if (!isRestDay(d, studyDaysPerWeek, includeMocks)) {
      p1StudyDays.push(d);
    }
  }
  // Guarantee at least 1 study day in Phase 1 even if days are ultra-tight
  if (p1StudyDays.length === 0) {
    p1StudyDays.push(startDay);
    p1MockDays.delete(startDay);
  }

  // Schedule weekly mocks in Phase 1
  for (const md of Array.from(p1MockDays).sort((a, b) => a - b)) {
    const mockMins = Math.max(45, Math.min(120, Math.round(dailyMinutes * 0.45)));
    const reviewMins = Math.max(30, Math.min(90, Math.round(dailyMinutes * 0.3)));
    pushBlock(md, 'Mock Test', 'Full Mock Test (Timed)', mockMins, 'PRIMARY', 'STUDY');
    pushBlock(md, 'Mock Review', 'Error Analysis & Weak Topics', reviewMins, 'PRIMARY', 'REVISION');
  }

  // Zero-drop distribution of PRIMARY topics across p1StudyDays
  if (pendingPrimary.length > 0) {
    const totalSlots = p1StudyDays.length;
    const basePerDay = Math.floor(pendingPrimary.length / totalSlots);
    let remainder = pendingPrimary.length % totalSlots;
    let cursor = 0;

    for (let i = 0; i < totalSlots; i++) {
      const day = p1StudyDays[i];
      const count = basePerDay + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;

      const dayPrimarySubjects: string[] = [];
      for (let j = 0; j < count && cursor < pendingPrimary.length; j++) {
        const item = pendingPrimary[cursor++];
        const defaultSlotMins = Math.max(
          25,
          Math.min(
            75,
            Math.round(
              Math.max(60, dailyMinutes - (pendingSide.length > 0 ? sideTrackDailyMinutes : 0)) /
                Math.max(1, count),
            ),
          ),
        );
        const mins = count <= 2 ? clampBlockMins(item.estHours, defaultSlotMins) : defaultSlotMins;
        pushBlock(
          day,
          item.subject,
          item.title,
          mins,
          'PRIMARY',
          'STUDY',
          item.id,
          item.classNumber ?? null,
        );
        if (!dayPrimarySubjects.includes(item.subject)) dayPrimarySubjects.push(item.subject);
      }

      // Weave spaced revision every 3rd study day in Phase 1 (after initial learning)
      if (i >= 2 && (i + 1) % 3 === 0 && dayPrimarySubjects.length > 0) {
        const revSub = dayPrimarySubjects[0];
        pushBlock(
          day,
          revSub,
          `Spaced Revision: ${revSub} recall`,
          25,
          'PRIMARY',
          'REVISION',
        );
      }
    }
  }

  // Zero-drop distribution of SIDE track topics across Phase 1 (at tail of each study day)
  if (pendingSide.length > 0) {
    const sideDays = [...p1StudyDays];
    const totalSlots = sideDays.length;
    const basePerDay = Math.floor(pendingSide.length / totalSlots);
    let remainder = pendingSide.length % totalSlots;
    let cursor = 0;
    const safeSideBudget = sideTrackDailyMinutes > 0 ? sideTrackDailyMinutes : 45;

    for (let i = 0; i < totalSlots; i++) {
      const day = sideDays[i];
      const count = basePerDay + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;
      for (let j = 0; j < count && cursor < pendingSide.length; j++) {
        const item = pendingSide[cursor++];
        const mins = Math.max(20, Math.min(90, Math.round(safeSideBudget / Math.max(1, count))));
        pushBlock(
          day,
          item.subject,
          item.title,
          mins,
          'SIDE',
          'STUDY',
          item.id,
          item.classNumber ?? null,
        );
      }
    }
  }

  // --- Phase 2: Consolidation (Full-Subject Revision + Mocks) ---
  const primarySubjects = Array.from(new Set(topics.filter((t) => t.trackKind === 'PRIMARY').map((t) => t.subject)));
  const sideSubjects = Array.from(new Set(topics.filter((t) => t.trackKind === 'SIDE').map((t) => t.subject)));
  const fallbackSubjects = primarySubjects.length > 0 ? primarySubjects : ['General'];

  for (let d = coverageEndDay + 1; d <= consolidationEndDay; d++) {
    const offset = d - (coverageEndDay + 1);
    const isMockDay = includeMocks && (offset % 3 === 0 || d === consolidationEndDay);
    if (isMockDay) {
      pushBlock(
        d,
        'Mock Test',
        'Consolidation Full Mock Test',
        Math.max(45, Math.min(120, Math.round(dailyMinutes * 0.45))),
        'PRIMARY',
        'REVISION',
      );
      pushBlock(
        d,
        'Mock Review',
        'Deep Error Analysis & Weak Topics',
        Math.max(30, Math.min(90, Math.round(dailyMinutes * 0.35))),
        'PRIMARY',
        'REVISION',
      );
    } else {
      const s1 = fallbackSubjects[offset % fallbackSubjects.length];
      pushBlock(d, s1, `Full Revision: ${s1}`, 50, 'PRIMARY', 'REVISION');
      if (fallbackSubjects.length > 1) {
        const s2 = fallbackSubjects[(offset + 1) % fallbackSubjects.length];
        pushBlock(d, s2, `Practice & Weak Areas: ${s2}`, 45, 'PRIMARY', 'REVISION');
      }
    }
    if (sideSubjects.length > 0) {
      const ss = sideSubjects[offset % sideSubjects.length];
      pushBlock(d, ss, `Review & Practice: ${ss}`, 35, 'SIDE', 'REVISION');
    }
  }

  // --- Phase 3: Taper (Light recall only — ZERO new STUDY blocks) ---
  for (let d = consolidationEndDay + 1; d <= endDay; d++) {
    const offset = d - (consolidationEndDay + 1);
    const sub = fallbackSubjects[offset % fallbackSubjects.length];
    const isLastDay = d === endDay;
    pushBlock(
      d,
      sub,
      isLastDay ? 'Final Light Recall & Early Rest' : `Taper Recall: ${sub} key notes`,
      isLastDay ? 30 : 40,
      'PRIMARY',
      'REVISION',
    );
  }

  const allBlocks = [...preserved, ...generated].sort(
    (a, b) => a.day_index - b.day_index || (a.track_kind === 'SIDE' ? 1 : 0) - (b.track_kind === 'SIDE' ? 1 : 0),
  );
  const day1Preview = allBlocks.filter((b) => b.day_index === startDay);

  return {
    blocks: allBlocks,
    phases,
    startDay,
    endDay,
    coverageEndDay,
    consolidationEndDay,
    primaryTopicsScheduled: pendingPrimary.length,
    sideTopicsScheduled: pendingSide.length,
    totalBlocks: generated.length,
    day1Preview,
  };
}
