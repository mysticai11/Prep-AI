import type { MockSectionScore } from '../../types/schema';

export interface MockScoreResult {
  totalCorrect: number;
  totalWrong: number;
  totalAttempted: number;
  totalQuestions: number;
  validQuestions: number;
  negativeLoss: number;
  rawNetScore: number;
  scaledNetScore: number;
  accuracyPct: number;
  breachedWrongCap: boolean;
  evCleanSimulatedScore: number;
  leakageMarksRecoverable: number;
  cutoffDelta: number | null;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function computeMockScore(params: {
  sections: MockSectionScore[];
  writtenMaxMarks: number;
  marksPerCorrect?: number;
  negativePerWrong?: number;
  wrongAnswerCap?: number;
  discardedQuestions?: number;
  discardedQuestionRule?: 'PRO_RATA' | 'BONUS_ALL';
  categoryCutoff?: number;
}): MockScoreResult {
  const {
    sections,
    writtenMaxMarks,
    marksPerCorrect = 1,
    negativePerWrong = 0.25,
    wrongAnswerCap = 12,
    discardedQuestions = 0,
    discardedQuestionRule = 'PRO_RATA',
    categoryCutoff,
  } = params;

  const totalQuestions = sections.reduce((s, x) => s + x.totalQuestions, 0);
  const totalCorrect = sections.reduce((s, x) => s + x.correct, 0);
  const totalWrong = sections.reduce((s, x) => s + x.wrong, 0);
  const blindOr3OptWrong = sections.reduce((s, x) => s + (x.blindOr3OptWrong ?? 0), 0);
  const misreadWrong = sections.reduce((s, x) => s + (x.misreadWrong ?? 0), 0);

  const totalAttempted = totalCorrect + totalWrong;
  const negativeLoss = round2(totalWrong * negativePerWrong);
  const rawNetScore = round2(totalCorrect * marksPerCorrect - negativeLoss);

  const safeDiscarded = Math.max(0, Math.min(discardedQuestions, Math.max(0, totalQuestions - 1)));
  const validQuestions = Math.max(1, totalQuestions - safeDiscarded);

  let scaledNetScore = rawNetScore;
  if (safeDiscarded > 0) {
    if (discardedQuestionRule === 'PRO_RATA') {
      scaledNetScore = round2(rawNetScore * (writtenMaxMarks / validQuestions));
    } else {
      scaledNetScore = round2(rawNetScore + safeDiscarded * marksPerCorrect);
    }
  }

  const accuracyPct = totalAttempted > 0 ? round2((totalCorrect / totalAttempted) * 100) : 0;

  // Eliminating blind guesses recovers the negative penalty; eliminating careless misreads recovers penalty + mark
  const leakageMarksRecoverable = round2(
    blindOr3OptWrong * negativePerWrong + misreadWrong * (marksPerCorrect + negativePerWrong),
  );
  const evCleanSimulatedScore = round2(
    Math.min(writtenMaxMarks, scaledNetScore + leakageMarksRecoverable),
  );

  return {
    totalCorrect,
    totalWrong,
    totalAttempted,
    totalQuestions,
    validQuestions,
    negativeLoss,
    rawNetScore,
    scaledNetScore,
    accuracyPct,
    breachedWrongCap: totalWrong > wrongAnswerCap,
    evCleanSimulatedScore,
    leakageMarksRecoverable,
    cutoffDelta: typeof categoryCutoff === 'number' ? round2(scaledNetScore - categoryCutoff) : null,
  };
}

export interface TypingScoreResult {
  qualified: boolean;
  disqualificationReason: string | null;
  projectedMarksOutOf20: number;
  byTopperPreset: Array<{ topperWpm: number; marksOutOf20: number }>;
  combinedMeritOutOf100: number | null;
}

export function computeTypingScore(params: {
  netWpm: number;
  accuracyPct: number;
  maxMarks?: number;
  minQualifyingNetWpm?: number;
  minQualifyingAccuracyPct?: number;
  referenceTopperWpm?: number;
  latestWrittenScore?: number;
  topperPresets?: number[];
}): TypingScoreResult {
  const {
    netWpm,
    accuracyPct,
    maxMarks = 20,
    minQualifyingNetWpm = 35,
    minQualifyingAccuracyPct = 95,
    referenceTopperWpm = 93,
    latestWrittenScore,
    topperPresets = [85, 93, 98],
  } = params;

  const speedFail = netWpm < minQualifyingNetWpm;
  const accFail = accuracyPct < minQualifyingAccuracyPct;
  const qualified = !speedFail && !accFail;

  let disqualificationReason: string | null = null;
  if (speedFail && accFail) {
    disqualificationReason = `Needs at least ${minQualifyingNetWpm} WPM and ${minQualifyingAccuracyPct}% accuracy to pass.`;
  } else if (speedFail) {
    disqualificationReason = `Below ${minQualifyingNetWpm} WPM minimum — scores 0 out of ${maxMarks}.`;
  } else if (accFail) {
    disqualificationReason = `Below ${minQualifyingAccuracyPct}% accuracy minimum — scores 0 out of ${maxMarks}.`;
  }

  const calc = (topper: number) => {
    if (!qualified || topper <= 0) return 0;
    return round2(Math.min(maxMarks, (netWpm / topper) * maxMarks));
  };

  const projectedMarksOutOf20 = calc(referenceTopperWpm);
  const byTopperPreset = topperPresets.map((w) => ({ topperWpm: w, marksOutOf20: calc(w) }));
  const combinedMeritOutOf100 =
    typeof latestWrittenScore === 'number'
      ? round2(latestWrittenScore + projectedMarksOutOf20)
      : null;

  return {
    qualified,
    disqualificationReason,
    projectedMarksOutOf20,
    byTopperPreset,
    combinedMeritOutOf100,
  };
}
