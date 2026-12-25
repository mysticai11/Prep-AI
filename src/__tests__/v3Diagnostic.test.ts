import { describe, expect, it } from 'vitest';
import {
  analyzeCbtAttempt,
  buildAutoRebalanceBlocks,
  formatDiagnosticBandLabel,
} from '../core/diagnosticEngine';
import {
  applyJkpSiNccBonus,
  evaluateNtUrduPaper2,
  evaluateOmrAttempt,
  getEvBreakevenPct,
} from '../core/scoring';
import { computeJkssbRelativeTyping, enforceTypingGuard } from '../core/typing';
import { buildStarterPyqData, validateImportedPyqPackJson } from '../seeds/pyqPacks/starterPyqPacks';
import { buildV2SeedSnapshot } from '../seeds/v2AcademicSeeds';

describe('Kuon v3 Official Rules, CBT Diagnostics & Typing Guard', () => {
  it('seeds all 7 distinct workspaces with accurate negative-marking & 60+ PYQ items', () => {
    const seed = buildV2SeedSnapshot();
    expect(seed.workspaces.length).toBe(7);

    const jkpsi = seed.workspaces.find((w) => w.id === 'jkpsi')!;
    const rrb = seed.workspaces.find((w) => w.id === 'rrb_ntpc')!;
    expect(jkpsi.max_marks).toBe(200);
    expect(jkpsi.neg_mark).toBe(0.5);
    expect(rrb.max_marks).toBe(100);
    expect(rrb.neg_mark).toBe(0.333);

    const pyq = buildStarterPyqData();
    expect(pyq.packs.length).toBe(6);
    expect(pyq.questions.length).toBe(62);
    const topicIds = new Set(seed.canonicalTopics.map((t) => t.id));
    for (const q of pyq.questions) {
      expect(topicIds.has(q.canonical_topic_id)).toBe(true);
    }
  });

  it('computes non-uniform J&K Bank section weights, EV breakeven (20% vs 25%), NCC bonus & NT Urdu gate', () => {
    expect(getEvBreakevenPct(1, 0.25)).toBe(20.0);
    expect(getEvBreakevenPct(1, 0.333)).toBe(25.0);

    const bankRun = evaluateOmrAttempt({
      posMark: 1,
      negMark: 0.25,
      sectionWeights: {
        Maths: { pos: 0.857, neg: 0.25 },
        Banking: { pos: 1.143, neg: 0.25 },
      },
      questions: [
        { qNo: 1, subject: 'Maths', selectedOption: 'A', correctOption: 'A', confidence: 'SURE' },
        { qNo: 2, subject: 'Banking', selectedOption: 'B', correctOption: 'B', confidence: 'SURE' },
      ],
    });
    expect(bankRun.score).toBe(2);

    expect(applyJkpSiNccBonus(130, 'C').total).toBe(140);
    expect(evaluateNtUrduPaper2(6.6, 13.4).qualified).toBe(true);
    expect(evaluateNtUrduPaper2(6.0, 18.0).qualified).toBe(false); // below 33% reading
  });

  it('enforces JKSSB word-locked backspace, <90% instant DQ & (X/93)*20 marks', () => {
    // Inside current word -> backspace allowed
    expect(enforceTypingGuard('hello wor', 'hello wo', 'JKSSB_WORD_LOCK')).toBe('hello wo');
    // Past spacebar -> blocked
    expect(enforceTypingGuard('hello ', 'hello', 'JKSSB_WORD_LOCK')).toBe('hello ');
    expect(enforceTypingGuard('hello w', 'hello', 'JKSSB_WORD_LOCK')).toBe('hello w');

    const dq = computeJkssbRelativeTyping(45, 89.5, 93);
    expect(dq.disqualified).toBe(true);
    expect(dq.marksOutOf20).toBe(0);

    const pass = computeJkssbRelativeTyping(35, 95, 93);
    expect(pass.disqualified).toBe(false);
    expect(pass.marksOutOf20).toBe(7.53);
  });

  it('classifies Strengths, Speed Gaps, Weaknesses & 2x2 Ego Traps from CBT telemetry', () => {
    const { questions } = buildStarterPyqData();
    const report = analyzeCbtAttempt({
      attemptId: 'att_1',
      totalBudgetSeconds: 180, // target 45s/Q for 4 Qs
      posMark: 1,
      negMark: 0.25,
      answers: [
        { question: questions[0], selectedIndex: questions[0].correct_index, timeSpentSec: 30, confidence: 'SURE', passNum: 1 },
        { question: questions[3], selectedIndex: questions[3].correct_index, timeSpentSec: 80, confidence: 'SURE', passNum: 1 },
        { question: questions[4], selectedIndex: (questions[4].correct_index + 1) % 4, timeSpentSec: 110, confidence: 'FIFTY_FIFTY', passNum: 2 },
        { question: questions[5], selectedIndex: null, timeSpentSec: 5, confidence: 'GUESS', passNum: 2 },
      ],
    });
    expect(report.quadrant.fastRight).toBe(1);
    expect(report.quadrant.overtimeRight).toBe(1);
    expect(report.quadrant.egoTrapWrong).toBe(1);
    expect(report.quadrant.unattempted).toBe(1);
    expect(report.autopsyCounts.TIME_TRAP).toBe(1);

    const rebalance = buildAutoRebalanceBlocks({
      workspaceId: 'jkssb',
      currentDayIndex: 1,
      topicDiagnostics: report.topicDiagnostics,
      topicTitleById: { [questions[3].canonical_topic_id]: 'Fund', [questions[4].canonical_topic_id]: 'Net' },
    });
    expect(rebalance.length).toBeGreaterThanOrEqual(2);
  });

  it('validates custom offline PYQ pack JSON safely', () => {
    const bad = validateImportedPyqPackJson('{"name":"Empty"}');
    expect(bad.ok).toBe(false);

    const good = validateImportedPyqPackJson(
      JSON.stringify({
        name: 'JKSSB 2026 Shift 2',
        workspaceId: 'jkssb',
        questions: [
          {
            subject: 'Computers',
            canonicalTopicId: 't_comp_office',
            stem: 'Excel AutoSum shortcut?',
            options: ['Alt + =', 'Ctrl + =', 'F2', 'F4'],
            correctIndex: 0,
            explanation: 'Alt + = inserts SUM.',
          },
        ],
      }),
    );
    expect(good.ok).toBe(true);
    expect(formatDiagnosticBandLabel('SPEED_GAP')).toBe('Too slow');
    expect(formatDiagnosticBandLabel('WEAKNESS')).toBe('Weak');
  });
});
