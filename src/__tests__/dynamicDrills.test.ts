import { describe, expect, it } from 'vitest';
import { DRILL_DECK_CATALOG, generateDrillDeck } from '../core/drills';

describe('Phase D — 100% Dynamic Sharp Start Drills', () => {
  it('exposes 11 procedural decks (6 Speed Maths + 5 Fast Reasoning) with zero static lists', () => {
    expect(DRILL_DECK_CATALOG.length).toBe(11);
    expect(DRILL_DECK_CATALOG.filter((d) => d.tag === 'Speed').length).toBe(6);
    expect(DRILL_DECK_CATALOG.filter((d) => d.tag === 'Reas').length).toBe(5);
  });

  it('produces exact math, 4 distinct options, and valid answers across 50+ seeds per deck', () => {
    for (const meta of DRILL_DECK_CATALOG) {
      let ascendingCount = 0;
      let totalChecks = 0;
      for (let seed = 1; seed <= 50; seed++) {
        const deck = generateDrillDeck(meta.id, 10, seed * 7919);
        expect(deck.length).toBe(10);
        for (const c of deck) {
          totalChecks++;
          expect(c.options.length).toBe(4);
          expect(new Set(c.options).size).toBe(4);
          expect(c.correctIndex).toBeGreaterThanOrEqual(0);
          expect(c.correctIndex).toBeLessThan(4);
          expect(c.options[c.correctIndex]).toBe(c.correctAnswer);

          // Exact integer percentage check (zero rounding bugs!)
          const pctMatch = c.prompt.match(/^([\d.]+)% of (\d+) = \?$/);
          if (pctMatch) {
            const pct = Number(pctMatch[1]);
            const base = Number(pctMatch[2]);
            const exact = (base * pct) / 100;
            expect(Number.isInteger(exact)).toBe(true);
            expect(Number(c.correctAnswer)).toBe(exact);
          }

          // Exact multiplication check
          const mulMatch = c.prompt.match(/^(\d+) × (\d+) = \?$/);
          if (mulMatch) {
            expect(Number(c.correctAnswer)).toBe(Number(mulMatch[1]) * Number(mulMatch[2]));
          }

          // Guaranteed non-zero turn for Directions
          const dirMatch = c.prompt.match(/Turn (\d+)° CW, then (\d+)° ACW/);
          if (dirMatch) {
            const cw = Number(dirMatch[1]);
            const acw = Number(dirMatch[2]);
            expect((cw - acw + 360) % 360).not.toBe(0);
          }

          // Check options are actually shuffled (not 100% sorted ascending)
          if (meta.supportsKeypad) {
            const nums = c.options.map(Number);
            if (nums.every((n, i) => i === 0 || nums[i - 1] <= n)) {
              ascendingCount++;
            }
          }
        }
      }
      if (meta.supportsKeypad) {
        expect(ascendingCount).toBeLessThan(totalChecks * 0.35);
      }
    }
  });
});
