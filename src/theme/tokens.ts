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
  bgPaper: '#FFFFFF',
  bgSurface: '#F2F3F9',
  bgSubtle: '#EAECF6',
  borderHairline: '#D4D6E4',
  inkPrimary: '#0B0F2A',
  inkSecondary: '#4A4F6E',
  accent: '#2B3FCB',
  accentSoft: '#E8EBF9',
  successSoft: '#E8F4ED',
  onSuccess: '#FFFFFF',

  bg: '#FFFFFF',
  plane: '#F2F3F9',
  fg: '#0B0F2A',
  inkMuted: '#4A4F6E',
  hairline: '#D4D6E4',
  actionFill: '#2B3FCB',
  actionText: '#2B3FCB',
  railAccent: '#2B3FCB',
  nowFill: '#B4265A',
  nowText: '#B4265A',
  onFill: '#FFFFFF',
  controlOutline: '#5C6182',

  paper: '#FFFFFF',
  surface: '#F2F3F9',
  text: '#0B0F2A',
  soft: '#0B0F2A',
  muted: '#4A4F6E',
  ink: '#2B3FCB',
  rose: '#B4265A',
  rule: '#D4D6E4',
  line: '#D4D6E4',
  wash: '#EAECF6',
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
  scrim: 'rgba(11, 15, 42, 0.56)',
  isDark: false,
};

export const MIDNIGHT_SWISS: SwissTokens = {
  mode: 'MIDNIGHT',
  bgPaper: '#0B0F2A',
  bgSurface: '#131838',
  bgSubtle: '#1B224C',
  borderHairline: '#333A66',
  inkPrimary: '#FFFFFF',
  inkSecondary: '#A9AECB',
  accent: '#8FA3FD',
  accentSoft: '#1D2547',
  successSoft: '#132A1E',
  onSuccess: '#0B1210',

  bg: '#0B0F2A',
  plane: '#131838',
  fg: '#FFFFFF',
  inkMuted: '#A9AECB',
  hairline: '#333A66',
  actionFill: '#2B3FCB',
  actionText: '#8FA3FD',
  railAccent: '#6F87FB',
  nowFill: '#B4265A',
  nowText: '#F86BA2',
  onFill: '#FFFFFF',
  controlOutline: '#7E86B0',

  paper: '#0B0F2A',
  surface: '#131838',
  text: '#FFFFFF',
  soft: '#FFFFFF',
  muted: '#A9AECB',
  ink: '#8FA3FD',
  rose: '#F86BA2',
  rule: '#333A66',
  line: '#333A66',
  wash: '#1B224C',
  donebg: '#2B3FCB',
  success: '#4ADE80',
  ctaBg: '#2B3FCB',
  ctaFg: '#FFFFFF',
  onInk: '#0B0F2A',
  onRose: '#0B0F2A',
  onDone: '#FFFFFF',
  onText: '#0B0F2A',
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
  bgSurface: '#0B0B12',
  bgSubtle: '#141624',
  borderHairline: '#34374F',
  inkPrimary: '#FFFFFF',
  inkSecondary: '#A7ABC4',
  accent: '#8FA3FD',
  accentSoft: '#161C38',
  successSoft: '#0E2419',
  onSuccess: '#0B1210',

  bg: '#000000',
  plane: '#0B0B12',
  fg: '#FFFFFF',
  inkMuted: '#A7ABC4',
  hairline: '#34374F',
  actionFill: '#2B3FCB',
  actionText: '#8FA3FD',
  railAccent: '#6F87FB',
  nowFill: '#B4265A',
  nowText: '#F86BA2',
  onFill: '#FFFFFF',
  controlOutline: '#7B80A1',

  paper: '#000000',
  surface: '#0B0B12',
  text: '#FFFFFF',
  soft: '#FFFFFF',
  muted: '#A7ABC4',
  ink: '#8FA3FD',
  rose: '#F86BA2',
  rule: '#34374F',
  line: '#34374F',
  wash: '#141624',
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
  bgPaper: '#FDF7F8',
  bgSurface: '#FFFFFF',
  bgSubtle: '#FBE8EE',
  borderHairline: '#E8C5D0',
  inkPrimary: '#2A131B',
  inkSecondary: '#684854',
  accent: '#B4265A',
  accentSoft: '#FBE8EE',
  successSoft: '#E8F4ED',
  onSuccess: '#FFFFFF',

  bg: '#FDF7F8',
  plane: '#FFFFFF',
  fg: '#2A131B',
  inkMuted: '#684854',
  hairline: '#E8C5D0',
  actionFill: '#B4265A',
  actionText: '#B4265A',
  railAccent: '#B4265A',
  nowFill: '#B4265A',
  nowText: '#B4265A',
  onFill: '#FFFFFF',
  controlOutline: '#7A4E5D',

  paper: '#FDF7F8',
  surface: '#FFFFFF',
  text: '#2A131B',
  soft: '#2A131B',
  muted: '#684854',
  ink: '#B4265A',
  rose: '#B4265A',
  rule: '#E8C5D0',
  line: '#E8C5D0',
  wash: '#FBE8EE',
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
  control: 2,
  sm: 2,
  md: 0,
  card: 0,
  lg: 0,
  sheet: 0,
  xl: 0,
  pill: 2,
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
    fontFamily: FONTS.condensed,
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: 0.4,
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
