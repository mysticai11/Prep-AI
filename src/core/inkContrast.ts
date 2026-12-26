// Pure TypeScript surface-aware cel-ink contrast resolver (zero RN / Expo imports).

export type InkSurface = 'cobalt' | 'light' | 'dark';

export interface CutInkColors {
  slash: string;
  core: string;
  flash: string;
}

/**
 * Selects cel-ink slash colors that maintain >= 3.0:1 graphical contrast
 * against the owning row/cell surface (never Cobalt-on-Cobalt or white-on-white).
 */
export function resolveCutInkColors(surface: InkSurface): CutInkColors {
  if (surface === 'cobalt') {
    return {
      slash: '#FFFFFF',
      core: '#0B0F2A',
      flash: 'rgba(255, 255, 255, 0.16)',
    };
  }
  if (surface === 'light') {
    return {
      slash: '#2B3FCB',
      core: '#0B0F2A',
      flash: 'rgba(43, 63, 203, 0.12)',
    };
  }
  return {
    slash: '#8FA3FD',
    core: '#FFFFFF',
    flash: 'rgba(143, 163, 253, 0.16)',
  };
}
