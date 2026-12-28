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
import {
  computeTopicPartCount,
  formatPartTitle,
} from '../topicContinuity';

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

  // Zero-drop distribution of PRIMARY topics across p1StudyDays:
  // Strict max 1 active topic per subject per day; multi-hour topics run continuously Part 1/N -> Part N/N.
  if (pendingPrimary.length > 0) {
    const bySubject = new Map<string, Array<{ item: SpreaderTopicInput; part: number; totalParts: number; title: string; mins: number }>>();
    const subjectList: string[] = [];
    const seenPrimary = new Set<string>();
    const rawPrimary = topics.filter((t) => t.trackKind === 'PRIMARY' && !doneTopicIds.has(t.id));
    for (const item of rawPrimary) {
      if (seenPrimary.has(item.id)) continue;
      seenPrimary.add(item.id);
      if (!bySubject.has(item.subject)) {
        bySubject.set(item.subject, []);
        subjectList.push(item.subject);
      }
      const perSubDaily = Math.max(
        35,
        Math.round(
          Math.max(60, dailyMinutes - (pendingSide.length > 0 ? sideTrackDailyMinutes : 0)) /
            Math.max(1, Math.min(3, new Set(rawPrimary.map((x) => x.subject)).size)),
        ),
      );
      const totalParts = computeTopicPartCount(item.estHours, perSubDaily);
      const mins = Math.max(30, Math.min(75, clampBlockMins(item.estHours, perSubDaily)));
      const list = bySubject.get(item.subject)!;
      for (let p = 1; p <= totalParts; p++) {
        list.push({
          item,
          part: p,
          totalParts,
          title: formatPartTitle(item.title, p, totalParts),
          mins,
        });
      }
    }

    const totalSlots = p1StudyDays.length;
    const cursors = new Map<string, number>();
    const maxSubjectsPerDay = Math.max(
      1,
      Math.min(subjectList.length, Math.max(1, Math.floor(Math.max(60, dailyMinutes) / 45))),
    );

    // Fill each day with at most 1 active topic per subject in continuous part order
    for (let i = 0; i < totalSlots; i++) {
      const day = p1StudyDays[i];
      const usedSubjectsToday = new Set<string>();
      const dayPrimarySubjects: string[] = [];
      for (let sIdx = 0; sIdx < subjectList.length; sIdx++) {
        if (dayPrimarySubjects.length >= maxSubjectsPerDay && i < totalSlots - 1) break;
        const sub = subjectList[(sIdx + (i % Math.max(1, subjectList.length))) % subjectList.length];
        if (usedSubjectsToday.has(sub)) continue;
        const q = bySubject.get(sub) ?? [];
        const cur = cursors.get(sub) ?? 0;
        if (cur >= q.length) continue;
        const entry = q[cur];
        cursors.set(sub, cur + 1);
        usedSubjectsToday.add(sub);
        pushBlock(
          day,
          entry.item.subject,
          entry.title,
          entry.mins,
          'PRIMARY',
          'STUDY',
          entry.item.id,
          entry.item.classNumber ?? null,
        );
        dayPrimarySubjects.push(sub);
      }

      // Weave spaced revision every 3rd study day in Phase 1 (only when subject isn't overloaded)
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

    // Zero-drop guarantee: if any parts remain past p1StudyDays, append sequentially on remaining days
    // keeping strictly 1 topic per subject per day.
    let overflowOffset = 1;
    while (subjectList.some((sub) => (cursors.get(sub) ?? 0) < (bySubject.get(sub)?.length ?? 0))) {
      const overflowDay = Math.min(endDay, coverageEndDay + overflowOffset);
      for (const sub of subjectList) {
        const q = bySubject.get(sub) ?? [];
        const cur = cursors.get(sub) ?? 0;
        if (cur >= q.length) continue;
        const entry = q[cur];
        cursors.set(sub, cur + 1);
        pushBlock(
          overflowDay,
          entry.item.subject,
          entry.title,
          entry.mins,
          'PRIMARY',
          'STUDY',
          entry.item.id,
          entry.item.classNumber ?? null,
        );
      }
      overflowOffset += 1;
      if (overflowOffset > 365) break;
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

export interface HybridTrustReport {
  totalEligibleTopics: number;
  scheduledTopicsCount: number;
  partiallyScheduledTopicIds: string[];
  unscheduledTopicIds: string[];
  isZeroDrop: boolean;
  totalChunksCreated: number;
  revisionsQueued: number;
  revisionsRolledOver: number;
  requiredDailyMins: number;
  activeStudyDays: number;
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
  trustReport: HybridTrustReport;
}

interface HybridChunk {
  topic: HybridTopicInput;
  partIndex: number; // 1-based
  totalParts: number;
  title: string;
  mins: number;
  points: string[];
}

function splitTopicIntoChunks(tp: HybridTopicInput): HybridChunk[] {
  const totalParts = computeTopicPartCount(tp.estHours, 50);
  const targetMins = Math.max(45, Math.min(220, Math.round(tp.estHours * 35)));
  // Keep FULL subtopic list as an optional lecture-order checklist on every part (never force rigid slices!)
  const subList = [...tp.subtopics];
  if (totalParts === 1) {
    return [
      {
        topic: tp,
        partIndex: 1,
        totalParts: 1,
        title: formatPartTitle(tp.title, 1, 1),
        mins: Math.min(60, Math.max(40, Math.round(tp.estHours * 28))),
        points: subList,
      },
    ];
  }
  const perPartMins = Math.min(60, Math.max(40, Math.round(targetMins / totalParts)));
  const chunks: HybridChunk[] = [];
  for (let p = 0; p < totalParts; p++) {
    chunks.push({
      topic: tp,
      partIndex: p + 1,
      totalParts,
      title: formatPartTitle(tp.title, p + 1, totalParts),
      mins: perPartMins,
      points: subList,
    });
  }
  return chunks;
}

function getWeekdayForDate(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0).getDay();
}

/**
 * Pure-TS Hybrid 3-Exam Date-Priority Neuroscience Spreader (v2 — Zero-Drop + Chunking + Phase Shift):
 * - Canonical deduplication: shared topics schedule once, credited to all bound exams.
 * - Multi-session chunking: topics >= 3.0h split into Part 1/k..Part k/k (40–60m) with exact points_json.
 * - Per-day dynamic exam-date weighting: recomputes proximity weights on EACH day `d`, so once Exam #1
 *   passes, Exam #1 exclusive topics deprioritize immediately and Exam #2 surges to 70%/100%.
 * - Interleaving: never places two consecutive blocks from the same subject on the same day.
 * - Cognitive order: ANALYTICAL chunks first (Maths Hero / Puzzles / Adv Maths), DECLARATIVE second.
 * - 65/35 split + zero-drop revision rollover: D+1/D+3/D+7/D+14 reviews roll over to next day if tight.
 * - Explicit `trustReport`: exposes exact scheduled/partial/unscheduled counts + `requiredDailyMins`.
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

  // Expand topics into realistic 40–60m chunks
  const allChunks: HybridChunk[] = [];
  const totalPartsByTopic = new Map<string, number>();
  for (const tp of eligible) {
    const chunks = splitTopicIntoChunks(tp);
    totalPartsByTopic.set(tp.id, chunks.length);
    allChunks.push(...chunks);
  }

  const scheduledPartsCount = new Map<string, number>();
  const pendingChunks: HybridChunk[] = [...allChunks];
  const acqBudget = Math.max(45, Math.round(dailyMinutes * 0.65));
  const retBudget = Math.max(30, dailyMinutes - acqBudget);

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
  let revisionsQueued = 0;
  let revisionsRolledOver = 0;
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

  const scoreChunkForDay = (
    chunk: HybridChunk,
    dayWeights: HybridWeightsResult,
    lastSubject: string,
  ): number => {
    const tp = chunk.topic;
    const boundWeightSum = tp.exams.reduce(
      (sum, e) => sum + (dayWeights.weightsByExam[e] ?? 0),
      0,
    );
    const overlapCount = tp.exams.filter(
      (e) => examSet.has(e) && (dayWeights.weightsByExam[e] ?? 0) > 0,
    ).length;
    const tierBoost = tp.tier === 1 ? 1.4 : tp.tier === 2 ? 1.0 : 0.78;
    const interleavePenalty = tp.subject === lastSubject ? -10 : 0;
    const yieldTiebreak = tp.yieldMarks * 0.01;
    // Slight preference to finish a started multi-part topic before opening lots of new ones
    const continuityBoost = chunk.partIndex > 1 ? 0.12 : 0;
    return (
      (boundWeightSum + Math.max(0, overlapCount - 1) * 0.25 + continuityBoost) * tierBoost +
      yieldTiebreak +
      interleavePenalty
    );
  };

  const pickBestChunk = (
    kind: 'ANALYTICAL' | 'DECLARATIVE' | 'ANY',
    dayWeights: HybridWeightsResult,
    usedSubjectsToday: Set<string>,
    activeTopicBySubject: Map<string, string>,
    remainingAcq: number,
  ): number => {
    let bestIdx = -1;
    let bestScore = -Infinity;
    for (let i = 0; i < pendingChunks.length; i++) {
      const c = pendingChunks[i];
      // HARD RULE: strict max 1 active topic per subject per day (no Syllogism + Coding-Decoding on same day!)
      if (usedSubjectsToday.has(c.topic.subject)) continue;
      // HARD RULE: finish active topic completely (Part 1 -> Part 2 -> Part 3) before starting another topic in that subject!
      const lockedTopicId = activeTopicBySubject.get(c.topic.subject);
      if (lockedTopicId && lockedTopicId !== c.topic.id) continue;
      // Enforce part ordering: Part 2 only eligible after Part 1 is scheduled
      const doneParts = scheduledPartsCount.get(c.topic.id) ?? 0;
      if (c.partIndex !== doneParts + 1) continue;
      if (kind !== 'ANY' && c.topic.cognitiveKind !== kind) continue;
      if (c.mins > remainingAcq + 15) continue;
      const sc = scoreChunkForDay(c, dayWeights, '');
      // Strong continuity preference for continuing an already-started topic
      const finalScore = sc + (lockedTopicId === c.topic.id ? 100 : 0);
      if (finalScore > bestScore) {
        bestScore = finalScore;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  const activeTopicBySubject = new Map<string, string>();
  const endDay = startDay + totalDays - 1;
  let totalAcqMins = 0;
  let totalRetMins = 0;
  let activeDays = 0;
  let totalChunkMinsDemand = 0;
  for (const c of allChunks) totalChunkMinsDemand += c.mins;

  for (let d = startDay; d <= endDay; d++) {
    const dow1to7 = ((d - 1) % 7) + 1;
    const dateIso = addDays(params.todayIso as StudyDate, d - startDay);
    const weekday = getWeekdayForDate(dateIso);

    // Dynamic per-day weights so Exam #1 passing automatically promotes Exam #2!
    const dayWeights = computeHybridExamWeights({
      lockedExamIds: params.lockedExamIds,
      examDates: params.examDates,
      manualExamOrder: params.manualExamOrder,
      todayIso: dateIso,
    });
    const nearest = dayWeights.active[0];
    const isFinalExamTaper =
      nearest?.daysLeft !== null && nearest?.daysLeft !== undefined && nearest.daysLeft >= 0 && nearest.daysLeft <= 3;

    // Weekly mock day on Sunday (if enabled)
    if (includeMocks && totalDays >= 14 && dow1to7 === 7 && d !== startDay) {
      const mockExam = nearest?.examId ?? params.lockedExamIds[0];
      const mockLabel =
        mockExam === 'jkbank_ba'
          ? 'J&K Bank BA Full Mock (60m)'
          : mockExam === 'jkssb_ja'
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
    const usedSubjectsToday = new Set<string>();
    const dayBlocksCountBefore = generated.length;

    // 1. Place Maths Hero sequential class on selected batch weekdays FIRST (unless final 3-day taper)
    if (
      !isFinalExamTaper &&
      mathsHeroEnabled &&
      mhWeekdays.has(weekday) &&
      nextMhClass <= MATHS_HERO_TOTAL_CLASSES &&
      usedAcq + 45 <= acqBudget + 15
    ) {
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
      usedSubjectsToday.add('Maths Hero');
    }

    const commitChunk = (c: HybridChunk) => {
      push(d, c.topic.subject, c.title, c.mins, 'STUDY', c.topic.id, null, null, c.points);
      const doneParts = (scheduledPartsCount.get(c.topic.id) ?? 0) + 1;
      scheduledPartsCount.set(c.topic.id, doneParts);
      if (doneParts >= c.totalParts) {
        activeTopicBySubject.delete(c.topic.subject);
        queueRevisions(d, c.topic);
      } else {
        activeTopicBySubject.set(c.topic.subject, c.topic.id);
      }
      usedAcq += c.mins;
      usedSubjectsToday.add(c.topic.subject);
    };

    // 2. ANALYTICAL chunks first (max 1 per subject today), DECLARATIVE second
    if (!isFinalExamTaper) {
      while (usedAcq + 40 <= acqBudget && pendingChunks.length > 0) {
        const idx = pickBestChunk('ANALYTICAL', dayWeights, usedSubjectsToday, activeTopicBySubject, acqBudget - usedAcq);
        if (idx < 0) break;
        const c = pendingChunks.splice(idx, 1)[0];
        commitChunk(c);
      }

      while (usedAcq + 40 <= acqBudget && pendingChunks.length > 0) {
        const idx = pickBestChunk('DECLARATIVE', dayWeights, usedSubjectsToday, activeTopicBySubject, acqBudget - usedAcq);
        if (idx < 0) break;
        const c = pendingChunks.splice(idx, 1)[0];
        commitChunk(c);
      }

      // Honest fallback: fill remaining acquisition budget with any unused subject's ready chunk
      while (usedAcq + 40 <= acqBudget && pendingChunks.length > 0) {
        const idx = pickBestChunk('ANY', dayWeights, usedSubjectsToday, activeTopicBySubject, acqBudget - usedAcq);
        if (idx < 0) break;
        const c = pendingChunks.splice(idx, 1)[0];
        commitChunk(c);
      }
    }

    totalAcqMins += usedAcq;

    // 3. Retrieval / Spaced Revision (~35% daily budget) with zero-drop rollover to next day
    let usedRet = 0;
    const dueRevs = revDueByDay.get(d) ?? [];
    const overflow: Array<{ topic: HybridTopicInput; step: number }> = [];
    for (const rv of dueRevs) {
      const revMins = rv.step === 1 ? 20 : 25;
      if (usedRet + revMins <= retBudget || isFinalExamTaper) {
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
        revisionsQueued += 1;
      } else {
        overflow.push(rv);
      }
    }
    if (overflow.length > 0 && d + 1 <= endDay) {
      const nextList = revDueByDay.get(d + 1) ?? [];
      revDueByDay.set(d + 1, [...overflow, ...nextList]);
      revisionsRolledOver += overflow.length;
    }

    // Only insert generic recall drill when real syllabus work is already caught up for today
    if (usedRet === 0 && (generated.length > dayBlocksCountBefore || isFinalExamTaper)) {
      push(
        d,
        'Active Recall',
        isFinalExamTaper ? 'Final Light Recall & Mistake Notes' : 'Timed Retrieval Drill & Mistake Check',
        Math.min(45, Math.max(25, retBudget)),
        'REVISION',
      );
      usedRet += Math.min(45, Math.max(25, retBudget));
      revisionsQueued += 1;
    }
    totalRetMins += usedRet;
  }

  // Compute honest Plan Trust Report (ZERO silent drops!)
  const scheduledTopicIds: string[] = [];
  const partiallyScheduledTopicIds: string[] = [];
  const unscheduledTopicIds: string[] = [];

  for (const tp of eligible) {
    const needed = totalPartsByTopic.get(tp.id) ?? 1;
    const done = scheduledPartsCount.get(tp.id) ?? 0;
    if (done >= needed) {
      scheduledTopicIds.push(tp.id);
    } else if (done > 0) {
      scheduledTopicIds.push(tp.id);
      partiallyScheduledTopicIds.push(tp.id);
    } else {
      unscheduledTopicIds.push(tp.id);
    }
  }

  const requiredDailyMins =
    activeDays > 0
      ? Math.max(60, Math.ceil((totalChunkMinsDemand / 0.65) / activeDays / 15) * 15)
      : dailyMinutes;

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
    trustReport: {
      totalEligibleTopics: eligible.length,
      scheduledTopicsCount: scheduledTopicIds.length,
      partiallyScheduledTopicIds,
      unscheduledTopicIds,
      isZeroDrop: unscheduledTopicIds.length === 0 && partiallyScheduledTopicIds.length === 0,
      totalChunksCreated: generated.filter((b) => b.block_kind === 'STUDY' && b.topic_id).length,
      revisionsQueued,
      revisionsRolledOver,
      requiredDailyMins,
      activeStudyDays: activeDays,
    },
  };
}
