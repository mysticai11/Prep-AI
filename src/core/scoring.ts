import type { DbMockAttemptRow } from '../db/repository';

export type ErrorBucket = 'CONCEPT' | 'FORMULA' | 'SILLY_NOT' | 'TIME_TRAP' | 'BAD_50_50';

export type ConfidenceTag = 'SURE' | 'FIFTY_FIFTY' | 'GUESS';

export interface OmrQuestionInput {
  qNo: number;
  subject: string;
  selectedOption: 'A' | 'B' | 'C' | 'D' | null;
  correctOption: 'A' | 'B' | 'C' | 'D';
  confidence: ConfidenceTag;
  bucketIfWrong?: ErrorBucket;
}

export interface AutopsyCounts {
  CONCEPT: number;
  FORMULA: number;
  SILLY_NOT: number;
  TIME_TRAP: number;
  BAD_50_50: number;
}

export interface GuessingEvResult {
  fiftyHitRatePct: number;
  fiftyEvPerQuestion: number;
  guessEvPerQuestion: number;
  breakevenPct: number;
  recommendation: string;
  isPositiveEv: boolean;
}

export interface SectionWeightRule {
  pos: number;
  neg: number;
}

export function getEvBreakevenPct(posMark: number, negMark: number): number {
  const denom = posMark + negMark;
  if (denom <= 0) return 0;
  return Number(((negMark / denom) * 100).toFixed(1));
}

export function evaluateNtUrduPaper2(
  readingScore: number,
  writingScore: number,
): { total: number; qualified: boolean; reason: string } {
  const total = Number((readingScore + writingScore).toFixed(2));
  const readingPass = readingScore >= 6.6; // >= 33% of 20
  const writingPass = writingScore >= 9.9; // >= 33% of 30
  const totalPass = total >= 20; // >= 40% of 50
  const qualified = readingPass && writingPass && totalPass;
  const reason = qualified
    ? 'Qualified Paper-II Urdu (≥33% each section & ≥40% overall).'
    : !readingPass
    ? 'Needs ≥6.6/20 (33%) in Urdu Reading.'
    : !writingPass
    ? 'Needs ≥9.9/30 (33%) in Urdu Writing.'
    : 'Needs ≥20/50 (40%) overall.';
  return { total, qualified, reason };
}

export function applyJkpSiNccBonus(
  writtenScore: number,
  nccCert: 'NONE' | 'A' | 'B' | 'C',
): { bonus: number; total: number } {
  const bonus = nccCert === 'C' ? 10 : nccCert === 'B' ? 6 : nccCert === 'A' ? 4 : 0;
  return { bonus, total: Number((writtenScore + bonus).toFixed(2)) };
}

export interface SectionalRoiGap {
  subject: string;
  accuracyPct: number;
  correct: number;
  wrong: number;
  total: number;
}

export function evaluateOmrAttempt(params: {
  questions: OmrQuestionInput[];
  posMark: number;
  negMark: number;
  sectionWeights?: Record<string, SectionWeightRule>;
}): {
  score: number;
  maxMarks: number;
  sureCorrect: number;
  sureTotal: number;
  fiftyCorrect: number;
  fiftyTotal: number;
  guessCorrect: number;
  guessTotal: number;
  autopsy: AutopsyCounts;
  sectional: SectionalRoiGap[];
  wrongQuestions: OmrQuestionInput[];
} {
  const { questions, posMark, negMark, sectionWeights } = params;
  let score = 0;
  let maxMarks = 0;
  let sureCorrect = 0;
  let sureTotal = 0;
  let fiftyCorrect = 0;
  let fiftyTotal = 0;
  let guessCorrect = 0;
  let guessTotal = 0;

  const autopsy: AutopsyCounts = {
    CONCEPT: 0,
    FORMULA: 0,
    SILLY_NOT: 0,
    TIME_TRAP: 0,
    BAD_50_50: 0,
  };
  const secMap = new Map<string, { correct: number; wrong: number; total: number }>();
  const wrongQuestions: OmrQuestionInput[] = [];

  for (const q of questions) {
    const w = sectionWeights?.[q.subject] ?? { pos: posMark, neg: negMark };
    maxMarks += w.pos;
    const sec = secMap.get(q.subject) ?? { correct: 0, wrong: 0, total: 0 };
    sec.total += 1;

    if (q.selectedOption !== null) {
      const isRight = q.selectedOption === q.correctOption;
      score += isRight ? w.pos : -w.neg;
      if (isRight) sec.correct += 1;
      else {
        sec.wrong += 1;
        wrongQuestions.push(q);
        const bucket =
          q.bucketIfWrong ?? (q.confidence === 'FIFTY_FIFTY' ? 'BAD_50_50' : 'CONCEPT');
        autopsy[bucket] += 1;
      }

      if (q.confidence === 'SURE') {
        sureTotal += 1;
        if (isRight) sureCorrect += 1;
      } else if (q.confidence === 'FIFTY_FIFTY') {
        fiftyTotal += 1;
        if (isRight) fiftyCorrect += 1;
      } else {
        guessTotal += 1;
        if (isRight) guessCorrect += 1;
      }
    }
    secMap.set(q.subject, sec);
  }

  const sectional: SectionalRoiGap[] = Array.from(secMap.entries()).map(([subject, s]) => ({
    subject,
    correct: s.correct,
    wrong: s.wrong,
    total: s.total,
    accuracyPct: s.correct + s.wrong > 0 ? Math.round((s.correct / (s.correct + s.wrong)) * 100) : 0,
  }));

  return {
    score: Number(score.toFixed(2)),
    maxMarks: Number(maxMarks.toFixed(2)),
    sureCorrect,
    sureTotal,
    fiftyCorrect,
    fiftyTotal,
    guessCorrect,
    guessTotal,
    autopsy,
    sectional,
    wrongQuestions,
  };
}

