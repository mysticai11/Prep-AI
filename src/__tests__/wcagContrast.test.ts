import { describe, expect, it } from 'vitest';
import {
  AMOLED_SWISS,
  getContrastRatio,
  LIGHT_SWISS,
  MIDNIGHT_SWISS,
} from '../theme/tokens';

describe('Kuon Flagship v6 — WCAG 2.1 Contrast Guarantee', () => {
  const palettes = [LIGHT_SWISS, MIDNIGHT_SWISS, AMOLED_SWISS];

  for (const p of palettes) {
    it(`meets >= 4.5:1 AA on all text pairs and >= 3.0:1 on control outlines in ${p.mode}`, () => {
      // Primary flagship tokens
      expect(getContrastRatio(p.fg, p.bg)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.fg, p.plane)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.inkMuted, p.bg)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.inkMuted, p.plane)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.actionText, p.bg)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.actionText, p.plane)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.nowText, p.bg)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.nowText, p.plane)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.onFill, p.actionFill)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.onFill, p.nowFill)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.controlOutline, p.bg)).toBeGreaterThanOrEqual(3.0);

      // Backward-compatible semantic aliases
      expect(getContrastRatio(p.text, p.paper)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.muted, p.paper)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.ink, p.paper)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.rose, p.paper)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.ctaFg, p.ctaBg)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.onDone, p.donebg)).toBeGreaterThanOrEqual(4.5);
    });
  }
});
