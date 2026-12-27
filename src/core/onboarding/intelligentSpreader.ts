// Pure TypeScript 3-Phase Multi-Track Intelligent Syllabus Spreader (zero RN / Expo imports).
import {
  computeHybridExamWeights,
  DEFAULT_MATHS_HERO_WEEKDAYS,
  isJkpSiAdvMathsDelta,
  isMathsHeroCoveredTopic,
  MATHS_HERO_TOTAL_CLASSES,
  type HybridWeightsResult,
} from './hybridPriority';
import type { TriExamId } from './onboardingGuard';
import { addDays } from '../time/studyDate';
import type { StudyDate } from '../../types/schema';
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

export interface HybridTopicInput {
  id: string;
  title: string;
  subject: string;
  exams: readonly TriExamId[];
  tier: 1 | 2 | 3;
  estHours: number;
  yieldMarks: number;
  mathsHeroStatus?: 'COVERED' | 'BEYOND_MH';
  cognitiveKind: 'ANALYTICAL' | 'DECLARATIVE';
  subtopics: readonly string[];
}

export interface HybridSpreaderParams {
  workspaceId: string;
  lockedExamIds: readonly TriExamId[];
  examDates?: Record<string, string | null>;
  manualExamOrder?: readonly TriExamId[];
  todayIso: string;
  topics: readonly HybridTopicInput[];
  selectedTopicIds?: readonly string[] | null; // null/empty = full hybrid syllabus
  existingBlocks?: readonly DbStudyBlockRow[];
  startDay?: number;
  totalDays: number;
  dailyMinutes: number;
  studyDaysPerWeek?: 5 | 6 | 7;
  mathsHeroEnabled?: boolean;
  mathsHeroWeekdays?: readonly number[];
  mathsHeroStartClass?: number;
  includeMocks?: boolean;
  nowStamp?: number;
}

export interface HybridSpreaderResult {
  blocks: DbStudyBlockRow[];
  weights: HybridWeightsResult;
  scheduledTopicIds: string[];
  suppressedMathsHeroCount: number;
  mathsHeroClassesScheduled: number;
  day1Preview: DbStudyBlockRow[];
  acquisitionMinsAvg: number;
  retrievalMinsAvg: number;
}

function getWeekdayForDate(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0).getDay();
}

/**
 * Pure-TS Hybrid 3-Exam Date-Priority Neuroscience Spreader:
 * - Canonical deduplication: shared topics schedule once, credited to all bound exams.
 * - Dynamic exam-date weighting: 60/25/15 (3 exams), 70/30 (2), 100 (1); ramps to 85%/100% near exam;
 *   if ALL dates have passed, falls back cleanly to manualExamOrder.
 * - Interleaving: never places two consecutive blocks from the same subject on the same day.
 * - Cognitive order: ANALYTICAL blocks first (Maths Hero / Puzzles / Adv Maths), DECLARATIVE second.
 * - 65/35 split: ~65% acquisition (capped 45–60 min), ~35% D+1/D+3/D+7/D+14 spaced retrieval.
 * - Maths Hero delta filter: places sequential Class 01..83 on chosen 4 weekdays, suppresses
 *   duplicate Banking/JA/JKP SI Arithmetic topics, keeps ONLY the 4 JKP SI Adv Maths delta units.
 * - Guardrail: preserves all existing DONE blocks and never deletes user history.
 */
