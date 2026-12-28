export type SwissThemeMode = 'SYSTEM' | 'LIGHT' | 'MIDNIGHT' | 'AMOLED' | 'SAKURA';

export interface SwissTokens {
  mode: SwissThemeMode;

  // Flagship v6 core palette (Swiss editorial timetable + 2D cel-ink)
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

  // Backward-compatible semantic aliases (mapped strictly to the 2-accent system)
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
  controlOutline: '#4A4F6E',

  paper: '#FFFFFF',
  surface: '#FFFFFF',
  text: '#0B0F2A',
  soft: '#0B0F2A',
  muted: '#4A4F6E',
  ink: '#2B3FCB',
  rose: '#B4265A',
  rule: '#0B0F2A',
  line: '#D4D6E4',
  wash: '#F2F3F9',
  donebg: '#2B3FCB',
  success: '#2B3FCB',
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
  scrim: 'rgba(11, 15, 42, 0.58)',
  isDark: false,
};

export const MIDNIGHT_SWISS: SwissTokens = {
  mode: 'MIDNIGHT',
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
  surface: '#0B0F2A',
  text: '#FFFFFF',
  soft: '#FFFFFF',
  muted: '#A9AECB',
  ink: '#8FA3FD',
  rose: '#F86BA2',
  rule: '#FFFFFF',
  line: '#333A66',
  wash: '#131838',
  donebg: '#2B3FCB',
  success: '#8FA3FD',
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
  surface: '#000000',
  text: '#FFFFFF',
  soft: '#FFFFFF',
  muted: '#A7ABC4',
  ink: '#8FA3FD',
  rose: '#F86BA2',
  rule: '#FFFFFF',
  line: '#34374F',
  wash: '#0B0B12',
  donebg: '#2B3FCB',
  success: '#8FA3FD',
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
  scrim: 'rgba(0, 0, 0, 0.80)',
  isDark: true,
};

export const SAKURA_SWISS: SwissTokens = {
  mode: 'SAKURA',
  bg: '#FDF7F8',
  plane: '#FFFFFF',
  fg: '#2A131B',
  inkMuted: '#6E4352',
  hairline: '#F2D5DD',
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
  muted: '#6E4352',
  ink: '#B4265A',
  rose: '#B4265A',
  rule: '#2A131B',
  line: '#F2D5DD',
  wash: '#FBE8EE',
  donebg: '#B4265A',
  success: '#B4265A',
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
  scrim: 'rgba(42, 19, 27, 0.54)',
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
  ctaHeight: 56,
  ctaHeightLg: 72,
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
  // Strictly reserved for raw backup JSON textarea only
  mono: 'IBMPlexMono_400Regular',
  monoMedium: 'IBMPlexMono_500Medium',
} as const;

export const RADIUS = {
  none: 0,
  control: 4,
  sm: 4,
  md: 4,
  lg: 4,
  xl: 4,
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
  // Flagship Swiss-Timetable scale (Anek Latin only)
  display: {
    fontFamily: FONTS.condensed,
    fontSize: 112,
    lineHeight: 112,
    letterSpacing: -2,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  sprintQ: {
    fontFamily: FONTS.condensed,
    fontSize: 60,
    lineHeight: 64,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  numeral: {
    fontFamily: FONTS.condensed,
    fontSize: 36,
    lineHeight: 36,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  screenTitle: {
    fontFamily: FONTS.condensed,
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: 0.4,
    textTransform: 'uppercase' as const,
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: -0.3,
  },
  body: {
    fontFamily: FONTS.semibold,
    fontSize: 17,
    lineHeight: 22,
  },
  bodyMuted: {
    fontFamily: FONTS.medium,
    fontSize: 15,
    lineHeight: 20,
  },
  label: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.8,
    textTransform: 'uppercase' as const,
  },

  // Backward-compatible aliases (all Anek Latin, zero monospace outside raw JSON)
  wordmark: {
    fontFamily: FONTS.condensed,
    fontSize: 26,
    letterSpacing: 1.2,
    lineHeight: 28,
    textTransform: 'uppercase' as const,
  },
  pageTitle: {
    fontFamily: FONTS.condensed,
    fontSize: 32,
    letterSpacing: 0.4,
    lineHeight: 36,
    textTransform: 'uppercase' as const,
  },
  sectionTitle: {
    fontFamily: FONTS.bold,
    fontSize: 16,
    letterSpacing: 0,
    lineHeight: 20,
  },
  itemTitle: {
    fontFamily: FONTS.semibold,
    fontSize: 17,
    letterSpacing: -0.15,
    lineHeight: 22,
  },
  meta: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    lineHeight: 17,
  },
  mono: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    lineHeight: 17,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  monoMedium: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    lineHeight: 19,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  statValue: {
    fontFamily: FONTS.condensed,
    fontSize: 36,
    letterSpacing: -0.5,
    lineHeight: 36,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  tabularClock: {
    fontFamily: FONTS.condensed,
    fontSize: 112,
    letterSpacing: -2,
    lineHeight: 112,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
} as const;

export const SWISS_TYPE = {
  wordmark: TYPE.wordmark,
  headerTitle: TYPE.screenTitle,
  progressCount: TYPE.numeral,
  blockTitle: TYPE.body,
  dayNum: {
    fontFamily: FONTS.condensed,
    fontSize: 28,
    letterSpacing: -0.3,
    lineHeight: 30,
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
