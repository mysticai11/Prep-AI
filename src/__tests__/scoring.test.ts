import { describe, expect, it } from 'vitest';
import { computeMockScore, computeTypingScore } from '../core/engine/scoring';

describe('scoring', () => {
  it('scales JKSSB pro-rata score accurately when 3 questions are discarded', () => {
    const res = computeMockScore({
      sections: [
        { sectionId: 'all', totalQuestions: 80, correct: 60, wrong: 8, unattempted: 9 },
      ],
      writtenMaxMarks: 80,
      discardedQuestions: 3,
      negativePerWrong: 0.25,
      wrongAnswerCap: 12,
    });
    expect(res.rawNetScore).toBe(58);
    expect(res.validQuestions).toBe(77);
    expect(res.scaledNetScore).toBe(60.26);
    expect(res.breachedWrongCap).toBe(false);
  });

  it('flags wrong-answer cap breach above 12 wrongs and simulates EV cleanup', () => {
    const res = computeMockScore({
      sections: [
        {
          sectionId: 'all',
          totalQuestions: 80,
          correct: 55,
          wrong: 14,
          unattempted: 11,
          blindOr3OptWrong: 4,
          misreadWrong: 2,
        },
      ],
      writtenMaxMarks: 80,
      wrongAnswerCap: 12,
    });
    expect(res.breachedWrongCap).toBe(true);
    expect(res.leakageMarksRecoverable).toBe(3.5);
  });

  it('enforces hard 0 marks below 35 WPM even at 99% accuracy', () => {
    const res = computeTypingScore({ netWpm: 34.9, accuracyPct: 99, referenceTopperWpm: 93 });
    expect(res.qualified).toBe(false);
    expect(res.projectedMarksOutOf20).toBe(0);
  });

  it('enforces hard 0 marks below 95% accuracy even at 48 WPM', () => {
    const res = computeTypingScore({ netWpm: 48, accuracyPct: 94.9, referenceTopperWpm: 93 });
    expect(res.qualified).toBe(false);
    expect(res.projectedMarksOutOf20).toBe(0);
  });

  it('computes exact relative marks against 93 WPM topper', () => {
    const res = computeTypingScore({ netWpm: 46.5, accuracyPct: 96, referenceTopperWpm: 93 });
    expect(res.qualified).toBe(true);
    expect(res.projectedMarksOutOf20).toBe(10);
  });
});
