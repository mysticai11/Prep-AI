// Pure TypeScript dynamic exam-date priority & Maths Hero delta helpers (zero RN / Expo imports).
import { diffDays } from '../time/studyDate';
import type { StudyDate } from '../../types/schema';
import type { TriExamId } from './onboardingGuard';

export const DEFAULT_EXAM_ORDER: readonly TriExamId[] = [
  'jkbank_ba',
  'jkssb_ja',
  'jkpsi',
  'jkp_constable',
];
export const DEFAULT_MATHS_HERO_WEEKDAYS: readonly number[] = [1, 2, 4, 5]; // Editable placeholder: Mon/Tue/Thu/Fri
export const MATHS_HERO_TOTAL_CLASSES = 83;

export interface WeightedExamEntry {
  examId: TriExamId;
  weight: number; // 0..1 (active exams sum to 1.0)
  examDateIso: string | null;
  daysLeft: number | null;
  isTaper: boolean;
  isPassed: boolean;
  rank: number; // 1 = highest priority
}

export interface HybridWeightsResult {
  active: WeightedExamEntry[];
  passed: WeightedExamEntry[];
  weightsByExam: Record<TriExamId, number>;
  usedAllPassedFallback: boolean;
}

/**
 * Computes dynamic proximity weights across selected exams:
 * - 3 active: 60% / 25% / 15% (nearest ramps to 85% at <=21d, 100% at <=14d taper)
 * - 2 active: 70% / 30% (nearest ramps to 85% at <=21d, 100% at <=14d taper)
 * - 1 active: 100%
 * - Passed exams (< todayIso) are excluded and remaining exams redistribute to 100%.
 * - Guardrail: if ALL selected exam dates are in the past, fall back cleanly to `manualExamOrder`
 *   so the spreader never outputs 0 blocks.
 */
export function computeHybridExamWeights(params: {
  lockedExamIds: readonly TriExamId[];
  examDates?: Record<string, string | null>;
  manualExamOrder?: readonly TriExamId[];
  todayIso: string;
}): HybridWeightsResult {
  const uniqueIds = Array.from(new Set(params.lockedExamIds));
  const weightsByExam: Record<TriExamId, number> = {
    jkbank_ba: 0,
    jkssb_ja: 0,
    jkpsi: 0,
    jkp_constable: 0,
  };

  if (uniqueIds.length === 0) {
    return { active: [], passed: [], weightsByExam, usedAllPassedFallback: false };
  }

  const orderList = params.manualExamOrder && params.manualExamOrder.length > 0
    ? params.manualExamOrder
    : DEFAULT_EXAM_ORDER;
  const orderRank = (id: TriExamId): number => {
    const idx = orderList.indexOf(id);
    return idx === -1 ? 99 : idx;
  };

  const upcoming: Array<{ id: TriExamId; dateIso: string | null; daysLeft: number | null }> = [];
  const passed: Array<{ id: TriExamId; dateIso: string; daysLeft: number }> = [];

  for (const id of uniqueIds) {
    const rawDate = params.examDates?.[id] ?? null;
    if (rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
      const days = diffDays(params.todayIso as StudyDate, rawDate as StudyDate);
      if (days < 0) {
        passed.push({ id, dateIso: rawDate, daysLeft: days });
      } else {
        upcoming.push({ id, dateIso: rawDate, daysLeft: days });
      }
    } else {
      upcoming.push({ id, dateIso: null, daysLeft: null });
    }
  }

  // All-dates-passed guardrail: fall back to manualExamOrder so spreader never outputs 0 blocks
  let usedAllPassedFallback = false;
  let effectivePool = upcoming;
  let passedOut: WeightedExamEntry[] = passed.map((p) => ({
    examId: p.id,
    weight: 0,
    examDateIso: p.dateIso,
    daysLeft: p.daysLeft,
    isTaper: false,
    isPassed: true,
    rank: 99,
  }));

  if (effectivePool.length === 0) {
    usedAllPassedFallback = true;
    effectivePool = uniqueIds
      .slice()
      .sort((a, b) => orderRank(a) - orderRank(b))
      .map((id) => ({
        id,
        dateIso: params.examDates?.[id] ?? null,
        daysLeft: null,
      }));
    passedOut = [];
  } else {
    // Dated exams sorted by nearest first; undated exams come after in manualExamOrder
    effectivePool.sort((a, b) => {
      if (a.daysLeft !== null && b.daysLeft !== null) {
        if (a.daysLeft !== b.daysLeft) return a.daysLeft - b.daysLeft;
        return orderRank(a.id) - orderRank(b.id);
      }
      if (a.daysLeft !== null) return -1;
      if (b.daysLeft !== null) return 1;
      return orderRank(a.id) - orderRank(b.id);
    });
  }

  const n = effectivePool.length;
  const nearestDays = effectivePool[0]?.daysLeft;
  let rawWeights: number[];

  if (n === 1) {
    rawWeights = [1.0];
  } else if (n === 2) {
    if (nearestDays !== null && nearestDays <= 14) rawWeights = [1.0, 0.0];
    else if (nearestDays !== null && nearestDays <= 21) rawWeights = [0.85, 0.15];
    else rawWeights = [0.7, 0.3];
  } else if (n === 3) {
    if (nearestDays !== null && nearestDays <= 14) rawWeights = [1.0, 0.0, 0.0];
    else if (nearestDays !== null && nearestDays <= 21) rawWeights = [0.85, 0.1, 0.05];
    else rawWeights = [0.6, 0.25, 0.15];
  } else {
    if (nearestDays !== null && nearestDays <= 14) rawWeights = [1.0, 0.0, 0.0, 0.0];
    else if (nearestDays !== null && nearestDays <= 21) rawWeights = [0.85, 0.07, 0.05, 0.03];
    else rawWeights = [0.5, 0.25, 0.15, 0.1];
  }

  const active: WeightedExamEntry[] = effectivePool.map((item, idx) => {
    const w = rawWeights[idx] ?? 0;
    weightsByExam[item.id] = w;
    return {
      examId: item.id,
      weight: w,
      examDateIso: item.dateIso,
      daysLeft: item.daysLeft,
      isTaper: idx === 0 && item.daysLeft !== null && item.daysLeft <= 14,
      isPassed: false,
      rank: idx + 1,
    };
  });

  return { active, passed: passedOut, weightsByExam, usedAllPassedFallback };
}

