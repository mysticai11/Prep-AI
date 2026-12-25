import type {
  DbPyqAttemptItemRow,
  DbPyqQuestionRow,
  DbStudyBlockRow,
} from '../db/repository';
import type { ConfidenceTag, ErrorBucket, SectionWeightRule } from './scoring';

export type DiagnosticBand = 'STRENGTH' | 'SPEED_GAP' | 'SHAKY' | 'WEAKNESS';

export function formatDiagnosticBandLabel(band: DiagnosticBand): string {
  if (band === 'STRENGTH') return 'Strong';
  if (band === 'SPEED_GAP') return 'Too slow';
  if (band === 'SHAKY') return 'Needs work';
  return 'Weak';
}

export interface AttemptQuadrantSummary {
  fastRight: number;
  overtimeRight: number;
  fastWrong: number;
  egoTrapWrong: number;
  unattempted: number;
  egoTrapSecondsWasted: number;
}

export interface TopicDiagnosticResult {
  canonicalTopicId: string;
  subject: string;
  correct: number;
  wrong: number;
  unattempted: number;
  accuracyPct: number;
  avgSecPerQ: number;
  band: DiagnosticBand;
}

export interface CbtQuestionAnswer {
  question: DbPyqQuestionRow;
  selectedIndex: number | null;
  timeSpentSec: number;
  confidence: ConfidenceTag;
  passNum: 1 | 2;
}

export interface CbtAnalysisReport {
  score: number;
  maxMarks: number;
  targetSecPerQ: number;
  quadrant: AttemptQuadrantSummary;
  unseenEasyTailCount: number;
  hypercorrectionCount: number;
  topicDiagnostics: TopicDiagnosticResult[];
  attemptItems: DbPyqAttemptItemRow[];
  wrongQuestions: Array<{
    question: DbPyqQuestionRow;
    selectedIndex: number;
    timeSpentSec: number;
    confidence: ConfidenceTag;
    autoBucket: ErrorBucket;
    isHypercorrection: boolean;
  }>;
  autopsyCounts: Record<ErrorBucket, number>;
  sureCorrect: number;
  sureTotal: number;
  fiftyCorrect: number;
  fiftyTotal: number;
  guessCorrect: number;
  guessTotal: number;
  sectionalSummary: Array<{
    subject: string;
    correct: number;
    wrong: number;
    total: number;
    accuracyPct: number;
  }>;
}

export function computeEliminationEv(
  struckOutCount: number,
  posMark: number,
  negMark: number,
): { remainingOptions: number; expectedValue: number; verdict: 'POSITIVE' | 'ZERO' | 'NEGATIVE' } {
  const clamped = Math.max(0, Math.min(3, Math.floor(struckOutCount)));
  const remainingOptions = 4 - clamped;
  const pRight = 1 / remainingOptions;
  const pWrong = 1 - pRight;
  const ev = Number((pRight * posMark - pWrong * negMark).toFixed(3));
  const verdict: 'POSITIVE' | 'ZERO' | 'NEGATIVE' =
    ev > 0.001 ? 'POSITIVE' : ev < -0.001 ? 'NEGATIVE' : 'ZERO';
  return { remainingOptions, expectedValue: ev, verdict };
}

export function computeUnseenEasyTail(answers: CbtQuestionAnswer[]): number {
  if (answers.length === 0) return 0;
  const tailStart = Math.floor(answers.length * 0.75);
  let count = 0;
  for (let i = tailStart; i < answers.length; i++) {
    const a = answers[i];
    if (
      a.selectedIndex === null &&
      a.timeSpentSec === 0 &&
      (a.question.difficulty === 'EASY' || a.question.difficulty === 'MEDIUM')
    ) {
      count += 1;
    }
  }
  return count;
}

export function classifyTopicDiagnosticBand(
  accuracyPct: number,
  avgSecPerQ: number,
  targetSecPerQ: number,
): DiagnosticBand {
  if (accuracyPct >= 80 && avgSecPerQ <= 1.1 * targetSecPerQ) return 'STRENGTH';
  if (accuracyPct >= 80 && avgSecPerQ > 1.4 * targetSecPerQ) return 'SPEED_GAP';
  if (accuracyPct >= 55) return 'SHAKY';
  return 'WEAKNESS';
}

