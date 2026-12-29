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
  bgPaper: '#FAFAF8',
  bgSurface: '#FFFFFF',
  bgSubtle: '#F2F1EC',
  borderHairline: '#E6E4DF',
  inkPrimary: '#16171A',
  inkSecondary: '#5B5E66',
  accent: '#2B3FCB',
  accentSoft: '#EEF0FC',
  successSoft: '#EBF7F0',
  onSuccess: '#FFFFFF',

  bg: '#FAFAF8',
  plane: '#FFFFFF',
  fg: '#16171A',
  inkMuted: '#5B5E66',
  hairline: '#E6E4DF',
  actionFill: '#2B3FCB',
  actionText: '#2B3FCB',
  railAccent: '#2B3FCB',
  nowFill: '#B4265A',
  nowText: '#B4265A',
  onFill: '#FFFFFF',
  controlOutline: '#6B7080',

  paper: '#FAFAF8',
  surface: '#FFFFFF',
  text: '#16171A',
  soft: '#16171A',
  muted: '#5B5E66',
  ink: '#2B3FCB',
  rose: '#B4265A',
  rule: '#E6E4DF',
  line: '#E6E4DF',
  wash: '#F2F1EC',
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
  scrim: 'rgba(22, 23, 26, 0.42)',
  isDark: false,
};

export const MIDNIGHT_SWISS: SwissTokens = {
  mode: 'MIDNIGHT',
  bgPaper: '#111420',
  bgSurface: '#181C2C',
  bgSubtle: '#20263B',
  borderHairline: '#2B324C',
  inkPrimary: '#F3F4F8',
  inkSecondary: '#A9AEC4',
  accent: '#8FA3FD',
  accentSoft: '#1D2547',
  successSoft: '#132A1E',
  onSuccess: '#0B1210',

  bg: '#111420',
  plane: '#181C2C',
  fg: '#F3F4F8',
  inkMuted: '#A9AEC4',
  hairline: '#2B324C',
  actionFill: '#2B3FCB',
  actionText: '#8FA3FD',
  railAccent: '#6F87FB',
  nowFill: '#B4265A',
  nowText: '#F86BA2',
  onFill: '#FFFFFF',
  controlOutline: '#7E86B0',

  paper: '#111420',
  surface: '#181C2C',
  text: '#F3F4F8',
  soft: '#F3F4F8',
  muted: '#A9AEC4',
  ink: '#8FA3FD',
  rose: '#F86BA2',
  rule: '#2B324C',
  line: '#2B324C',
  wash: '#20263B',
  donebg: '#2B3FCB',
  success: '#4ADE80',
  ctaBg: '#2B3FCB',
  ctaFg: '#FFFFFF',
  onInk: '#111420',
  onRose: '#111420',
  onDone: '#FFFFFF',
  onText: '#111420',
  nextBg: '#2B3FCB',
  nextFg: '#FFFFFF',
  doneFg: '#FFFFFF',
  startPillBg: '#FFFFFF',
  startPillFg: '#2B3FCB',
  scrim: 'rgba(0, 0, 0, 0.65)',
  isDark: true,
};

export const AMOLED_SWISS: SwissTokens = {
  mode: 'AMOLED',
  bgPaper: '#000000',
  bgSurface: '#0C0D12',
  bgSubtle: '#151720',
  borderHairline: '#262936',
  inkPrimary: '#F5F6FA',
  inkSecondary: '#A7ABC4',
  accent: '#8FA3FD',
  accentSoft: '#161C38',
  successSoft: '#0E2419',
  onSuccess: '#0B1210',

  bg: '#000000',
  plane: '#0C0D12',
  fg: '#F5F6FA',
  inkMuted: '#A7ABC4',
  hairline: '#262936',
  actionFill: '#2B3FCB',
  actionText: '#8FA3FD',
  railAccent: '#6F87FB',
  nowFill: '#B4265A',
  nowText: '#F86BA2',
  onFill: '#FFFFFF',
  controlOutline: '#7B80A1',

  paper: '#000000',
  surface: '#0C0D12',
  text: '#F5F6FA',
  soft: '#F5F6FA',
  muted: '#A7ABC4',
  ink: '#8FA3FD',
  rose: '#F86BA2',
  rule: '#262936',
  line: '#262936',
  wash: '#151720',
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
  scrim: 'rgba(0, 0, 0, 0.78)',
  isDark: true,
};

export const SAKURA_SWISS: SwissTokens = {
  mode: 'SAKURA',
  bgPaper: '#FFF9FA',
  bgSurface: '#FFFFFF',
  bgSubtle: '#FBEFF3',
  borderHairline: '#F0DFE5',
  inkPrimary: '#1E171A',
  inkSecondary: '#6B5860',
  accent: '#B4265A',
  accentSoft: '#FCE8F0',
  successSoft: '#EBF7F0',
  onSuccess: '#FFFFFF',

  bg: '#FFF9FA',
  plane: '#FFFFFF',
  fg: '#1E171A',
  inkMuted: '#6B5860',
  hairline: '#F0DFE5',
  actionFill: '#B4265A',
  actionText: '#B4265A',
  railAccent: '#B4265A',
  nowFill: '#B4265A',
  nowText: '#B4265A',
  onFill: '#FFFFFF',
  controlOutline: '#7A4E5D',

  paper: '#FFF9FA',
  surface: '#FFFFFF',
  text: '#1E171A',
  soft: '#1E171A',
  muted: '#6B5860',
  ink: '#B4265A',
  rose: '#B4265A',
  rule: '#F0DFE5',
  line: '#F0DFE5',
  wash: '#FBEFF3',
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
  scrim: 'rgba(30, 23, 26, 0.42)',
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
  outerMargin: 20,
  timeColWidth: 64,
  ruleThick: 1,
  ruleHair: 1,
  touchMin: 44,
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
  md: 12,
  card: 12,
  lg: 16,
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
    fontFamily: FONTS.semibold,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -0.4,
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
