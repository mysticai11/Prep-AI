import { describe, expect, it } from 'vitest';
import { resolveCutInkColors } from '../core/inkContrast';
import {
  AMOLED_SWISS,
  getContrastRatio,
  LIGHT_SWISS,
  MIDNIGHT_SWISS,
  SAKURA_SWISS,
} from '../theme/tokens';

describe('Kuon Flagship v6 — WCAG 2.1 Contrast Guarantee', () => {
  const palettes = [LIGHT_SWISS, MIDNIGHT_SWISS, AMOLED_SWISS, SAKURA_SWISS];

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
      expect(getContrastRatio(p.railAccent, p.bg)).toBeGreaterThanOrEqual(3.0);
      expect(getContrastRatio(p.railAccent, p.plane)).toBeGreaterThanOrEqual(3.0);

      // Backward-compatible semantic aliases
      expect(getContrastRatio(p.text, p.paper)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.muted, p.paper)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.ink, p.paper)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.rose, p.paper)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.ctaFg, p.ctaBg)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(p.onDone, p.donebg)).toBeGreaterThanOrEqual(4.5);
    });
  }

  it('selects surface-aware Cut ink with >= 3.0:1 contrast on cobalt, light, and dark rows', () => {
    const cobaltInk = resolveCutInkColors('cobalt');
    expect(getContrastRatio(cobaltInk.slash, LIGHT_SWISS.actionFill)).toBeGreaterThanOrEqual(3.0);

    const lightInk = resolveCutInkColors('light');
    expect(getContrastRatio(lightInk.slash, LIGHT_SWISS.bg)).toBeGreaterThanOrEqual(3.0);

    const darkInk = resolveCutInkColors('dark');
    expect(getContrastRatio(darkInk.slash, MIDNIGHT_SWISS.bg)).toBeGreaterThanOrEqual(3.0);
    expect(getContrastRatio(darkInk.slash, AMOLED_SWISS.bg)).toBeGreaterThanOrEqual(3.0);
  });

  it('meets >= 4.5:1 AA on Sakura Paper blush tint surface', () => {
    expect(getContrastRatio(SAKURA_SWISS.fg, SAKURA_SWISS.wash)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(SAKURA_SWISS.inkMuted, SAKURA_SWISS.wash)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(SAKURA_SWISS.nowText, SAKURA_SWISS.wash)).toBeGreaterThanOrEqual(4.5);
  });
});
