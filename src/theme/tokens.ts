export type SwissThemeMode = 'SYSTEM' | 'LIGHT' | 'MIDNIGHT' | 'AMOLED' | 'SAKURA';

export interface SwissTokens {
  mode: SwissThemeMode;

  // Calm Paper / Editorial semantic tokens
  bgPaper: string;
  bgSurface: string;
  bgSubtle: string;
  borderHairline: string;
  inkPrimary: string;
  inkSecondary: string;
  accent: string;
  accentSoft: string;
  successSoft: string;
  onSuccess: string;

  // Core palette (shared across screens & primitives)
  bg: string;
  plane: string;
  fg: string;
  inkMuted: string;
  hairline: string;
  actionFill: string;
  actionText: string;
  railAccent: string;
  nowFill: string;
  nowText: string;
  onFill: string;
  controlOutline: string;

  // Backward-compatible semantic aliases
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
  nextBg: string;
  nextFg: string;
  doneFg: string;
  startPillBg: string;
  startPillFg: string;
  scrim: string;
  isDark: boolean;
}

export const LIGHT_SWISS: SwissTokens = {
  mode: 'LIGHT',
  bgPaper: '#FAF8F4',
  bgSurface: '#FFFFFF',
  bgSubtle: '#F2EFE9',
  borderHairline: '#E4DFD6',
  inkPrimary: '#171923',
  inkSecondary: '#55596B',
  accent: '#2B3FCB',
  accentSoft: '#EBF0FF',
  successSoft: '#E9F5EE',
  onSuccess: '#FFFFFF',

  bg: '#FAF8F4',
  plane: '#FFFFFF',
  fg: '#171923',
  inkMuted: '#55596B',
  hairline: '#E4DFD6',
  actionFill: '#2B3FCB',
  actionText: '#2335B5',
  railAccent: '#2B3FCB',
  nowFill: '#B4265A',
  nowText: '#A81E52',
  onFill: '#FFFFFF',
  controlOutline: '#6E7285',

  paper: '#FAF8F4',
  surface: '#FFFFFF',
  text: '#171923',
  soft: '#171923',
  muted: '#55596B',
  ink: '#2335B5',
  rose: '#A81E52',
  rule: '#E4DFD6',
  line: '#E4DFD6',
  wash: '#F2EFE9',
  donebg: '#2B3FCB',
  success: '#1F7A4C',
  ctaBg: '#2B3FCB',
  ctaFg: '#FFFFFF',
  onInk: '#FFFFFF',
  onRose: '#FFFFFF',
  onDone: '#FFFFFF',
  onText: '#FFFFFF',
  nextBg: '#2B3FCB',
  nextFg: '#FFFFFF',
  doneFg: '#FFFFFF',
  startPillBg: '#FFFFFF',
  startPillFg: '#2B3FCB',
  scrim: 'rgba(23, 25, 35, 0.44)',
  isDark: false,
};

export const MIDNIGHT_SWISS: SwissTokens = {
  mode: 'MIDNIGHT',
  bgPaper: '#0E1120',
  bgSurface: '#161A2E',
  bgSubtle: '#1E243D',
  borderHairline: '#2B3252',
  inkPrimary: '#F7F8FC',
  inkSecondary: '#A8AFC9',
  accent: '#96AAFF',
  accentSoft: '#1D2547',
  successSoft: '#132A1E',
  onSuccess: '#0B1210',

  bg: '#0E1120',
  plane: '#161A2E',
  fg: '#F7F8FC',
  inkMuted: '#A8AFC9',
  hairline: '#2B3252',
  actionFill: '#2B3FCB',
  actionText: '#96AAFF',
  railAccent: '#7C94FF',
  nowFill: '#B4265A',
  nowText: '#FF7EB0',
  onFill: '#FFFFFF',
  controlOutline: '#7E86AB',

  paper: '#0E1120',
  surface: '#161A2E',
  text: '#F7F8FC',
  soft: '#F7F8FC',
  muted: '#A8AFC9',
  ink: '#96AAFF',
  rose: '#FF7EB0',
  rule: '#2B3252',
  line: '#2B3252',
  wash: '#1E243D',
  donebg: '#2B3FCB',
  success: '#4ADE80',
  ctaBg: '#2B3FCB',
  ctaFg: '#FFFFFF',
  onInk: '#0E1120',
  onRose: '#0E1120',
  onDone: '#FFFFFF',
  onText: '#0E1120',
  nextBg: '#2B3FCB',
  nextFg: '#FFFFFF',
  doneFg: '#FFFFFF',
  startPillBg: '#FFFFFF',
  startPillFg: '#2B3FCB',
  scrim: 'rgba(0, 0, 0, 0.72)',
  isDark: true,
};

