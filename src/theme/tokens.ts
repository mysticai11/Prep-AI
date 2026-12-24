export type ThemeMode = 'LIGHT' | 'DARK';

export interface ExamOsTokens {
  mode: ThemeMode;
  canvas: string;
  surface: string;
  subtle: string;
  hairline: string;
  text1: string;
  text2: string;
  muted: string;
  accent: string;
  accentSoft: string;
  btnBg: string;
  btnFg: string;
  studioTop: string;
  studioBot: string;
  studioRim: string;
  studioText: string;
  studioSub: string;
  studioAccent: string;
  success: string;
  warn: string;
  danger: string;
  charts: {
    comp: string;
    math: string;
    eng: string;
    gk: string;
  };
  radius: {
    control: number;
    card: number;
    studio: number;
    sheet: number;
    full: number;
  };
  space: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
  };
}

export const LIGHT_TOKENS: ExamOsTokens = {
  mode: 'LIGHT',
  canvas: '#F7F8F7',
  surface: '#FFFFFF',
  subtle: '#ECEFED',
  hairline: 'rgba(0, 0, 0, 0.07)',
  text1: '#090B0C',
  text2: '#52525B',
  muted: '#71717A',
  accent: '#0F766E',
  accentSoft: 'rgba(15, 118, 110, 0.10)',
  btnBg: '#0F766E',
  btnFg: '#FFFFFF',
  studioTop: '#FFFFFF',
  studioBot: '#F9FBFA',
  studioRim: 'rgba(0, 0, 0, 0.08)',
  studioText: '#090B0C',
  studioSub: '#52525B',
  studioAccent: '#0F766E',
  success: '#0F766E',
  warn: '#D97706',
  danger: '#DC2626',
  charts: {
    comp: '#0F766E',
    math: '#2563EB',
    eng: '#6366F1',
    gk: '#D97706',
  },
  radius: {
    control: 10,
    card: 16,
    studio: 20,
    sheet: 24,
    full: 9999,
  },
  space: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 20,
    xl: 24,
  },
};

export const DARK_TOKENS: ExamOsTokens = {
  mode: 'DARK',
  canvas: '#090B0C',
  surface: '#111417',
  subtle: '#181C20',
  hairline: 'rgba(255, 255, 255, 0.08)',
  text1: '#F4F4F5',
  text2: '#9CA3AF',
  muted: '#71717A',
  accent: '#14B8A6',
  accentSoft: 'rgba(20, 184, 166, 0.14)',
  btnBg: '#14B8A6',
  btnFg: '#061311',
  studioTop: '#13171B',
  studioBot: '#0E1114',
  studioRim: 'rgba(255, 255, 255, 0.10)',
  studioText: '#F4F4F5',
  studioSub: '#9CA3AF',
  studioAccent: '#14B8A6',
  success: '#14B8A6',
  warn: '#F59E0B',
  danger: '#EF4444',
  charts: {
    comp: '#14B8A6',
    math: '#60A5FA',
    eng: '#818CF8',
    gk: '#F59E0B',
  },
  radius: {
    control: 10,
    card: 16,
    studio: 20,
    sheet: 24,
    full: 9999,
  },
  space: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 20,
    xl: 24,
  },
};

export const FONTS = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  mono: 'IBMPlexMono_400Regular',
  monoMedium: 'IBMPlexMono_500Medium',
} as const;

export const TYPE = {
  heroTelemetry: {
    fontFamily: FONTS.semibold,
    fontSize: 40,
    letterSpacing: -1.2,
    fontVariant: ['tabular-nums'] as ['tabular-nums'],
  },
  sectionLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase' as const,
  },
  taskTitle: {
    fontFamily: FONTS.medium,
    fontSize: 15,
    lineHeight: 21,
  },
  taskSub: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    lineHeight: 18,
  },
} as const;