export function analyzeCbtAttempt(params: {
  attemptId: string;
  answers: CbtQuestionAnswer[];
  totalBudgetSeconds: number;
  posMark: number;
  negMark: number;
  sectionWeights?: Record<string, SectionWeightRule>;
}): CbtAnalysisReport {
  const { attemptId, answers, totalBudgetSeconds, posMark, negMark, sectionWeights } = params;
  const targetSecPerQ = Math.max(20, totalBudgetSeconds / Math.max(1, answers.length));

  let score = 0;
  let maxMarks = 0;
  let sureCorrect = 0;
  let sureTotal = 0;
  let fiftyCorrect = 0;
  let fiftyTotal = 0;
  let guessCorrect = 0;
  let guessTotal = 0;

  const quadrant: AttemptQuadrantSummary = {
    fastRight: 0,
    overtimeRight: 0,
    fastWrong: 0,
    egoTrapWrong: 0,
    unattempted: 0,
    egoTrapSecondsWasted: 0,
  };

  const autopsyCounts: Record<ErrorBucket, number> = {
    CONCEPT: 0,
    FORMULA: 0,
    SILLY_NOT: 0,
    TIME_TRAP: 0,
    BAD_50_50: 0,
  };

  const topicAgg = new Map<
    string,
    { subject: string; correct: number; wrong: number; unattempted: number; totalSec: number; attempted: number }
  >();
  const secAgg = new Map<string, { correct: number; wrong: number; total: number }>();
  const attemptItems: DbPyqAttemptItemRow[] = [];
  const wrongQuestions: CbtAnalysisReport['wrongQuestions'] = [];

  for (const ans of answers) {
    const q = ans.question;
    const w = sectionWeights?.[q.subject] ?? { pos: posMark, neg: negMark };
    maxMarks += w.pos;

    const tEntry = topicAgg.get(q.canonical_topic_id) ?? {
      subject: q.subject,
      correct: 0,
      wrong: 0,
      unattempted: 0,
      totalSec: 0,
      attempted: 0,
    };
    const sEntry = secAgg.get(q.subject) ?? { correct: 0, wrong: 0, total: 0 };
    sEntry.total += 1;

    let isCorrect = false;
    let autoBucket: ErrorBucket | null = null;

    if (ans.selectedIndex === null) {
      quadrant.unattempted += 1;
      tEntry.unattempted += 1;
    } else {
      isCorrect = ans.selectedIndex === q.correct_index;
      tEntry.attempted += 1;
      tEntry.totalSec += ans.timeSpentSec;

      if (isCorrect) {
        score += w.pos;
        sEntry.correct += 1;
        tEntry.correct += 1;
        if (ans.timeSpentSec > 1.25 * targetSecPerQ) quadrant.overtimeRight += 1;
        else quadrant.fastRight += 1;
      } else {
        score -= w.neg;
        sEntry.wrong += 1;
        tEntry.wrong += 1;
        const isEgoTrap = ans.timeSpentSec > 90 || ans.timeSpentSec > 1.4 * targetSecPerQ;
        if (isEgoTrap) {
          quadrant.egoTrapWrong += 1;
          quadrant.egoTrapSecondsWasted += ans.timeSpentSec;
          autoBucket = 'TIME_TRAP';
        } else {
          quadrant.fastWrong += 1;
          autoBucket = ans.confidence === 'FIFTY_FIFTY' ? 'BAD_50_50' : 'CONCEPT';
        }
        const isHypercorrection = ans.confidence === 'SURE';
        autopsyCounts[autoBucket] += 1;
        wrongQuestions.push({
          question: q,
          selectedIndex: ans.selectedIndex,
          timeSpentSec: ans.timeSpentSec,
          confidence: ans.confidence,
          autoBucket,
          isHypercorrection,
        });
      }

      if (ans.confidence === 'SURE') {
        sureTotal += 1;
        if (isCorrect) sureCorrect += 1;
      } else if (ans.confidence === 'FIFTY_FIFTY') {
        fiftyTotal += 1;
        if (isCorrect) fiftyCorrect += 1;
      } else {
        guessTotal += 1;
        if (isCorrect) guessCorrect += 1;
      }
    }

    topicAgg.set(q.canonical_topic_id, tEntry);
    secAgg.set(q.subject, sEntry);

    attemptItems.push({
      id: `pai_${attemptId}_${q.id}`,
      attempt_id: attemptId,
      question_id: q.id,
      canonical_topic_id: q.canonical_topic_id,
      selected_index: ans.selectedIndex,
      is_correct: isCorrect ? 1 : 0,
      time_spent_sec: ans.timeSpentSec,
      confidence: ans.confidence,
      pass_num: ans.passNum,
      autopsy_bucket: autoBucket,
    });
  }

  const topicDiagnostics: TopicDiagnosticResult[] = Array.from(topicAgg.entries()).map(
    ([canonicalTopicId, t]) => {
      const attempted = t.correct + t.wrong;
      const accuracyPct = attempted > 0 ? Math.round((t.correct / attempted) * 100) : 0;
      const avgSecPerQ = attempted > 0 ? Math.round(t.totalSec / attempted) : Math.round(targetSecPerQ);
      return {
        canonicalTopicId,
        subject: t.subject,
        correct: t.correct,
        wrong: t.wrong,
        unattempted: t.unattempted,
        accuracyPct,
        avgSecPerQ,
        band: classifyTopicDiagnosticBand(accuracyPct, avgSecPerQ, targetSecPerQ),
      };
    },
  );

  const sectionalSummary = Array.from(secAgg.entries()).map(([subject, s]) => ({
    subject,
    correct: s.correct,
    wrong: s.wrong,
    total: s.total,
    accuracyPct: s.correct + s.wrong > 0 ? Math.round((s.correct / (s.correct + s.wrong)) * 100) : 0,
  }));

  const unseenEasyTailCount = computeUnseenEasyTail(answers);
  const hypercorrectionCount = wrongQuestions.filter((w) => w.isHypercorrection).length;

  return {
    score: Number(score.toFixed(2)),
    maxMarks: Number(maxMarks.toFixed(2)),
    targetSecPerQ: Number(targetSecPerQ.toFixed(1)),
    quadrant,
    unseenEasyTailCount,
    hypercorrectionCount,
    topicDiagnostics,
    attemptItems,
    wrongQuestions,
    autopsyCounts,
    sureCorrect,
    sureTotal,
    fiftyCorrect,
    fiftyTotal,
    guessCorrect,
    guessTotal,
    sectionalSummary,
  };
}