export const AMOLED_SWISS: SwissTokens = {
  mode: 'AMOLED',
  bgPaper: '#000000',
  bgSurface: '#0D0E15',
  bgSubtle: '#151722',
  borderHairline: '#26293B',
  inkPrimary: '#FFFFFF',
  inkSecondary: '#A7ABC4',
  accent: '#96AAFF',
  accentSoft: '#161C38',
  successSoft: '#0E2419',
  onSuccess: '#0B1210',

  bg: '#000000',
  plane: '#0D0E15',
  fg: '#FFFFFF',
  inkMuted: '#A7ABC4',
  hairline: '#26293B',
  actionFill: '#2B3FCB',
  actionText: '#96AAFF',
  railAccent: '#7C94FF',
  nowFill: '#B4265A',
  nowText: '#FF7EB0',
  onFill: '#FFFFFF',
  controlOutline: '#7E84A3',

  paper: '#000000',
  surface: '#0D0E15',
  text: '#FFFFFF',
  soft: '#FFFFFF',
  muted: '#A7ABC4',
  ink: '#96AAFF',
  rose: '#FF7EB0',
  rule: '#26293B',
  line: '#26293B',
  wash: '#151722',
  donebg: '#2B3FCB',
  success: '#4ADE80',
  ctaBg: '#2B3FCB',
  ctaFg: '#FFFFFF',
  onInk: '#000000',
  onRose: '#000000',
  onDone: '#FFFFFF',
  onText: '#000000',
  nextBg: '#2B3FCB',
  nextFg: '#FFFFFF',
  doneFg: '#FFFFFF',
  startPillBg: '#FFFFFF',
  startPillFg: '#2B3FCB',
  scrim: 'rgba(0, 0, 0, 0.82)',
  isDark: true,
};

export const SAKURA_SWISS: SwissTokens = {
  mode: 'SAKURA',
  bgPaper: '#FDF6F7',
  bgSurface: '#FFFFFF',
  bgSubtle: '#F8EBEF',
  borderHairline: '#EAD5DC',
  inkPrimary: '#26141B',
  inkSecondary: '#664B55',
  accent: '#B4265A',
  accentSoft: '#FBEAF0',
  successSoft: '#E9F5EE',
  onSuccess: '#FFFFFF',

  bg: '#FDF6F7',
  plane: '#FFFFFF',
  fg: '#26141B',
  inkMuted: '#664B55',
  hairline: '#EAD5DC',
  actionFill: '#B4265A',
  actionText: '#A81E52',
  railAccent: '#B4265A',
  nowFill: '#B4265A',
  nowText: '#A81E52',
  onFill: '#FFFFFF',
  controlOutline: '#7F5B68',

  paper: '#FDF6F7',
  surface: '#FFFFFF',
  text: '#26141B',
  soft: '#26141B',
  muted: '#664B55',
  ink: '#A81E52',
  rose: '#A81E52',
  rule: '#EAD5DC',
  line: '#EAD5DC',
  wash: '#F8EBEF',
  donebg: '#B4265A',
  success: '#1F7A4C',
  ctaBg: '#B4265A',
  ctaFg: '#FFFFFF',
  onInk: '#FFFFFF',
  onRose: '#FFFFFF',
  onDone: '#FFFFFF',
  onText: '#FFFFFF',
  nextBg: '#B4265A',
  nextFg: '#FFFFFF',
  doneFg: '#FFFFFF',
  startPillBg: '#FFFFFF',
  startPillFg: '#B4265A',
  scrim: 'rgba(38, 20, 27, 0.40)',
  isDark: false,
};

export function getSwissTokens(
  mode: SwissThemeMode,
  systemScheme?: 'light' | 'dark' | 'unspecified' | null,
): SwissTokens {
  if (mode === 'SYSTEM') {
    return systemScheme === 'dark' ? MIDNIGHT_SWISS : LIGHT_SWISS;
  }
  if (mode === 'MIDNIGHT') return MIDNIGHT_SWISS;
  if (mode === 'AMOLED') return AMOLED_SWISS;
  if (mode === 'SAKURA') return SAKURA_SWISS;
  return LIGHT_SWISS;
}

