// Pure TypeScript syllabus vastness estimator & optimal horizon recommender (zero RN / Expo imports).

export type SyllabusDepth = 'LIGHT' | 'STANDARD' | 'VAST';
export type FeasibilityLevel = 'COMFORTABLE' | 'FOCUSED' | 'TIGHT' | 'OVERLOADED';
export type TrackKind = 'PRIMARY' | 'SIDE';

export interface PhaseBreakdown {
  coverageDays: number;
  consolidationDays: number;
  taperDays: number;
}

export interface HorizonSubjectInput {
  name: string;
  trackKind: TrackKind;
  classMode?: boolean;
  classCount?: number;
  topics: ReadonlyArray<{
    title: string;
    subtopics: readonly string[];
    estHours?: number;
  }>;
}

export interface HorizonRecommendationInput {
  subjects: readonly HorizonSubjectInput[];
  depth: SyllabusDepth;
  dailyMinutes: number;
  sideTrackDailyMinutes: number;
  studyDaysPerWeek: 5 | 6 | 7;
  includeMocks: boolean;
}

export interface HorizonTier {
  id: 'FAST_TRACK' | 'OPTIMAL' | 'DEEP_MASTERY';
  label: string;
  days: number;
  phases: PhaseBreakdown;
  requiredDailyMins: number;
  summary: string;
}

export interface SyllabusEffortSummary {
  primaryTopics: number;
  sideTopics: number;
  totalTopics: number;
  totalSubtopics: number;
  primaryHours: number;
  sideHours: number;
  rawStudyHours: number;
  revisionBufferHours: number;
  totalPlannedHours: number;
}

export interface HorizonEvaluation {
  days: number;
  phases: PhaseBreakdown;
  requiredDailyMinutes: number;
  feasibility: FeasibilityLevel;
  note: string;
}

const DEPTH_MULTIPLIER: Record<SyllabusDepth, number> = {
  LIGHT: 0.75,
  STANDARD: 1.0,
  VAST: 1.4,
};

function clampDays(d: number): number {
  if (!Number.isFinite(d)) return 30;
  return Math.max(7, Math.min(365, Math.round(d)));
}

export function computePhaseBreakdown(totalDays: number, includeMocks: boolean): PhaseBreakdown {
  const safe = clampDays(totalDays);
  if (safe < 10) {
    const taperDays = 1;
    const consolidationDays = Math.max(1, Math.round(safe * 0.15));
    const coverageDays = Math.max(1, safe - consolidationDays - taperDays);
    return { coverageDays, consolidationDays, taperDays };
  }
  const taperDays = Math.max(2, Math.min(10, Math.round(safe * 0.08)));
  const consolidationDays = Math.max(
    1,
    Math.min(24, Math.round(safe * (includeMocks ? 0.15 : 0.12))),
  );
  const coverageDays = Math.max(4, safe - consolidationDays - taperDays);
  // Guarantee exact sum equals `safe`
  const drift = safe - (coverageDays + consolidationDays + taperDays);
  return {
    coverageDays: Math.max(1, coverageDays + drift),
    consolidationDays,
    taperDays,
  };
}

export function estimateSyllabusEffort(
  subjects: readonly HorizonSubjectInput[],
  depth: SyllabusDepth,
  includeMocks = true,
): SyllabusEffortSummary {
  const mult = DEPTH_MULTIPLIER[depth] ?? 1.0;
  let primaryTopics = 0;
  let sideTopics = 0;
  let totalSubtopics = 0;
  let primaryHours = 0;
  let sideHours = 0;

  for (const s of subjects) {
    let subHours = 0;
    let subCount = 0;

    if (s.classMode && (s.classCount ?? 0) > 0) {
      const classes = Math.max(1, Math.floor(s.classCount ?? 0));
      subCount = classes;
      subHours = classes * 1.25;
    } else {
      for (const t of s.topics) {
        if (!t.title.trim()) continue;
        subCount += 1;
        totalSubtopics += t.subtopics.length;
        const base =
          t.estHours && t.estHours > 0
            ? t.estHours
            : 1.5 + t.subtopics.length * 0.4;
        subHours += base;
      }
    }

    const scaled = subHours * mult;
    if (s.trackKind === 'SIDE') {
      sideTopics += subCount;
      sideHours += scaled;
    } else {
      primaryTopics += subCount;
      primaryHours += scaled;
    }
  }

  const rawStudyHours = primaryHours + sideHours;
  const bufferRate = includeMocks ? 0.25 : 0.18;
  const revisionBufferHours = rawStudyHours * bufferRate;
  const totalPlannedHours = rawStudyHours + revisionBufferHours;

  return {
    primaryTopics,
    sideTopics,
    totalTopics: primaryTopics + sideTopics,
    totalSubtopics,
    primaryHours: Number(primaryHours.toFixed(1)),
    sideHours: Number(sideHours.toFixed(1)),
    rawStudyHours: Number(rawStudyHours.toFixed(1)),
    revisionBufferHours: Number(revisionBufferHours.toFixed(1)),
    totalPlannedHours: Number(totalPlannedHours.toFixed(1)),
  };
}