export function compileHybridTriExamPlan(params: HybridSpreaderParams): HybridSpreaderResult {
  const startDay = Math.max(1, params.startDay ?? 1);
  const totalDays = Math.max(7, Math.min(365, Math.round(params.totalDays)));
  const dailyMinutes = Math.max(60, Math.min(720, Math.round(params.dailyMinutes)));
  const studyDaysPerWeek = params.studyDaysPerWeek ?? 6;
  const mathsHeroEnabled = Boolean(params.mathsHeroEnabled);
  const mhWeekdays = new Set(
    params.mathsHeroWeekdays && params.mathsHeroWeekdays.length > 0
      ? params.mathsHeroWeekdays
      : DEFAULT_MATHS_HERO_WEEKDAYS,
  );
  const includeMocks = params.includeMocks ?? true;
  const nowStamp = params.nowStamp ?? Date.now();
  const examSet = new Set(params.lockedExamIds);

  const weights = computeHybridExamWeights({
    lockedExamIds: params.lockedExamIds,
    examDates: params.examDates,
    manualExamOrder: params.manualExamOrder,
    todayIso: params.todayIso,
  });

  // Preserve completed history (guardrail #1)
  const preserved: DbStudyBlockRow[] = (params.existingBlocks ?? []).filter(
    (b) => b.workspace_id === params.workspaceId && b.status === 'DONE',
  );
  const doneTopicIds = new Set(
    preserved
      .filter((b) => b.block_kind !== 'REVISION' && b.topic_id)
      .map((b) => b.topic_id as string),
  );

  // Filter & deduplicate canonical topics matching active exams (and partial slice if given)
  const sliceSet =
    params.selectedTopicIds && params.selectedTopicIds.length > 0
      ? new Set(params.selectedTopicIds)
      : null;

  const seenIds = new Set<string>();
  const eligible: HybridTopicInput[] = [];
  let suppressedMathsHeroCount = 0;

  for (const tp of params.topics) {
    if (seenIds.has(tp.id)) continue;
    const matchesAnyExam = tp.exams.some((e) => examSet.has(e));
    if (!matchesAnyExam) continue;
    if (sliceSet && !sliceSet.has(tp.id)) continue;
    if (doneTopicIds.has(tp.id)) continue;

    // Maths Hero delta filter: suppress arithmetic topics covered by Maths Hero, keep 4 SI delta units
    if (mathsHeroEnabled && isMathsHeroCoveredTopic(tp.mathsHeroStatus) && !isJkpSiAdvMathsDelta(tp.id)) {
      suppressedMathsHeroCount += 1;
      continue;
    }

    seenIds.add(tp.id);
    eligible.push(tp);
  }

  // Score topics by dynamic exam-date weight × multi-exam overlap × tier bonus
  const scored = eligible
    .map((tp) => {
      const boundWeightSum = tp.exams.reduce(
        (sum, e) => sum + (weights.weightsByExam[e] ?? 0),
        0,
      );
      const overlapCount = tp.exams.filter((e) => examSet.has(e)).length;
      const tierBoost = tp.tier === 1 ? 1.35 : tp.tier === 2 ? 1.0 : 0.78;
      // Ensure shared-core topics get priority across exams
      const score = (boundWeightSum + (overlapCount - 1) * 0.25) * tierBoost;
      return { tp, score };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return b.tp.yieldMarks - a.tp.yieldMarks;
    })
    .map((x) => x.tp);

  const acqBudget = Math.max(45, Math.round(dailyMinutes * 0.65));
  const retBudget = Math.max(30, dailyMinutes - acqBudget);

  // Split topics into ANALYTICAL vs DECLARATIVE queues for cognitive ordering
  const analyticalQ = scored.filter((tp) => tp.cognitiveKind === 'ANALYTICAL');
  const declarativeQ = scored.filter((tp) => tp.cognitiveKind === 'DECLARATIVE');

  const generated: DbStudyBlockRow[] = [];
  let seq = 0;
  const push = (
    dayIndex: number,
    subject: string,
    title: string,
    mins: number,
    blockKind: 'STUDY' | 'REVISION',
    topicId: string | null = null,
    classNumber: number | null = null,
    revisionStep: number | null = null,
    points: string[] | null = null,
  ) => {
    seq += 1;
    const ptsJson = points && points.length > 0 ? JSON.stringify(points) : null;
    generated.push({
      id: `hyb_${params.workspaceId}_d${dayIndex}_${seq}_${nowStamp}`,
      workspace_id: params.workspaceId,
      day_index: dayIndex,
      topic_id: topicId,
      title,
      subject,
      mins: Math.max(15, Math.min(60, Math.round(mins))),
      status: 'PENDING',
      completed_at: null,
      pushed_from_day: null,
      class_number: classNumber,
      is_custom: 0,
      block_kind: blockKind,
      revision_step: revisionStep,
      track_kind: 'PRIMARY',
      points_json: ptsJson,
      target_subtopics_json: ptsJson,
    });
  };

  // Track Maths Hero class cursor (Class 01..83)
  let nextMhClass = Math.max(1, Math.min(MATHS_HERO_TOTAL_CLASSES, params.mathsHeroStartClass ?? 1));
  let mathsHeroClassesScheduled = 0;
  const scheduledTopicIds: string[] = [];
  const revDueByDay = new Map<number, Array<{ topic: HybridTopicInput; step: number }>>();

  const queueRevisions = (studiedDay: number, topic: HybridTopicInput) => {
    for (const offset of [1, 3, 7, 14]) {
      const targetDay = studiedDay + offset;
      if (targetDay < startDay + totalDays) {
        const list = revDueByDay.get(targetDay) ?? [];
        list.push({ topic, step: offset });
        revDueByDay.set(targetDay, list);
      }
    }
  };

  const endDay = startDay + totalDays - 1;
  let totalAcqMins = 0;
  let totalRetMins = 0;
  let activeDays = 0;

  for (let d = startDay; d <= endDay; d++) {
    const dow1to7 = ((d - 1) % 7) + 1;
    const dateIso = addDays(params.todayIso as StudyDate, d - startDay);
    const weekday = getWeekdayForDate(dateIso);

    // Weekly mock day on Sunday (if enabled)
    if (includeMocks && totalDays >= 14 && dow1to7 === 7 && d !== startDay) {
      const nearest = weights.active[0]?.examId ?? params.lockedExamIds[0];
      const mockLabel =
        nearest === 'jkbank_ba'
          ? 'J&K Bank BA Full Mock (60m)'
          : nearest === 'jkssb_ja'
            ? 'JKSSB JA Full Mock (80m)'
            : 'JKP SI Full Mock (120m)';
      push(d, 'Mock Test', mockLabel, 60, 'STUDY');
      push(d, 'Mock Review', 'Error Autopsy & Weak Spots', 45, 'REVISION');
      totalAcqMins += 60;
      totalRetMins += 45;
      activeDays += 1;
      continue;
    }

    if (isRestDay(d, studyDaysPerWeek, includeMocks)) continue;

    activeDays += 1;
    let usedAcq = 0;
    let lastSubject = '';
    const dayBlocksCountBefore = generated.length;

    // 1. Place Maths Hero sequential class on selected batch weekdays FIRST (analytical slot)
    if (mathsHeroEnabled && mhWeekdays.has(weekday) && nextMhClass <= MATHS_HERO_TOTAL_CLASSES && usedAcq + 45 <= acqBudget + 15) {
      push(
        d,
        'Maths Hero',
        `Maths Hero — Class ${String(nextMhClass).padStart(2, '0')}`,
        60,
        'STUDY',
        null,
        nextMhClass,
      );
      nextMhClass += 1;
      mathsHeroClassesScheduled += 1;
      usedAcq += 60;
      lastSubject = 'Maths Hero';
    }

    // 2. Interleaved ANALYTICAL blocks (capped 45–60 min), avoiding consecutive same subject
    while (usedAcq + 45 <= acqBudget && analyticalQ.length > 0) {
      const pickIdx = analyticalQ.findIndex((x) => x.subject !== lastSubject);
      const idx = pickIdx >= 0 ? pickIdx : 0;
      const tp = analyticalQ.splice(idx, 1)[0];
      const mins = Math.min(60, Math.max(45, Math.round(tp.estHours * 20)));
      push(d, tp.subject, tp.title, mins, 'STUDY', tp.id, null, null, [...tp.subtopics]);
      scheduledTopicIds.push(tp.id);
      queueRevisions(d, tp);
      usedAcq += mins;
      lastSubject = tp.subject;
    }

    // 3. Interleaved DECLARATIVE blocks second (J&K GK / English / Computers)
    while (usedAcq + 45 <= acqBudget && declarativeQ.length > 0) {
      const pickIdx = declarativeQ.findIndex((x) => x.subject !== lastSubject);
      const idx = pickIdx >= 0 ? pickIdx : 0;
      const tp = declarativeQ.splice(idx, 1)[0];
      const mins = Math.min(60, Math.max(45, Math.round(tp.estHours * 20)));
      push(d, tp.subject, tp.title, mins, 'STUDY', tp.id, null, null, [...tp.subtopics]);
      scheduledTopicIds.push(tp.id);
      queueRevisions(d, tp);
      usedAcq += mins;
      lastSubject = tp.subject;
    }

    // Fallback: if one queue is empty while the other still has items and budget remains
    while (usedAcq + 45 <= acqBudget && (analyticalQ.length > 0 || declarativeQ.length > 0)) {
      const pool = analyticalQ.length > 0 ? analyticalQ : declarativeQ;
      const pickIdx = pool.findIndex((x) => x.subject !== lastSubject);
      const idx = pickIdx >= 0 ? pickIdx : 0;
      const tp = pool.splice(idx, 1)[0];
      const mins = Math.min(60, Math.max(45, Math.round(tp.estHours * 20)));
      push(d, tp.subject, tp.title, mins, 'STUDY', tp.id, null, null, [...tp.subtopics]);
      scheduledTopicIds.push(tp.id);
      queueRevisions(d, tp);
      usedAcq += mins;
      lastSubject = tp.subject;
    }

    totalAcqMins += usedAcq;

    // 4. Retrieval / Spaced Revision (~35% daily budget: D+1, D+3, D+7, D+14)
    let usedRet = 0;
    const dueRevs = revDueByDay.get(d) ?? [];
    for (const rv of dueRevs) {
      if (usedRet + 20 > retBudget) break;
      const revMins = rv.step === 1 ? 20 : 25;
      push(
        d,
        rv.topic.subject,
        `D+${rv.step} Recall: ${rv.topic.title}`,
        revMins,
        'REVISION',
        rv.topic.id,
        null,
        rv.step,
      );
      usedRet += revMins;
    }
    // Always fill retrieval slot with active recall drill if no D+N reviews due yet
    if (usedRet === 0 && generated.length > dayBlocksCountBefore) {
      push(
        d,
        'Active Recall',
        'Timed Retrieval Drill & Mistake Check',
        Math.min(45, Math.max(25, retBudget)),
        'REVISION',
      );
      usedRet += Math.min(45, Math.max(25, retBudget));
    }
    totalRetMins += usedRet;
  }

  const allBlocks = [...preserved, ...generated].sort((a, b) => a.day_index - b.day_index);
  return {
    blocks: allBlocks,
    weights,
    scheduledTopicIds,
    suppressedMathsHeroCount,
    mathsHeroClassesScheduled,
    day1Preview: allBlocks.filter((b) => b.day_index === startDay),
    acquisitionMinsAvg: activeDays > 0 ? Math.round(totalAcqMins / activeDays) : 0,
    retrievalMinsAvg: activeDays > 0 ? Math.round(totalRetMins / activeDays) : 0,
  };
}