export const GRID = {
  base: 4,
  outerMargin: 16,
  timeColWidth: 64,
  ruleThick: 1.5,
  ruleHair: 1,
  touchMin: 48,
  ctaHeight: 52,
  ctaHeightLg: 56,
} as const;

export const MOTION = {
  twosMs: 83,
  cutReorderDelayMs: 260,
  startFlightMs: 260,
  chopInMs: 180,
  chopHoldMs: 900,
  zenIdleMs: 5000,
  toastMs: 3400,
} as const;

export const FONTS = {
  regular: 'AnekLatin_400Regular',
  medium: 'AnekLatin_500Medium',
  semibold: 'AnekLatin_600SemiBold',
  bold: 'AnekLatin_700Bold',
  extrabold: 'AnekLatin_800ExtraBold',
  condensed: 'AnekLatinCondensed_700Bold',
  wordmark: 'AnekLatinCondensed_700Bold',
  // Strictly reserved for raw JSON textareas
  mono: 'IBMPlexMono_400Regular',
  monoMedium: 'IBMPlexMono_500Medium',
} as const;

export const RADIUS = {
  none: 0,
  control: 8,
  sm: 8,
  md: 10,
  card: 12,
  lg: 14,
  sheet: 20,
  xl: 20,
  pill: 999,
} as const;

export const ANEK_FONTS = {
  regular: FONTS.regular,
  medium: FONTS.medium,
  semibold: FONTS.semibold,
  bold: FONTS.bold,
  extrabold: FONTS.extrabold,
  condensedBold: FONTS.condensed,
} as const;

export const TYPE = {
  display: {
    fontFamily: FONTS.condensed,
    fontSize: 96,
    lineHeight: 96,
    letterSpacing: -1.5,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  sprintQ: {
    fontFamily: FONTS.condensed,
    fontSize: 56,
    lineHeight: 60,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  numeral: {
    fontFamily: FONTS.condensed,
    fontSize: 32,
    lineHeight: 34,
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  screenTitle: {
    fontFamily: FONTS.bold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.4,
  },
  title: {
    fontFamily: FONTS.semibold,
    fontSize: 19,
    lineHeight: 24,
    letterSpacing: -0.2,
  },
  body: {
    fontFamily: FONTS.medium,
    fontSize: 15,
    lineHeight: 22,
  },
  bodyMuted: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  label: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.1,
  },

  // Backward-compatible aliases (sentence-case editorial rhythm)
  wordmark: {
    fontFamily: FONTS.bold,
    fontSize: 24,
    letterSpacing: -0.2,
    lineHeight: 28,
  },
  pageTitle: {
    fontFamily: FONTS.bold,
    fontSize: 28,
    letterSpacing: -0.4,
    lineHeight: 34,
  },
  sectionTitle: {
    fontFamily: FONTS.semibold,
    fontSize: 15,
    letterSpacing: 0,
    lineHeight: 20,
  },
  itemTitle: {
    fontFamily: FONTS.medium,
    fontSize: 15,
    letterSpacing: 0,
    lineHeight: 22,
  },
  meta: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  mono: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    lineHeight: 18,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  monoMedium: {
    fontFamily: FONTS.semibold,
    fontSize: 14,
    lineHeight: 20,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  statValue: {
    fontFamily: FONTS.semibold,
    fontSize: 28,
    letterSpacing: -0.4,
    lineHeight: 32,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  tabularClock: {
    fontFamily: FONTS.condensed,
    fontSize: 96,
    letterSpacing: -1.5,
    lineHeight: 96,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
} as const;

export const SWISS_TYPE = {
  wordmark: TYPE.wordmark,
  headerTitle: TYPE.screenTitle,
  progressCount: TYPE.numeral,
  blockTitle: TYPE.body,
  dayNum: {
    fontFamily: FONTS.semibold,
    fontSize: 16,
    letterSpacing: 0,
    lineHeight: 20,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  tabularClock: TYPE.display,
  body: TYPE.body,
  meta: TYPE.meta,
  eyebrow: TYPE.label,
} as const;

export const RULE_WIDTH = GRID.ruleThick;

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
