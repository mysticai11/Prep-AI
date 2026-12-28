// Pure TypeScript 3-Phase Multi-Track Intelligent Syllabus Spreader (zero RN / Expo imports).
import {
  buildCalmWeekdayPreset,
  computeHybridExamWeights,
  DEFAULT_MATHS_HERO_WEEKDAYS,
  isJkpSiAdvMathsDelta,
  isMathsHeroCoveredTopic,
  MATHS_HERO_TOTAL_CLASSES,
  type HybridWeightsResult,
} from './hybridPriority';
import type { TriExamId, WeeklyStudyMode } from './onboardingGuard';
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
  startDateIso?: string | null;
  weeklyStudyMode?: WeeklyStudyMode;
  subjectWeekdays?: Record<string, number[]>;
  sequentialSubjectOrder?: readonly string[];
  revisionWeekday?: number;
  enableDailyRecap?: boolean;
  lockedDays?: readonly number[];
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

function getPlanWeekday(baseDateIso: string | null | undefined, dayIndex: number, startDay: number): number {
  if (baseDateIso && /^\d{4}-\d{2}-\d{2}$/.test(baseDateIso)) {
    const iso = addDays(baseDateIso as StudyDate, Math.max(0, dayIndex - startDay));
    return getWeekdayForDate(iso);
  }
  // Fallback when no start date is set: Day 1 = Monday (1)
  return (1 + Math.max(0, dayIndex - 1)) % 7;
}

/**
 * Pure-TS Hybrid 3-Exam Date-Priority Spreader:
 * - Canonical deduplication: shared topics schedule once, credited to all bound exams.
 * - Multi-session chunking: long topics split into Part 1/k..Part k/k (40–60m).
 * - Per-day dynamic exam-date weighting: once Exam #1 passes, Exam #2 takes priority.
 * - User-controlled weekly modes: WEEKLY_TIMETABLE, SEQUENTIAL_SUBJECT, ALL_DAILY using real calendar weekdays.
 * - Calm revision: reserves revisionWeekday (default Sunday) for weekly mock & review + optional 15m Mon–Sat daily recap.
 * - Guardrail: preserves DONE, locked, and custom blocks and skips lockedDays.
 */