export const JKP_SI_ADV_MATHS_DELTA_IDS: ReadonlySet<string> = new Set([
  'tri_si_adv_alg_id',
  'tri_si_adv_surds',
  'tri_si_adv_lin_eq',
  'tri_si_adv_coord',
  'tri_si_adv_ineq_edge',
  'tri_si_adv_tri_cong',
  'tri_si_adv_tri_ctr',
  'tri_si_adv_cir_chd',
  'tri_si_adv_cir_tan',
  'tri_si_adv_mensuration_2d',
  'tri_si_adv_mensuration_3d',
  'tri_si_adv_trig_id',
  'tri_si_adv_heights',
  'tri_si_adv_mmm',
  'tri_si_adv_var_sd',
  'tri_si_adv_pnc',
  'tri_si_adv_prob',
]);

export function isJkpSiAdvMathsDelta(topicId: string): boolean {
  return JKP_SI_ADV_MATHS_DELTA_IDS.has(topicId);
}

export function isMathsHeroCoveredTopic(mathsHeroStatus?: string): boolean {
  return mathsHeroStatus === 'COVERED';
}

/**
 * Builds the calm default weekly timetable (0=Sun..6=Sat):
 * - Maths Hero ON: class days get Maths Hero + Reasoning; off-days (excl. revision day) get English + Computers + GA & J&K UT.
 * - Maths Hero OFF: Quant & Maths uses Mon/Tue/Thu/Fri with Reasoning; Wed/Sat hold English + Computers + GA & J&K UT.
 */
export function buildCalmWeekdayPreset(
  subjects: readonly string[],
  mathsHeroEnabled: boolean,
  mathsHeroWeekdays: readonly number[] = DEFAULT_MATHS_HERO_WEEKDAYS,
  revisionWeekday = 0,
): Record<string, number[]> {
  const studyDays = [1, 2, 3, 4, 5, 6].filter((d) => d !== revisionWeekday);
  const mhSet = new Set(
    (mathsHeroWeekdays.length > 0 ? mathsHeroWeekdays : DEFAULT_MATHS_HERO_WEEKDAYS).filter(
      (d) => d !== revisionWeekday,
    ),
  );
  const mhDays = Array.from(mhSet).sort((a, b) => a - b);
  const offDays = studyDays.filter((d) => !mhSet.has(d));
  const fallbackOff = offDays.length > 0 ? offDays : studyDays;

  const out: Record<string, number[]> = {};
  for (const sub of subjects) {
    if (sub === 'Maths Hero') {
      out[sub] = mhDays.length > 0 ? [...mhDays] : [...DEFAULT_MATHS_HERO_WEEKDAYS];
    } else if (sub === 'Quant & Maths') {
      out[sub] = mathsHeroEnabled
        ? [...fallbackOff]
        : mhDays.length > 0
          ? [...mhDays]
          : [1, 2, 4, 5];
    } else if (sub === 'Reasoning') {
      out[sub] = mhDays.length > 0 ? [...mhDays] : [1, 2, 4, 5];
    } else if (sub === 'English' || sub === 'Computers' || sub === 'GA & J&K UT') {
      out[sub] = [...fallbackOff];
    } else {
      out[sub] = [...fallbackOff];
    }
  }
  return out;
}