export function buildAutoRebalanceBlocks(params: {
  workspaceId: string;
  currentDayIndex: number;
  topicDiagnostics: TopicDiagnosticResult[];
  topicTitleById: Record<string, string>;
  maxDay?: number;
}): DbStudyBlockRow[] {
  const { workspaceId, currentDayIndex, topicDiagnostics, topicTitleById, maxDay } = params;
  const targets = topicDiagnostics.filter(
    (td) => td.band === 'WEAKNESS' || td.band === 'SPEED_GAP',
  );
  const capDay = maxDay ?? Math.max(62, currentDayIndex + 7);
  return targets.slice(0, 7).map((td, idx) => {
    const day = Math.min(capDay, currentDayIndex + 1 + idx);
    const title = topicTitleById[td.canonicalTopicId] ?? td.subject;
    return {
      id: `diag_reb_${Date.now()}_${idx}`,
      workspace_id: workspaceId,
      day_index: day,
      topic_id: td.canonicalTopicId,
      title:
        td.band === 'SPEED_GAP'
          ? `Speed practice: ${title}`
          : `Revise weak topic: ${title}`,
      subject: td.subject,
      mins: td.band === 'SPEED_GAP' ? 30 : 45,
      status: 'PENDING',
      completed_at: null,
      pushed_from_day: null,
    };
  });
}

export function computeHistoricalQuadrant(
  items: DbPyqAttemptItemRow[],
  targetSecPerQ = 60,
): AttemptQuadrantSummary | null {
  if (items.length === 0) return null;
  const summary: AttemptQuadrantSummary = {
    fastRight: 0,
    overtimeRight: 0,
    fastWrong: 0,
    egoTrapWrong: 0,
    unattempted: 0,
    egoTrapSecondsWasted: 0,
  };
  for (const it of items) {
    if (it.selected_index === null) {
      summary.unattempted += 1;
    } else if (it.is_correct === 1) {
      if (it.time_spent_sec > 1.25 * targetSecPerQ) summary.overtimeRight += 1;
      else summary.fastRight += 1;
    } else {
      if (it.time_spent_sec > 90 || it.time_spent_sec > 1.4 * targetSecPerQ) {
        summary.egoTrapWrong += 1;
        summary.egoTrapSecondsWasted += it.time_spent_sec;
      } else {
        summary.fastWrong += 1;
      }
    }
  }
  return summary;
}