export function compileHybridTriExamPlan(params: HybridSpreaderParams): HybridSpreaderResult {
  const startDay = Math.max(1, params.startDay ?? 1);
  const totalDays = Math.max(1, Math.min(365, Math.round(params.totalDays)));
  const dailyMinutes = Math.max(60, Math.min(720, Math.round(params.dailyMinutes)));
  const mathsHeroEnabled = Boolean(params.mathsHeroEnabled);
  const weeklyStudyMode: WeeklyStudyMode = params.weeklyStudyMode ?? 'WEEKLY_TIMETABLE';
  const revisionWeekday =
    typeof params.revisionWeekday === 'number' && params.revisionWeekday >= 0 && params.revisionWeekday <= 6
      ? params.revisionWeekday
      : 0;
  const enableDailyRecap = params.enableDailyRecap ?? true;
  const baseDateIso =
    params.startDateIso && /^\d{4}-\d{2}-\d{2}$/.test(params.startDateIso)
      ? params.startDateIso
      : /^\d{4}-\d{2}-\d{2}$/.test(params.todayIso)
        ? params.todayIso
        : null;
  const lockedDaySet = new Set((params.lockedDays ?? []).map((d) => Math.max(1, Math.floor(d))));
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

  // Preserve completed, locked, and custom history (zero progress loss)
  const preserved: DbStudyBlockRow[] = (params.existingBlocks ?? []).filter(
    (b) =>
      b.workspace_id === params.workspaceId &&
      (b.status === 'DONE' || (b.is_locked ?? 0) === 1 || (b.is_custom ?? 0) === 1),
  );
  const doneTopicIds = new Set(
    preserved
      .filter((b) => b.status === 'DONE' && b.block_kind !== 'REVISION' && b.topic_id)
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

  // Focused 70/20/10 proportional full-horizon stretching:
  // When the user picks a small focused slice over a multi-day horizon (e.g. 2 Reasoning + 2 Quant over 20 days),
  // stretch those exact topics evenly across the whole chosen window instead of dumping them into Days 1–4.
  const endDayPre = startDay + totalDays - 1;
  const candidateStudyDays: Array<{ day: number; weekday: number; dateIso: string }> = [];
  for (let d = startDay; d <= endDayPre; d++) {
    if (lockedDaySet.has(d)) continue;
    const dateIso = baseDateIso
      ? addDays(baseDateIso as StudyDate, d - startDay)
      : addDays(params.todayIso as StudyDate, d - startDay);
    const weekday = getPlanWeekday(baseDateIso, d, startDay);
    if (weekday === revisionWeekday) continue;
    candidateStudyDays.push({ day: d, weekday, dateIso });
  }
  const activeSubjectsForStretch = Array.from(new Set(eligible.map((tp) => tp.subject)));
  const maxTopicsInOneSubject = activeSubjectsForStretch.reduce(
    (mx, sub) => Math.max(mx, eligible.filter((tp) => tp.subject === sub).length),
    0,
  );
  const naturalMaxChunksOneSub = activeSubjectsForStretch.reduce(
    (mx, sub) =>
      Math.max(
        mx,
        allChunks.filter((c) => c.topic.subject === sub).length,
      ),
    0,
  );
  const shouldStretchProportionally =
    sliceSet !== null &&
    eligible.length > 0 &&
    candidateStudyDays.length >= 4 &&
    candidateStudyDays.length > naturalMaxChunksOneSub * 1.4 &&
    totalDays >= 4 &&
    maxTopicsInOneSubject > 0;

  if (shouldStretchProportionally) {
    const stretchTotal = candidateStudyDays.length;
    const mockCount = includeMocks && stretchTotal >= 5 ? Math.max(1, Math.round(stretchTotal * 0.1)) : 0;
    const revCount = stretchTotal >= 4 ? Math.max(1, Math.round(stretchTotal * 0.2)) : 0;
    const learnCount = Math.max(
      maxTopicsInOneSubject,
      stretchTotal - revCount - mockCount,
    );
    const actualRevCount = Math.max(0, Math.min(revCount, stretchTotal - learnCount));
    const actualMockCount = Math.max(0, stretchTotal - learnCount - actualRevCount);

    const learnDays = candidateStudyDays.slice(0, learnCount);
    const practiceDays = candidateStudyDays.slice(learnCount, learnCount + actualRevCount);
    const wrapMockDays = candidateStudyDays.slice(learnCount + actualRevCount);

    const stretchAllSubs = mathsHeroEnabled
      ? ['Maths Hero', ...activeSubjectsForStretch]
      : activeSubjectsForStretch;
    const presetMap = buildCalmWeekdayPreset(
      stretchAllSubs,
      mathsHeroEnabled,
      Array.from(mhWeekdays),
      revisionWeekday,
    );
    const effWeekdays: Record<string, number[]> = { ...presetMap };
    if (params.subjectWeekdays) {
      for (const [sub, days] of Object.entries(params.subjectWeekdays)) {
        effWeekdays[sub] = days;
      }
    }
    const effMhSet = new Set(
      params.subjectWeekdays && 'Maths Hero' in params.subjectWeekdays
        ? params.subjectWeekdays['Maths Hero']
        : Array.from(mhWeekdays),
    );
    const acqBudgetS = Math.max(45, Math.round(dailyMinutes * 0.65));
    const retBudgetS = Math.max(25, dailyMinutes - acqBudgetS);

    const gen: DbStudyBlockRow[] = [];
    let seqS = 0;
    const pushS = (
      dayIndex: number,
      subject: string,
      title: string,
      mins: number,
      blockKind: 'STUDY' | 'REVISION',
      topicId: string | null = null,
      classNumber: number | null = null,
    ) => {
      seqS += 1;
      gen.push({
        id: `hyb_${params.workspaceId}_d${dayIndex}_${seqS}_${nowStamp}`,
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
        revision_step: null,
        track_kind: 'PRIMARY',
      });
    };

    const isSubPaused = (sub: string) =>
      Array.isArray(effWeekdays[sub]) && effWeekdays[sub].length === 0;
    const isSubOnDay = (sub: string, wd: number): boolean => {
      if (weeklyStudyMode === 'ALL_DAILY') return true;
      if (weeklyStudyMode === 'SEQUENTIAL_SUBJECT') return true;
      const list = effWeekdays[sub];
      if (!list) return true;
      if (list.length === 0) return false;
      return list.includes(wd);
    };

    // Build per-subject stretched session queues across learnDays
    const subjectDayMap = new Map<string, typeof learnDays>();
    for (const sub of activeSubjectsForStretch) {
      if (isSubPaused(sub)) continue;
      let matchingDays = learnDays.filter((info) => isSubOnDay(sub, info.weekday));
      if (matchingDays.length === 0) matchingDays = learnDays;
      subjectDayMap.set(sub, matchingDays);
    }

    const scheduledTopicsSet = new Set<string>();
    const mhCursorRef = { cur: Math.max(1, Math.min(MATHS_HERO_TOTAL_CLASSES, params.mathsHeroStartClass ?? 1)) };
    let mhCountS = 0;
    let revQueuedS = 0;
    const slotMinsBase = Math.max(
      30,
      Math.min(
        55,
        Math.round(
          acqBudgetS /
            Math.max(1, Math.min(3, activeSubjectsForStretch.length + (mathsHeroEnabled ? 1 : 0))),
        ),
      ),
    );

    // Phase 1: Schedule stretched Part 1/K..Part K/K per subject strictly 1 topic/subject/day
    const subEntriesByDay = new Map<number, Array<{ sub: string; tp: HybridTopicInput; part: number; totalParts: number }>>();
    for (const sub of activeSubjectsForStretch) {
      const subTopics = eligible
        .filter((tp) => tp.subject === sub)
        .sort((a, b) => a.tier - b.tier || b.yieldMarks - a.yieldMarks);
      const daysForSub = subjectDayMap.get(sub) ?? [];
      if (subTopics.length === 0 || daysForSub.length === 0) continue;

      const totalSlots = daysForSub.length;
      const baseParts = Math.floor(totalSlots / subTopics.length);
      let remParts = totalSlots % subTopics.length;
      let dayCursor = 0;

      for (const tp of subTopics) {
        const partsForTopic = Math.max(1, baseParts + (remParts > 0 ? 1 : 0));
        if (remParts > 0) remParts -= 1;
        scheduledTopicsSet.add(tp.id);
        for (let p = 1; p <= partsForTopic && dayCursor < totalSlots; p++) {
          const dayNum = daysForSub[dayCursor].day;
          const bucket = subEntriesByDay.get(dayNum) ?? [];
          bucket.push({ sub, tp, part: p, totalParts: partsForTopic });
          subEntriesByDay.set(dayNum, bucket);
          dayCursor += 1;
        }
      }
    }

    // Emit all days in [startDay .. endDayPre] cleanly
    const learnDaySet = new Set(learnDays.map((x) => x.day));
    const practiceDaySet = new Set(practiceDays.map((x) => x.day));
    const wrapMockDaySet = new Set(wrapMockDays.map((x) => x.day));
    const practiceCursorRef = { idx: 0 };
    const uniqueEligibleSubjectsLabel = activeSubjectsForStretch.join(', ');

    for (let d = startDay; d <= endDayPre; d++) {
      if (lockedDaySet.has(d)) continue;
      const weekday = getPlanWeekday(baseDateIso, d, startDay);

      if (weekday === revisionWeekday) {
        if (includeMocks) {
          pushS(d, 'Mock Test', `Weekly Mock (${uniqueEligibleSubjectsLabel})`, 60, 'STUDY');
          pushS(d, 'Mock Review', 'Error Review & Weak Spots', 30, 'REVISION');
        } else {
          pushS(d, 'Weekly Revision', `Weekly Revision (${uniqueEligibleSubjectsLabel})`, Math.min(60, Math.max(30, retBudgetS)), 'REVISION');
        }
        revQueuedS += 1;
        continue;
      }

      if (learnDaySet.has(d)) {
        if (
          mathsHeroEnabled &&
          effMhSet.has(weekday) &&
          mhCursorRef.cur <= MATHS_HERO_TOTAL_CLASSES
        ) {
          pushS(
            d,
            'Maths Hero',
            `Maths Hero — Class ${String(mhCursorRef.cur).padStart(2, '0')}`,
            60,
            'STUDY',
            null,
            mhCursorRef.cur,
          );
          mhCursorRef.cur += 1;
          mhCountS += 1;
        }
        const entries = subEntriesByDay.get(d) ?? [];
        for (const e of entries) {
          pushS(
            d,
            e.sub,
            formatPartTitle(e.tp.title, e.part, e.totalParts),
            slotMinsBase,
            'STUDY',
            e.tp.id,
          );
        }
        if (enableDailyRecap && (entries.length > 0 || mhCountS > 0)) {
          pushS(d, 'Daily Recap', '15m daily recap', 15, 'REVISION');
          revQueuedS += 1;
        }
      } else if (practiceDaySet.has(d)) {
        const picksPerDay = Math.min(2, eligible.length);
        for (let k = 0; k < picksPerDay; k++) {
          const tp = eligible[practiceCursorRef.idx % eligible.length];
          practiceCursorRef.idx += 1;
          pushS(
            d,
            tp.subject,
            `Practice & Review: ${tp.title}`,
            Math.min(45, Math.max(30, Math.round(acqBudgetS / Math.max(1, picksPerDay)))),
            'REVISION',
            tp.id,
          );
          revQueuedS += 1;
        }
        if (enableDailyRecap) {
          pushS(d, 'Daily Recap', '15m daily recap', 15, 'REVISION');
          revQueuedS += 1;
        }
      } else if (wrapMockDaySet.has(d)) {
        pushS(d, 'Mock Test', `Timed Test: ${uniqueEligibleSubjectsLabel}`, 50, 'STUDY');
        pushS(d, 'Mock Review', 'Error Review & Weak Spots', 30, 'REVISION');
        revQueuedS += 1;
      }
    }

    const scheduledTopicIds = Array.from(scheduledTopicsSet);
    const unscheduledTopicIds = eligible
      .filter((tp) => !scheduledTopicsSet.has(tp.id))
      .map((tp) => tp.id);
    const allBlocksS = [...preserved, ...gen].sort((a, b) => a.day_index - b.day_index);
    const totalStudyMinsS = gen.filter((b) => b.block_kind === 'STUDY').reduce((s, b) => s + b.mins, 0);
    const totalRevMinsS = gen.filter((b) => b.block_kind === 'REVISION').reduce((s, b) => s + b.mins, 0);

    return {
      blocks: allBlocksS,
      weights,
      scheduledTopicIds,
      suppressedMathsHeroCount,
      mathsHeroClassesScheduled: mhCountS,
      day1Preview: allBlocksS.filter((b) => b.day_index === startDay),
      acquisitionMinsAvg: candidateStudyDays.length > 0 ? Math.round(totalStudyMinsS / candidateStudyDays.length) : 0,
      retrievalMinsAvg: candidateStudyDays.length > 0 ? Math.round(totalRevMinsS / candidateStudyDays.length) : 0,
      trustReport: {
        totalEligibleTopics: eligible.length,
        scheduledTopicsCount: scheduledTopicIds.length,
        partiallyScheduledTopicIds: [],
        unscheduledTopicIds,
        isZeroDrop: unscheduledTopicIds.length === 0,
        totalChunksCreated: gen.filter((b) => b.block_kind === 'STUDY' && b.topic_id).length,
        revisionsQueued: revQueuedS,
        revisionsRolledOver: 0,
        requiredDailyMins: dailyMinutes,
        activeStudyDays: candidateStudyDays.length,
      },
    };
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

  // Build effective weekday timetable (user-configured or calm preset default)
  const activeSubjectsList = Array.from(new Set(eligible.map((tp) => tp.subject)));
  const allSubjectNames = mathsHeroEnabled
    ? ['Maths Hero', ...activeSubjectsList]
    : activeSubjectsList;
  const defaultPreset = buildCalmWeekdayPreset(
    allSubjectNames,
    mathsHeroEnabled,
    Array.from(mhWeekdays),
    revisionWeekday,
  );
  const effectiveWeekdays: Record<string, number[]> = { ...defaultPreset };
  if (params.subjectWeekdays) {
    for (const [sub, days] of Object.entries(params.subjectWeekdays)) {
      effectiveWeekdays[sub] = days;
    }
  }
  const effectiveMhWeekdays = new Set(
    params.subjectWeekdays && 'Maths Hero' in params.subjectWeekdays
      ? params.subjectWeekdays['Maths Hero']
      : Array.from(mhWeekdays),
  );
  const seqOrder = (
    params.sequentialSubjectOrder && params.sequentialSubjectOrder.length > 0
      ? params.sequentialSubjectOrder
      : activeSubjectsList
  ).filter((sub) => sub !== 'Maths Hero');

  const isSubjectExplicitlyPaused = (subject: string): boolean => {
    const allowed = effectiveWeekdays[subject];
    return Array.isArray(allowed) && allowed.length === 0;
  };

  const isSubjectAllowedOnDay = (
    subject: string,
    weekday: number,
    focusSubject: string | null,
    allowBackfill = false,
  ): boolean => {
    if (weeklyStudyMode === 'ALL_DAILY') return true;
    if (weeklyStudyMode === 'SEQUENTIAL_SUBJECT') {
      return focusSubject === null || subject === focusSubject;
    }
    const allowed = effectiveWeekdays[subject];
    if (!allowed) return true;
    if (allowed.length === 0) return false; // Explicitly paused subjects NEVER schedule
    if (allowed.includes(weekday)) return true;
    return allowBackfill;
  };

  const getCurrentSequentialSubject = (): string | null => {
    for (const sub of seqOrder) {
      if (pendingChunks.some((c) => c.topic.subject === sub)) return sub;
    }
    return pendingChunks[0]?.topic.subject ?? null;
  };

  const pickBestChunk = (
    kind: 'ANALYTICAL' | 'DECLARATIVE' | 'ANY',
    dayWeights: HybridWeightsResult,
    usedSubjectsToday: Set<string>,
    activeTopicBySubject: Map<string, string>,
    remainingAcq: number,
    weekday: number,
    focusSubject: string | null,
    allowBackfill = false,
  ): number => {
    let bestIdx = -1;
    let bestScore = -Infinity;
    for (let i = 0; i < pendingChunks.length; i++) {
      const c = pendingChunks[i];
      if (!isSubjectAllowedOnDay(c.topic.subject, weekday, focusSubject, allowBackfill)) continue;
      // HARD RULE: strict max 1 active topic per subject per day
      if (usedSubjectsToday.has(c.topic.subject)) continue;
      // HARD RULE: finish active topic completely (Part 1 -> Part 2 -> Part 3) before starting another topic in that subject
      const lockedTopicId = activeTopicBySubject.get(c.topic.subject);
      if (lockedTopicId && lockedTopicId !== c.topic.id) continue;
      // Enforce part ordering: Part 2 only eligible after Part 1 is scheduled
      const doneParts = scheduledPartsCount.get(c.topic.id) ?? 0;
      if (c.partIndex !== doneParts + 1) continue;
      if (kind !== 'ANY' && c.topic.cognitiveKind !== kind) continue;
      if (c.mins > remainingAcq + 15) continue;
      const sc = scoreChunkForDay(c, dayWeights, '');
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
    if (lockedDaySet.has(d)) continue;
    const dateIso = baseDateIso
      ? addDays(baseDateIso as StudyDate, d - startDay)
      : addDays(params.todayIso as StudyDate, d - startDay);
    const weekday = getPlanWeekday(baseDateIso, d, startDay);

    // Dynamic per-day weights so Exam #1 passing automatically promotes Exam #2
    const dayWeights = computeHybridExamWeights({
      lockedExamIds: params.lockedExamIds,
      examDates: params.examDates,
      manualExamOrder: params.manualExamOrder,
      todayIso: dateIso,
    });
    const nearest = dayWeights.active[0];
    const isFinalExamTaper =
      nearest?.daysLeft !== null && nearest?.daysLeft !== undefined && nearest.daysLeft >= 0 && nearest.daysLeft <= 3;

    // Weekly Revision & Mock Day (default Sunday) — zero new chapters, zero duplicate 15m recap
    if (weekday === revisionWeekday) {
      if (includeMocks && totalDays >= 14) {
        const mockExam = nearest?.examId ?? params.lockedExamIds[0];
        const mockLabel =
          mockExam === 'jkbank_ba'
            ? 'J&K Bank BA Full Mock (60m)'
            : mockExam === 'jkssb_ja'
              ? 'JKSSB JA Full Mock (80m)'
              : 'JKP SI Full Mock (120m)';
        push(d, 'Mock Test', mockLabel, 60, 'STUDY');
        push(d, 'Mock Review', 'Error Review & Weak Topics', 45, 'REVISION');
        totalAcqMins += 60;
        totalRetMins += 45;
      } else {
        push(d, 'Weekly Revision', 'Weekly Revision & Weak Topics', Math.min(60, Math.max(30, retBudget)), 'REVISION');
        totalRetMins += Math.min(60, Math.max(30, retBudget));
        revisionsQueued += 1;
      }
      activeDays += 1;
      continue;
    }

    const mhRunsToday =
      !isFinalExamTaper &&
      mathsHeroEnabled &&
      effectiveMhWeekdays.has(weekday) &&
      nextMhClass <= MATHS_HERO_TOTAL_CLASSES;

    const focusSubject = weeklyStudyMode === 'SEQUENTIAL_SUBJECT' ? getCurrentSequentialSubject() : null;
    const anyAssignedEligibleToday = pendingChunks.some((c) =>
      isSubjectAllowedOnDay(c.topic.subject, weekday, focusSubject, false),
    );
    const anyBackfillEligibleToday =
      weeklyStudyMode === 'WEEKLY_TIMETABLE' &&
      !anyAssignedEligibleToday &&
      pendingChunks.some((c) => !isSubjectExplicitlyPaused(c.topic.subject));
    const anyTopicEligibleToday = anyAssignedEligibleToday || anyBackfillEligibleToday;
    const hasDueRevToday = (revDueByDay.get(d)?.length ?? 0) > 0;
    if (!mhRunsToday && !anyTopicEligibleToday && !hasDueRevToday && !isFinalExamTaper) {
      continue;
    }

    activeDays += 1;
    let usedAcq = 0;
    const usedSubjectsToday = new Set<string>();

    // 1. Place Maths Hero sequential class on selected batch weekdays FIRST
    if (mhRunsToday && usedAcq + 45 <= acqBudget + 15) {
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
        const idx = pickBestChunk(
          'ANALYTICAL',
          dayWeights,
          usedSubjectsToday,
          activeTopicBySubject,
          acqBudget - usedAcq,
          weekday,
          focusSubject,
        );
        if (idx < 0) break;
        const c = pendingChunks.splice(idx, 1)[0];
        commitChunk(c);
      }

      while (usedAcq + 40 <= acqBudget && pendingChunks.length > 0) {
        const idx = pickBestChunk(
          'DECLARATIVE',
          dayWeights,
          usedSubjectsToday,
          activeTopicBySubject,
          acqBudget - usedAcq,
          weekday,
          focusSubject,
        );
        if (idx < 0) break;
        const c = pendingChunks.splice(idx, 1)[0];
        commitChunk(c);
      }

      while (usedAcq + 40 <= acqBudget && pendingChunks.length > 0) {
        const idx = pickBestChunk(
          'ANY',
          dayWeights,
          usedSubjectsToday,
          activeTopicBySubject,
          acqBudget - usedAcq,
          weekday,
          focusSubject,
        );
        if (idx < 0) break;
        const c = pendingChunks.splice(idx, 1)[0];
        commitChunk(c);
      }

      // Only after ALL assigned subjects for today have finished all their remaining chapters,
      // backfill freed-up slots with non-paused subjects so the user never stalls idle for weeks.
      if (weeklyStudyMode === 'WEEKLY_TIMETABLE') {
        const hasMoreForAssigned = pendingChunks.some(
          (c) =>
            !isSubjectExplicitlyPaused(c.topic.subject) &&
            isSubjectAllowedOnDay(c.topic.subject, weekday, focusSubject, false),
        );
        if (!hasMoreForAssigned) {
          while (usedAcq + 40 <= acqBudget && pendingChunks.length > 0) {
            const idx = pickBestChunk(
              'ANY',
              dayWeights,
              usedSubjectsToday,
              activeTopicBySubject,
              acqBudget - usedAcq,
              weekday,
              focusSubject,
              true,
            );
            if (idx < 0) break;
            const c = pendingChunks.splice(idx, 1)[0];
            commitChunk(c);
          }
        }
      }
    }

    totalAcqMins += usedAcq;

    // 3. Calm revision: 1 quick 15-min Daily Recap on Mon–Sat study days (when enabled) + due spaced recall
    let usedRet = 0;
    if (enableDailyRecap) {
      push(
        d,
        'Daily Recap',
        isFinalExamTaper ? '15m light recall & notes' : '15m daily recap',
        15,
        'REVISION',
      );
      usedRet += 15;
      revisionsQueued += 1;
    }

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
