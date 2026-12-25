import { describe, expect, it } from 'vitest';
import { generateMentalMathsDeck } from '../core/drills';
import { createFsrsMistakeRow, getIntervalPreviews, gradeFsrsCard } from '../core/fsrs';
import {
  computeCrossExamReadinessPct,
  computeMarksPerHour,
  cycleMasteryStatus,
  getTop60HighYieldTopicIds,
  projectWorkspaceTopics,
} from '../core/knowledgeGraph';
import {
  absorbMissedThisWeek,
  applySevenDayEmergencyPrune,
  compressDayToTwoHours,
  computePeakEnergyWindow,
  isDayInTaperWindow,
  rippleBlocksForward,
} from '../core/schedule';
import {
  computeAutopsySummary,
  computeGuessingEv,
  evaluateOmrAttempt,
} from '../core/scoring';
import { aggregateWeakKeys, enforceStrictNoBackspace, evaluateTypingInput } from '../core/typing';
import { buildV2SeedSnapshot } from '../seeds/v2AcademicSeeds';

describe('Kuon v2 Pure Engines', () => {
  it('seeds all 7 workspaces richly while keeping user history tables strictly empty', () => {
    const snap = buildV2SeedSnapshot();
    expect(snap.workspaces.length).toBe(7);
    expect(snap.canonicalTopics.length).toBeGreaterThanOrEqual(25);
    expect(snap.cheatSheets.length).toBe(6);
    expect(snap.mockAttempts.length).toBe(0);
    expect(snap.typingSessions.length).toBe(0);
    expect(snap.fsrsCards.length).toBe(0);
    expect(snap.telemetrySessions.length).toBe(0);
  });

  it('compresses a full study day to <= 120 minutes while prioritizing high-yield topics', () => {
    const snap = buildV2SeedSnapshot();
    const day1 = snap.studyBlocks.filter((b) => b.workspace_id === 'jkssb' && b.day_index === 1);
    const hy = new Set(['t_comp_office', 't_math_num']);
    const res = compressDayToTwoHours(day1, hy, 120);
    expect(res.totalMins).toBeLessThanOrEqual(120);
    expect(res.blocks.length).toBe(day1.length);
  });

  it('absorbs missed blocks within the current week and ripples pending blocks forward cleanly', () => {
    const snap = buildV2SeedSnapshot();
    const jkBlocks = snap.studyBlocks.filter((b) => b.workspace_id === 'jkssb' && b.day_index <= 3);
    const absorbed = absorbMissedThisWeek(jkBlocks, 2);
    expect(absorbed.every((b) => b.day_index >= 2)).toBe(true);

    const rippled = rippleBlocksForward(jkBlocks, 1, 62);
    expect(rippled.filter((b) => b.day_index === 1).length).toBe(0);
  });

  it('enforces 10-day taper detection (Day 53..62) and 7-day emergency 60% core pruning', () => {
    expect(isDayInTaperWindow(52, 62, 10)).toBe(false);
    expect(isDayInTaperWindow(53, 62, 10)).toBe(true);
    expect(isDayInTaperWindow(62, 62, 10)).toBe(true);

    const snap = buildV2SeedSnapshot();
    const enriched = projectWorkspaceTopics({
      workspaceId: 'jkssb',
      canonicalTopics: snap.canonicalTopics,
      workspaceTopics: snap.workspaceTopics,
    });
    const top60 = getTop60HighYieldTopicIds(enriched);
    const jkBlocks = snap.studyBlocks.filter((b) => b.workspace_id === 'jkssb');
    const pruned = applySevenDayEmergencyPrune(jkBlocks, top60, 1);
    expect(pruned.length).toBeLessThan(jkBlocks.length);
  });

  it('carries canonical mastery across workspaces and ranks by Marks-per-Hour', () => {
    const snap = buildV2SeedSnapshot();
    expect(cycleMasteryStatus('TODO')).toBe('OKAY');
    expect(cycleMasteryStatus('OKAY')).toBe('SOLID');
    expect(cycleMasteryStatus('SOLID')).toBe('TODO');
    expect(computeMarksPerHour(7, 4)).toBe(1.75);

    const compOffice = snap.canonicalTopics.find((t) => t.id === 't_comp_office')!;
    compOffice.mastery_status = 'SOLID';
    const jkReadiness = computeCrossExamReadinessPct(
      projectWorkspaceTopics({
        workspaceId: 'jkssb',
        canonicalTopics: snap.canonicalTopics,
        workspaceTopics: snap.workspaceTopics,
      }),
    );
    const sscReadiness = computeCrossExamReadinessPct(
      projectWorkspaceTopics({
        workspaceId: 'ssc',
        canonicalTopics: snap.canonicalTopics,
        workspaceTopics: snap.workspaceTopics,
      }),
    );
    expect(jkReadiness.done).toBe(1);
    expect(sscReadiness.done).toBe(1);
  });

  it('computes 2-Pass OMR negative marking, 50/50 Guessing EV sign flip, and 5-Bucket Free Marks', () => {
    const posEvRun = evaluateOmrAttempt({
      posMark: 1,
      negMark: 0.25,
      questions: [
        { qNo: 1, subject: 'Computers', selectedOption: 'A', correctOption: 'A', confidence: 'FIFTY_FIFTY' },
        { qNo: 2, subject: 'Computers', selectedOption: 'B', correctOption: 'B', confidence: 'FIFTY_FIFTY' },
        { qNo: 3, subject: 'Maths', selectedOption: 'C', correctOption: 'D', confidence: 'FIFTY_FIFTY', bucketIfWrong: 'FORMULA' },
        { qNo: 4, subject: 'English', selectedOption: 'A', correctOption: 'B', confidence: 'SURE', bucketIfWrong: 'SILLY_NOT' },
      ],
    });
    expect(posEvRun.score).toBe(1.5); // 2*1 - 2*0.25 = 1.5

    const ev = computeGuessingEv({
      posMark: 1,
      negMark: 0.25,
      attempts: [
        {
          id: 'm1',
          workspace_id: 'jkssb',
          taken_at: 1,
          score: posEvRun.score,
          max_marks: 4,
          pass1_sec: 100,
          pass2_sec: 50,
          sure_correct: posEvRun.sureCorrect,
          sure_total: posEvRun.sureTotal,
          fifty_correct: posEvRun.fiftyCorrect,
          fifty_total: posEvRun.fiftyTotal,
          guess_correct: 0,
          guess_total: 0,
          autopsy_json: JSON.stringify(posEvRun.autopsy),
          sectional_json: JSON.stringify(posEvRun.sectional),
        },
      ],
    });
    expect(ev?.isPositiveEv).toBe(true); // 67% hit rate -> +0.58 EV

    const autopsy = computeAutopsySummary(
      [
        {
          id: 'm1',
          workspace_id: 'jkssb',
          taken_at: 1,
          score: 1.5,
          max_marks: 4,
          pass1_sec: 100,
          pass2_sec: 50,
          sure_correct: 0,
          sure_total: 1,
          fifty_correct: 2,
          fifty_total: 3,
          guess_correct: 0,
          guess_total: 0,
          autopsy_json: JSON.stringify(posEvRun.autopsy),
          sectional_json: JSON.stringify(posEvRun.sectional),
        },
      ],
      1,
      0.25,
    );
    expect(autopsy?.freeMarksOnTable).toBe(2.5); // (1 FORMULA + 1 SILLY_NOT) * 1.25
  });

  it('schedules FSRS cards with clean default intervals and updates due_at on grading', () => {
    const card = createFsrsMistakeRow({
      id: 'c1',
      subject: 'Computers',
      bucket: 'FORMULA',
      prompt: 'Excel $A$1 shortcut?',
      answer: 'F4',
      nowMs: 1_700_000_000_000,
    });
    const previews = getIntervalPreviews(card, 1_700_000_000_000);
    expect(previews.AGAIN).toBe('10m');
    expect(previews.HARD).toBe('1d');
    expect(previews.GOOD).toBe('3d');
    expect(previews.EASY).toBe('7d');

    const graded = gradeFsrsCard(card, 'GOOD', 1_700_000_000_000);
    expect(graded.reps).toBe(1);
    expect(graded.due_at).toBeGreaterThan(1_700_000_000_000);
  });

  it('enforces strict No-Backspace and aggregates Weak-Key error heatmap', () => {
    expect(enforceStrictNoBackspace('hello', 'hell', true)).toBe('hello');
    expect(enforceStrictNoBackspace('hello', 'hell', false)).toBe('hell');

    const evalRes = evaluateTypingInput({
      passage: 'the cat',
      typed: 'tge czt',
      elapsedSeconds: 12,
    });
    expect(evalRes.errorCount).toBe(2);
    expect(evalRes.weakKeys.h).toBe(1);
    expect(evalRes.weakKeys.a).toBe(1);

    const agg = aggregateWeakKeys([{ weak_keys_json: JSON.stringify(evalRes.weakKeys) }]);
    expect(agg.length).toBe(2);
  });

  it('generates procedural Mental Maths drills and returns empty peak window with zero telemetry', () => {
    const deck = generateMentalMathsDeck(10, 42);
    expect(deck.length).toBe(10);
    expect(deck[0].options.length).toBe(4);
    expect(computePeakEnergyWindow([]).hasData).toBe(false);
  });
});