function requiredDailyForDays(
  totalPlannedHours: number,
  chosenDays: number,
  studyDaysPerWeek: 5 | 6 | 7,
): number {
  const safeDays = clampDays(chosenDays);
  const effectiveStudyDays = Math.max(1, (safeDays * studyDaysPerWeek) / 7);
  return Math.round((totalPlannedHours * 60) / effectiveStudyDays);
}

export function recommendStudyHorizons(input: HorizonRecommendationInput): {
  effort: SyllabusEffortSummary;
  tiers: [HorizonTier, HorizonTier, HorizonTier];
  optimalDays: number;
} {
  const effort = estimateSyllabusEffort(input.subjects, input.depth, input.includeMocks);
  const safeDailyMins = Math.max(60, Math.min(720, input.dailyMinutes || 180));
  const dailyHours = safeDailyMins / 60;
  const activeRatio = input.studyDaysPerWeek / 7;

  // Estimate calendar days so user comfortably covers content + revision + mocks + taper
  const effectiveHoursPerCalendarDay = Math.max(0.5, dailyHours * activeRatio);
  const rawOptimalCalendarDays =
    effort.totalTopics === 0
      ? 30
      : Math.ceil(effort.totalPlannedHours / effectiveHoursPerCalendarDay);

  const optimalDays = clampDays(rawOptimalCalendarDays);
  const fastDays = clampDays(Math.min(optimalDays, Math.round(optimalDays * 0.72)));
  const deepDays = clampDays(Math.max(optimalDays, Math.round(optimalDays * 1.35)));

  const fastTier: HorizonTier = {
    id: 'FAST_TRACK',
    label: 'FAST TRACK',
    days: fastDays,
    phases: computePhaseBreakdown(fastDays, input.includeMocks),
    requiredDailyMins: requiredDailyForDays(effort.totalPlannedHours, fastDays, input.studyDaysPerWeek),
    summary: 'Higher daily pace, tight revision window.',
  };

  const optimalTier: HorizonTier = {
    id: 'OPTIMAL',
    label: 'OPTIMAL',
    days: optimalDays,
    phases: computePhaseBreakdown(optimalDays, input.includeMocks),
    requiredDailyMins: requiredDailyForDays(effort.totalPlannedHours, optimalDays, input.studyDaysPerWeek),
    summary: 'Balanced coverage, revision & taper at your pace.',
  };

  const deepTier: HorizonTier = {
    id: 'DEEP_MASTERY',
    label: 'DEEP MASTERY',
    days: deepDays,
    phases: computePhaseBreakdown(deepDays, input.includeMocks),
    requiredDailyMins: requiredDailyForDays(effort.totalPlannedHours, deepDays, input.studyDaysPerWeek),
    summary: 'Extra spaced revision cycles & practice buffer.',
  };

  return {
    effort,
    tiers: [fastTier, optimalTier, deepTier],
    optimalDays,
  };
}

export function evaluateManualHorizon(
  input: HorizonRecommendationInput,
  chosenDays: number,
): HorizonEvaluation {
  const days = clampDays(chosenDays);
  const effort = estimateSyllabusEffort(input.subjects, input.depth, input.includeMocks);
  const phases = computePhaseBreakdown(days, input.includeMocks);
  const safeDailyMins = Math.max(60, Math.min(720, input.dailyMinutes || 180));
  const requiredDailyMinutes =
    effort.totalTopics === 0
      ? safeDailyMins
      : requiredDailyForDays(effort.totalPlannedHours, days, input.studyDaysPerWeek);

  const ratio = safeDailyMins > 0 ? requiredDailyMinutes / safeDailyMins : 1;
  let feasibility: FeasibilityLevel;
  let note: string;

  if (effort.totalTopics === 0) {
    feasibility = 'COMFORTABLE';
    note = 'Add topics to get a tailored hours/day estimate.';
  } else if (ratio <= 0.9) {
    feasibility = 'COMFORTABLE';
    note = `Comfortable pace — about ${(requiredDailyMinutes / 60).toFixed(1)}h/day needed with breathing room.`;
  } else if (ratio <= 1.15) {
    feasibility = 'FOCUSED';
    note = `Right on target — about ${(requiredDailyMinutes / 60).toFixed(1)}h/day covers all topics + revision.`;
  } else if (ratio <= 1.5) {
    const rec = Math.ceil((days * ratio));
    feasibility = 'TIGHT';
    note = `Tight window — needs ~${(requiredDailyMinutes / 60).toFixed(1)}h/day. Consider ${rec}+ days for a calmer pace.`;
  } else {
    const rec = Math.ceil((days * ratio));
    feasibility = 'OVERLOADED';
    note = `Overloaded — needs ~${(requiredDailyMinutes / 60).toFixed(1)}h/day to cover ${effort.totalTopics} topics. Recommend ${rec}+ days or trimming topics.`;
  }

  return {
    days,
    phases,
    requiredDailyMinutes,
    feasibility,
    note,
  };
}
