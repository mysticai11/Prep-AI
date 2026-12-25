export type SwissThemeMode = 'LIGHT' | 'MIDNIGHT' | 'AMOLED';

export interface SwissTokens {
  mode: SwissThemeMode;
  paper: string;
  surface: string;
  text: string;
  soft: string;
  muted: string;
  ink: string;
  rose: string;
  rule: string;
  line: string;
  wash: string;
  donebg: string;
  success: string;
  ctaBg: string;
  ctaFg: string;
  onInk: string;
  onRose: string;
  onDone: string;
  onText: string;
  nextBg: '#B4265A';
  nextFg: '#FFFFFF';
  doneFg: '#FFFFFF';
  startPillBg: '#FFFFFF';
  startPillFg: '#9E1E50';
  scrim: 'rgba(0, 0, 0, 0.62)';
  isDark: boolean;
}

export const LIGHT_SWISS: SwissTokens = {
  mode: 'LIGHT',
  paper: '#FFFFFF',
  surface: '#FFFFFF',
  text: '#0D1030',
  soft: '#262B47',
  muted: '#4B5278',
  ink: '#2436B8',
  rose: '#B4265A',
  rule: '#B8BFE0',
  line: '#DCE0F0',
  wash: '#F3F4FA',
  donebg: '#2B3FCB',
  success: '#15803D',
  ctaBg: '#0D1030',
  ctaFg: '#FFFFFF',
  onInk: '#FFFFFF',
  onRose: '#FFFFFF',
  onDone: '#FFFFFF',
  onText: '#FFFFFF',
  nextBg: '#B4265A',
  nextFg: '#FFFFFF',
  doneFg: '#FFFFFF',
  startPillBg: '#FFFFFF',
  startPillFg: '#9E1E50',
  scrim: 'rgba(0, 0, 0, 0.62)',
  isDark: false,
};

export const MIDNIGHT_SWISS: SwissTokens = {
  mode: 'MIDNIGHT',
  paper: '#0B0F2A',
  surface: '#0B0F2A',
  text: '#FFFFFF',
  soft: '#DCE0F5',
  muted: '#A6AFDC',
  ink: '#8CA6FF',
  rose: '#FF75A4',
  rule: '#394382',
  line: '#232B5C',
  wash: '#151B42',
  donebg: '#2B3FCB',
  success: '#52D196',
  ctaBg: '#FFFFFF',
  ctaFg: '#0B0F2A',
  onInk: '#0B0F2A',
  onRose: '#0B0F2A',
  onDone: '#FFFFFF',
  onText: '#0B0F2A',
  nextBg: '#B4265A',
  nextFg: '#FFFFFF',
  doneFg: '#FFFFFF',
  startPillBg: '#FFFFFF',
  startPillFg: '#9E1E50',
  scrim: 'rgba(0, 0, 0, 0.62)',
  isDark: true,
};

export const AMOLED_SWISS: SwissTokens = {
  mode: 'AMOLED',
  paper: '#000000',
  surface: '#000000',
  text: '#FFFFFF',
  soft: '#DCE0F5',
  muted: '#A6AFDC',
  ink: '#8CA6FF',
  rose: '#FF75A4',
  rule: '#353E69',
  line: '#1E233B',
  wash: '#101324',
  donebg: '#2B3FCB',
  success: '#52D196',
  ctaBg: '#FFFFFF',
  ctaFg: '#000000',
  onInk: '#000000',
  onRose: '#000000',
  onDone: '#FFFFFF',
  onText: '#000000',
  nextBg: '#B4265A',
  nextFg: '#FFFFFF',
  doneFg: '#FFFFFF',
  startPillBg: '#FFFFFF',
  startPillFg: '#9E1E50',
  scrim: 'rgba(0, 0, 0, 0.62)',
  isDark: true,
};

export function getSwissTokens(mode: SwissThemeMode): SwissTokens {
  if (mode === 'MIDNIGHT') return MIDNIGHT_SWISS;
  if (mode === 'AMOLED') return AMOLED_SWISS;
  return LIGHT_SWISS;
}

export const FONTS = {
  regular: 'AnekLatin_400Regular',
  medium: 'AnekLatin_500Medium',
  semibold: 'AnekLatin_600SemiBold',
  bold: 'AnekLatin_700Bold',
  mono: 'IBMPlexMono_400Regular',
  monoMedium: 'IBMPlexMono_500Medium',
  wordmark: 'AnekLatinCondensed_700Bold',
} as const;

export const RADIUS = {
  sm: 4,
  md: 6,
  lg: 8,
  xl: 12,
} as const;

export const ANEK_FONTS = {
  regular: FONTS.regular,
  medium: FONTS.medium,
  semibold: FONTS.semibold,
  bold: FONTS.bold,
  condensedBold: FONTS.wordmark,
} as const;

export const TYPE = {
  wordmark: {
    fontFamily: FONTS.wordmark,
    fontSize: 27,
    letterSpacing: 0.8,
    lineHeight: 28,
  },
  pageTitle: {
    fontFamily: FONTS.bold,
    fontSize: 24,
    letterSpacing: -0.4,
    lineHeight: 29,
  },
  sectionTitle: {
    fontFamily: FONTS.bold,
    fontSize: 16.5,
    letterSpacing: -0.1,
    lineHeight: 22,
  },
  itemTitle: {
    fontFamily: FONTS.semibold,
    fontSize: 18.5,
    letterSpacing: -0.25,
    lineHeight: 24,
  },
  body: {
    fontFamily: FONTS.medium,
    fontSize: 15.5,
    lineHeight: 22,
  },
  meta: {
    fontFamily: FONTS.medium,
    fontSize: 13.5,
    lineHeight: 18,
  },
  mono: {
    fontFamily: FONTS.monoMedium,
    fontSize: 13,
    lineHeight: 17,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  monoMedium: {
    fontFamily: FONTS.monoMedium,
    fontSize: 14,
    lineHeight: 19,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  statValue: {
    fontFamily: FONTS.monoMedium,
    fontSize: 26,
    letterSpacing: -0.6,
    lineHeight: 30,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  tabularClock: {
    fontFamily: FONTS.monoMedium,
    fontSize: 56,
    letterSpacing: -1.2,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
} as const;

export const SWISS_TYPE = {
  wordmark: TYPE.wordmark,
  headerTitle: TYPE.pageTitle,
  progressCount: TYPE.statValue,
  blockTitle: TYPE.itemTitle,
  dayNum: {
    fontFamily: FONTS.bold,
    fontSize: 21,
    letterSpacing: -0.35,
    lineHeight: 26,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  tabularClock: TYPE.tabularClock,
  body: TYPE.body,
  meta: TYPE.meta,
  eyebrow: {
    fontFamily: FONTS.semibold,
    fontSize: 12.5,
    letterSpacing: 0.4,
    lineHeight: 16,
  },
} as const;

export const RULE_WIDTH = 1;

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