/**
 * 50/50 Guessing-Discipline EV Calibration:
 * EV = (p_hit * pos) - ((1 - p_hit) * neg)
 */
export function computeGuessingEv(params: {
  attempts: DbMockAttemptRow[];
  posMark: number;
  negMark: number;
}): GuessingEvResult | null {
  const { attempts, posMark, negMark } = params;
  const fiftyTotal = attempts.reduce((s, a) => s + a.fifty_total, 0);
  const fiftyCorrect = attempts.reduce((s, a) => s + a.fifty_correct, 0);
  const guessTotal = attempts.reduce((s, a) => s + a.guess_total, 0);
  const guessCorrect = attempts.reduce((s, a) => s + a.guess_correct, 0);

  if (fiftyTotal === 0 && guessTotal === 0) return null;

  const pFifty = fiftyTotal > 0 ? fiftyCorrect / fiftyTotal : 0;
  const fiftyEv = pFifty * posMark - (1 - pFifty) * negMark;
  const pGuess = guessTotal > 0 ? guessCorrect / guessTotal : 0;
  const guessEv = pGuess * posMark - (1 - pGuess) * negMark;
  const breakevenPct = getEvBreakevenPct(posMark, negMark);

  return {
    fiftyHitRatePct: Math.round(pFifty * 100),
    fiftyEvPerQuestion: Number(fiftyEv.toFixed(3)),
    guessEvPerQuestion: Number(guessEv.toFixed(3)),
    breakevenPct,
    isPositiveEv: fiftyEv >= 0,
    recommendation:
      fiftyEv >= 0
        ? `+${fiftyEv.toFixed(2)} EV/Q on 50/50s (above ${breakevenPct}% breakeven) — keep taking eliminated 2-option guesses.`
        : `${fiftyEv.toFixed(2)} EV/Q on 50/50s (below ${breakevenPct}% breakeven) — leave uncertain pairs blank.`,
  };
}

/**
 * 5-Bucket Error Autopsy: computes "Free marks on the table"
 * = (FORMULA + SILLY_NOT + TIME_TRAP) * (posMark + negMark)
 */
export function computeAutopsySummary(
  attempts: DbMockAttemptRow[],
  posMark: number,
  negMark: number,
): {
  totals: AutopsyCounts;
  freeMarksOnTable: number;
} | null {
  if (attempts.length === 0) return null;
  const totals: AutopsyCounts = {
    CONCEPT: 0,
    FORMULA: 0,
    SILLY_NOT: 0,
    TIME_TRAP: 0,
    BAD_50_50: 0,
  };
  for (const a of attempts) {
    try {
      const parsed = JSON.parse(a.autopsy_json) as Partial<AutopsyCounts>;
      totals.CONCEPT += parsed.CONCEPT ?? 0;
      totals.FORMULA += parsed.FORMULA ?? 0;
      totals.SILLY_NOT += parsed.SILLY_NOT ?? 0;
      totals.TIME_TRAP += parsed.TIME_TRAP ?? 0;
      totals.BAD_50_50 += parsed.BAD_50_50 ?? 0;
    } catch {
      // ignore malformed historical row
    }
  }
  const recoverableCount = totals.FORMULA + totals.SILLY_NOT + totals.TIME_TRAP;
  const freeMarksOnTable = Number((recoverableCount * (posMark + negMark)).toFixed(2));
  return { totals, freeMarksOnTable };
}

export function computeWeakestSectionalGap(attempts: DbMockAttemptRow[]): SectionalRoiGap | null {
  if (attempts.length === 0) return null;
  const agg = new Map<string, { correct: number; wrong: number; total: number }>();
  for (const a of attempts) {
    try {
      const list = JSON.parse(a.sectional_json) as SectionalRoiGap[];
      for (const item of list) {
        const cur = agg.get(item.subject) ?? { correct: 0, wrong: 0, total: 0 };
        cur.correct += item.correct;
        cur.wrong += item.wrong;
        cur.total += item.total;
        agg.set(item.subject, cur);
      }
    } catch {
      // ignore
    }
  }
  const rows: SectionalRoiGap[] = Array.from(agg.entries())
    .map(([subject, s]) => ({
      subject,
      correct: s.correct,
      wrong: s.wrong,
      total: s.total,
      accuracyPct: s.correct + s.wrong > 0 ? Math.round((s.correct / (s.correct + s.wrong)) * 100) : 0,
    }))
    .filter((r) => r.correct + r.wrong > 0)
    .sort((a, b) => a.accuracyPct - b.accuracyPct);
  return rows[0] ?? null;
}
