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
  bgPaper: '#F6F1E7',
  bgSurface: '#FAF7F0',
  bgSubtle: '#EDE6D8',
  borderHairline: '#D8CFC0',
  inkPrimary: '#1A1816',
  inkSecondary: '#635B52',
  accent: '#1E34C4',
  accentSoft: '#E8ECF9',
  successSoft: '#E9F5EE',
  onSuccess: '#FFFFFF',

  bg: '#F6F1E7',
  plane: '#FAF7F0',
  fg: '#1A1816',
  inkMuted: '#635B52',
  hairline: '#D8CFC0',
  actionFill: '#1E34C4',
  actionText: '#1A2DA8',
  railAccent: '#1E34C4',
  nowFill: '#B4265A',
  nowText: '#9D1F4D',
  onFill: '#FFFFFF',
  controlOutline: '#736A5F',

  paper: '#F6F1E7',
  surface: '#FAF7F0',
  text: '#1A1816',
  soft: '#1A1816',
  muted: '#635B52',
  ink: '#1A2DA8',
  rose: '#9D1F4D',
  rule: '#D8CFC0',
  line: '#D8CFC0',
  wash: '#EDE6D8',
  donebg: '#1E34C4',
  success: '#1F7A4C',
  ctaBg: '#1E34C4',
  ctaFg: '#FFFFFF',
  onInk: '#FFFFFF',
  onRose: '#FFFFFF',
  onDone: '#FFFFFF',
  onText: '#FFFFFF',
  nextBg: '#1E34C4',
  nextFg: '#FFFFFF',
  doneFg: '#FFFFFF',
  startPillBg: '#FFFFFF',
  startPillFg: '#1E34C4',
  scrim: 'rgba(26, 24, 22, 0.44)',
  isDark: false,
};

export const MIDNIGHT_SWISS: SwissTokens = {
  mode: 'MIDNIGHT',
  bgPaper: '#141210',
  bgSurface: '#1D1A17',
  bgSubtle: '#26221E',
  borderHairline: '#332D27',
  inkPrimary: '#F0EAE0',
  inkSecondary: '#A89F93',
  accent: '#93A7FF',
  accentSoft: '#1E2338',
  successSoft: '#16281F',
  onSuccess: '#0B1210',

  bg: '#141210',
  plane: '#1D1A17',
  fg: '#F0EAE0',
  inkMuted: '#A89F93',
  hairline: '#332D27',
  actionFill: '#3B55E6',
  actionText: '#93A7FF',
  railAccent: '#7C94FF',
  nowFill: '#B4265A',
  nowText: '#FF82AF',
  onFill: '#FFFFFF',
  controlOutline: '#8A8177',

  paper: '#141210',
  surface: '#1D1A17',
  text: '#F0EAE0',
  soft: '#F0EAE0',
  muted: '#A89F93',
  ink: '#93A7FF',
  rose: '#FF82AF',
  rule: '#332D27',
  line: '#332D27',
  wash: '#26221E',
  donebg: '#3B55E6',
  success: '#4ADE80',
  ctaBg: '#3B55E6',
  ctaFg: '#FFFFFF',
  onInk: '#141210',
  onRose: '#141210',
  onDone: '#FFFFFF',
  onText: '#141210',
  nextBg: '#3B55E6',
  nextFg: '#FFFFFF',
  doneFg: '#FFFFFF',
  startPillBg: '#FFFFFF',
  startPillFg: '#3B55E6',
  scrim: 'rgba(0, 0, 0, 0.72)',
  isDark: true,
};

export const AMOLED_SWISS: SwissTokens = {
  mode: 'AMOLED',
  bgPaper: '#000000',
  bgSurface: '#0E0D0C',
  bgSubtle: '#181614',
  borderHairline: '#2B2622',
  inkPrimary: '#F5F0E8',
  inkSecondary: '#A8A095',
  accent: '#93A7FF',
  accentSoft: '#161C33',
  successSoft: '#10241A',
  onSuccess: '#0B1210',

  bg: '#000000',
  plane: '#0E0D0C',
  fg: '#F5F0E8',
  inkMuted: '#A8A095',
  hairline: '#2B2622',
  actionFill: '#3B55E6',
  actionText: '#93A7FF',
  railAccent: '#7C94FF',
  nowFill: '#B4265A',
  nowText: '#FF82AF',
  onFill: '#FFFFFF',
  controlOutline: '#8A8177',

  paper: '#000000',
  surface: '#0E0D0C',
  text: '#F5F0E8',
  soft: '#F5F0E8',
  muted: '#A8A095',
  ink: '#93A7FF',
  rose: '#FF82AF',
  rule: '#2B2622',
  line: '#2B2622',
  wash: '#181614',
  donebg: '#3B55E6',
  success: '#4ADE80',
  ctaBg: '#3B55E6',
  ctaFg: '#FFFFFF',
  onInk: '#000000',
  onRose: '#000000',
  onDone: '#FFFFFF',
  onText: '#000000',
  nextBg: '#3B55E6',
  nextFg: '#FFFFFF',
  doneFg: '#FFFFFF',
  startPillBg: '#FFFFFF',
  startPillFg: '#3B55E6',
  scrim: 'rgba(0, 0, 0, 0.84)',
  isDark: true,
};

export const SAKURA_SWISS: SwissTokens = {
  mode: 'SAKURA',
  bgPaper: '#FDF3F5',
  bgSurface: '#FFFFFF',
  bgSubtle: '#F6E4E8',
  borderHairline: '#E6CFD6',
  inkPrimary: '#28131B',
  inkSecondary: '#6E4E5A',
  accent: '#B4265A',
  accentSoft: '#FBEAF0',
  successSoft: '#E9F5EE',
  onSuccess: '#FFFFFF',

  bg: '#FDF3F5',
  plane: '#FFFFFF',
  fg: '#28131B',
  inkMuted: '#6E4E5A',
  hairline: '#E6CFD6',
  actionFill: '#B4265A',
  actionText: '#9D1F4D',
  railAccent: '#B4265A',
  nowFill: '#B4265A',
  nowText: '#9D1F4D',
  onFill: '#FFFFFF',
  controlOutline: '#7F5B68',

  paper: '#FDF3F5',
  surface: '#FFFFFF',
  text: '#28131B',
  soft: '#28131B',
  muted: '#6E4E5A',
  ink: '#9D1F4D',
  rose: '#9D1F4D',
  rule: '#E6CFD6',
  line: '#E6CFD6',
  wash: '#F6E4E8',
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
