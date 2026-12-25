export type SwissThemeMode = 'LIGHT' | 'MIDNIGHT' | 'AMOLED';

export interface SwissTokens {
  mode: SwissThemeMode;
  paper: string;
  text: string;
  soft: string;
  ink: string;
  rose: string;
  rule: string;
  line: string;
  wash: string;
  donebg: string;
  onInk: string;
  onRose: string;
  onDone: string;
  onText: string;
  // Fixed semantic tokens across all 3 themes
  nextBg: '#B4265A';
  nextFg: '#FFFFFF';
  doneFg: '#FFFFFF';
  startPillBg: '#FFFFFF';
  startPillFg: '#9E1E50';
  scrim: 'rgba(5, 7, 24, 0.55)';
  isDark: boolean;
}

export const LIGHT_SWISS: SwissTokens = {
  mode: 'LIGHT',
  paper: '#FFFFFF',
  text: '#0D1030',
  soft: '#464C73',
  ink: '#2436B8',
  rose: '#B4265A',
  rule: '#0D1030',
  line: '#D8DBF0',
  wash: '#F1F2FB',
  donebg: '#2B3FCB',
  onInk: '#FFFFFF',
  onRose: '#FFFFFF',
  onDone: '#FFFFFF',
  onText: '#FFFFFF',
  nextBg: '#B4265A',
  nextFg: '#FFFFFF',
  doneFg: '#FFFFFF',
  startPillBg: '#FFFFFF',
  startPillFg: '#9E1E50',
  scrim: 'rgba(5, 7, 24, 0.55)',
  isDark: false,
};

export const MIDNIGHT_SWISS: SwissTokens = {
  mode: 'MIDNIGHT',
  paper: '#0B0F2A',
  text: '#F7F8FF',
  soft: '#B8BEE6',
  ink: '#B6C7FF',
  rose: '#FF94B7',
  rule: '#495294',
  line: '#283063',
  wash: '#171D48',
  donebg: '#2A3796',
  onInk: '#0B0F2A',
  onRose: '#0B0F2A',
  onDone: '#FFFFFF',
  onText: '#0B0F2A',
  nextBg: '#B4265A',
  nextFg: '#FFFFFF',
  doneFg: '#FFFFFF',
  startPillBg: '#FFFFFF',
  startPillFg: '#9E1E50',
  scrim: 'rgba(5, 7, 24, 0.55)',
  isDark: true,
};

export const AMOLED_SWISS: SwissTokens = {
  mode: 'AMOLED',
  paper: '#000000',
  text: '#FFFFFF',
  soft: '#B2B8DE',
  ink: '#8FA8FF',
  rose: '#FF78A8',
  rule: '#3B4275',
  line: '#1F2445',
  wash: '#0E122B',
  donebg: '#2434A8',
  onInk: '#000000',
  onRose: '#000000',
  onDone: '#FFFFFF',
  onText: '#000000',
  nextBg: '#B4265A',
  nextFg: '#FFFFFF',
  doneFg: '#FFFFFF',
  startPillBg: '#FFFFFF',
  startPillFg: '#9E1E50',
  scrim: 'rgba(5, 7, 24, 0.55)',
  isDark: true,
};

export function getSwissTokens(mode: SwissThemeMode): SwissTokens {
  if (mode === 'MIDNIGHT') return MIDNIGHT_SWISS;
  if (mode === 'AMOLED') return AMOLED_SWISS;
  return LIGHT_SWISS;
}

export const ANEK_FONTS = {
  regular: 'AnekLatin_400Regular',
  medium: 'AnekLatin_500Medium',
  semibold: 'AnekLatin_600SemiBold',
  bold: 'AnekLatin_700Bold',
  condensedBold: 'AnekLatinCondensed_700Bold',
} as const;

export const SWISS_TYPE = {
  wordmark: {
    fontFamily: ANEK_FONTS.condensedBold,
    fontSize: 28,
    letterSpacing: 0.9,
    lineHeight: 30,
  },
  headerTitle: {
    fontFamily: ANEK_FONTS.bold,
    fontSize: 21,
    letterSpacing: -0.4,
    lineHeight: 26,
  },
  progressCount: {
    fontFamily: ANEK_FONTS.bold,
    fontSize: 34,
    letterSpacing: -0.8,
    lineHeight: 38,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  blockTitle: {
    fontFamily: ANEK_FONTS.semibold,
    fontSize: 18,
    letterSpacing: -0.35,
    lineHeight: 23,
  },
  dayNum: {
    fontFamily: ANEK_FONTS.bold,
    fontSize: 16,
    letterSpacing: -0.2,
    lineHeight: 20,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  tabularClock: {
    fontFamily: ANEK_FONTS.bold,
    fontSize: 56,
    letterSpacing: -1.0,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  body: {
    fontFamily: ANEK_FONTS.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  meta: {
    fontFamily: ANEK_FONTS.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  eyebrow: {
    fontFamily: ANEK_FONTS.bold,
    fontSize: 12,
    letterSpacing: 0.7,
    lineHeight: 16,
  },
} as const;

export const RULE_WIDTH = 1.5;

function hexToRelativeLuminance(hex: string): number {
  const clean = hex.trim().replace(/^#/, '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const linear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/**
 * Pure WCAG 2.1 contrast ratio between two hex colors (1.0 .. 21.0).
 */
export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = hexToRelativeLuminance(hexA);
  const l2 = hexToRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}
