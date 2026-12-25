import { describe, expect, it } from 'vitest';
import {
  evaluateDestMistakes,
  synthesizeWeakKeyDrill,
} from '../core/typing';
import {
  analyzeCbtAttempt,
  computeEliminationEv,
  computeUnseenEasyTail,
} from '../core/diagnosticEngine';
import {
  applySafeCramNoReschedule,
  createFsrsMistakeRow,
  sortRecallQueueHypercorrectionFirst,
} from '../core/fsrs';
import { DRILL_DECK_CATALOG, generateDrillDeck } from '../core/drills';

describe('Kuon v4 Pure Core Engines', () => {
  it('evaluates SSC DEST full (1.0) and half (0.5) mistakes with exact rounding', () => {
    // 10 words: 1 full wrong word ("wrong"), 1 half cap mismatch ("Office"->"office"), 1 half punct ("end."->"end")
    const master = 'The Office conducted a clear test before the final end.';
    const typed = 'The office conducted a wrong test before the final end';
    const res = evaluateDestMistakes(master, typed);
    expect(res.fullMistakes).toBe(1);
    expect(res.halfMistakes).toBe(2);
    expect(res.totalPenalty).toBe(2); // 1 + 2*0.5
    expect(res.errorPct).toBe(20);
    expect(res.passesCpt5).toBe(false);
    expect(res.passesLdc7).toBe(false);
    expect(res.passesUr20).toBe(true);
  });

  it('penalizes double spaces as half mistakes in SSC DEST', () => {
    const res = evaluateDestMistakes('one two three four', 'one  two three four');
    expect(res.halfMistakes).toBe(1);
    expect(res.totalPenalty).toBe(0.5);
  });

  it('synthesizes weak-key drills biased toward top mistyped characters', () => {
    const drill = synthesizeWeakKeyDrill([{ key: 'q', count: 8 }], 30);
    const words = drill.split(' ');
    expect(words.length).toBe(30);
    const qHits = words.filter((w) => w.includes('q')).length;
    expect(qHits).toBeGreaterThanOrEqual(20);
  });

  it('computes exact option-elimination EV across -1/4 and -1/3 penalties', () => {
    // -1/4 penalty: 0 struck -> 0.25*1 - 0.75*0.25 = +0.0625; 2 struck -> 0.5*1 - 0.5*0.25 = +0.375
    expect(computeEliminationEv(2, 1, 0.25).expectedValue).toBe(0.375);
    expect(computeEliminationEv(2, 1, 0.25).verdict).toBe('POSITIVE');
    // -1/3 penalty: 0 struck -> 0.25*1 - 0.75*(1/3) = 0 (ZERO EV!)
    expect(computeEliminationEv(0, 1, 1 / 3).verdict).toBe('ZERO');
    // Harsh -0.5 penalty on +1 -> 0 struck = -0.125 (NEGATIVE EV!)
    expect(computeEliminationEv(0, 1, 0.5).verdict).toBe('NEGATIVE');
  });

  it('detects unseen easy tail questions in final 25% of mock', () => {
    const mkQ = (id: string, diff: 'EASY' | 'HARD') => ({
      id,
      pack_id: 'p',
      workspace_ids_json: '["jkssb"]',
      subject: 'Computers',
      canonical_topic_id: 't_comp_office',
      pyq_exam: 'T',
      pyq_year: 2026,
      difficulty: diff,
      stem: 'Q',
      options_json: '["a","b","c","d"]',
      correct_index: 0,
      explanation: 'e',
      shortcut_tip: 's',
    });
    const answers = [
      { question: mkQ('1', 'EASY'), selectedIndex: 0, timeSpentSec: 20, confidence: 'SURE' as const, passNum: 1 as const },
      { question: mkQ('2', 'EASY'), selectedIndex: 0, timeSpentSec: 20, confidence: 'SURE' as const, passNum: 1 as const },
      { question: mkQ('3', 'EASY'), selectedIndex: 0, timeSpentSec: 20, confidence: 'SURE' as const, passNum: 1 as const },
      { question: mkQ('4', 'EASY'), selectedIndex: null, timeSpentSec: 0, confidence: 'SURE' as const, passNum: 1 as const },
    ];
    expect(computeUnseenEasyTail(answers)).toBe(1);
    const report = analyzeCbtAttempt({ attemptId: 'a1', answers, totalBudgetSeconds: 240, posMark: 1, negMark: 0.25 });
    expect(report.unseenEasyTailCount).toBe(1);
  });

  it('flags SURE + WRONG as Hypercorrection and preserves cards unchanged in Safe Taper Cram', () => {
    const normal = createFsrsMistakeRow({ id: 'c1', subject: 'Maths', bucket: 'CONCEPT', prompt: 'p', answer: 'a', nowMs: 1000 });
    const hyper = createFsrsMistakeRow({ id: 'c2', subject: 'Maths', bucket: 'SILLY_NOT', prompt: 'p2', answer: 'a2', isHypercorrection: true, trapTag: 'NOT', nowMs: 5000 });
    const sorted = sortRecallQueueHypercorrectionFirst([normal, hyper]);
    expect(sorted[0].id).toBe('c2');

    const crammed = applySafeCramNoReschedule(hyper);
    expect(crammed.stability).toBe(hyper.stability);
    expect(crammed.difficulty).toBe(hyper.difficulty);
    expect(crammed.due_at).toBe(hyper.due_at);
    expect(crammed.reps).toBe(hyper.reps);
  });

  it('loads only dynamic Speed Maths and Fast Reasoning decks in Quick Grind', () => {
    expect(DRILL_DECK_CATALOG.length).toBe(11);
    for (const meta of DRILL_DECK_CATALOG) {
      expect(['Speed', 'Reas']).toContain(meta.tag);
      expect(['MS_SHORTCUTS', 'PORTS_OSI', 'JK_ONE_LINERS', 'POLITY_SCIENCE', 'FRACTION_REFLEX']).not.toContain(meta.id);
      const deck = generateDrillDeck(meta.id, 8, 12345);
      expect(deck.length).toBeGreaterThanOrEqual(8);
      for (const c of deck) {
        expect(c.options.length).toBe(4);
        expect(c.correctIndex).toBeGreaterThanOrEqual(0);
        expect(c.correctIndex).toBeLessThan(4);
        expect(c.options[c.correctIndex]).toBe(c.correctAnswer);
        expect(typeof c.isNumericAnswer).toBe('boolean');
      }
    }
  });
});
