import { describe, expect, it } from 'vitest';
import {
  AMOLED_SWISS,
  getContrastRatio,
  LIGHT_SWISS,
  MIDNIGHT_SWISS,
} from '../theme/tokens';

describe('Unslop Calm Precision — WCAG 2.1 AA Contrast Guarantee', () => {
  const palettes = [LIGHT_SWISS, MIDNIGHT_SWISS, AMOLED_SWISS];

  for (const p of palettes) {
    it(`meets >= 4.5:1 AA on every semantic pair in ${p.mode} theme`, () => {
      expect(getContrastRatio(p.text, p.paper)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.text, p.surface)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.soft, p.paper)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.soft, p.surface)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.muted, p.paper)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.muted, p.surface)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.ink, p.paper)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.ink, p.surface)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.rose, p.paper)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.rose, p.surface)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.success, p.surface)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.text, p.wash)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.ctaFg, p.ctaBg)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.onInk, p.ink)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.onRose, p.rose)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.onDone, p.donebg)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.onText, p.text)).toBeGreaterThanOrEqual(4.5);
    });
  }
});
