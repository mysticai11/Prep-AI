// Pure TypeScript onboarding guard & adaptive workspace profile helper (zero RN / Expo imports).
import type { PhaseBreakdown, SyllabusDepth } from './durationRecommender';

export type WorkspaceGoalCategory = 'COMPETITIVE' | 'SEMESTER' | 'TECH_SKILL' | 'CUSTOM';

export interface WorkspaceProfileConfig {
  goalCategory: WorkspaceGoalCategory;
  enableMocks: boolean;
  enableSpeedDrills: boolean;
  enableTyping: boolean;
  dailyMinutes: number;
  sideTrackDailyMinutes: number;
  studyDaysPerWeek: 5 | 6 | 7;
  sideTrackSubjects: string[];
  totalPlannedDays: number;
  depth: SyllabusDepth;
  phases?: PhaseBreakdown;
  nursingSemester?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  enableNursingTestSlicer?: boolean;
  enableNursingPyqVault?: boolean;
  enableNursingInternals?: boolean;
  enableNursingClinicalLogbook?: boolean;
}

export function isNursingWorkspaceProfile(profile: WorkspaceProfileConfig): boolean {
  return Boolean(profile.nursingSemester);
}

export function defaultWorkspaceProfile(
  fallbackTypingWpm?: number | null,
): WorkspaceProfileConfig {
  return {
    goalCategory: 'COMPETITIVE',
    enableMocks: true,
    enableSpeedDrills: true,
    enableTyping: (fallbackTypingWpm ?? 0) > 0,
    dailyMinutes: 240,
    sideTrackDailyMinutes: 0,
    studyDaysPerWeek: 7,
    sideTrackSubjects: [],
    totalPlannedDays: 60,
    depth: 'STANDARD',
  };
}

export function parseWorkspaceProfile(
  rawJson: string | null | undefined,
  fallbackTypingWpm?: number | null,
): WorkspaceProfileConfig {
  const base = defaultWorkspaceProfile(fallbackTypingWpm);
  if (!rawJson) return base;
  try {
    const parsed = JSON.parse(rawJson) as Partial<WorkspaceProfileConfig>;
    if (!parsed || typeof parsed !== 'object') return base;
    const goalCategory: WorkspaceGoalCategory =
      parsed.goalCategory === 'SEMESTER' ||
      parsed.goalCategory === 'TECH_SKILL' ||
      parsed.goalCategory === 'CUSTOM' ||
      parsed.goalCategory === 'COMPETITIVE'
        ? parsed.goalCategory
        : base.goalCategory;
    const depth: SyllabusDepth =
      parsed.depth === 'LIGHT' || parsed.depth === 'VAST' || parsed.depth === 'STANDARD'
        ? parsed.depth
        : base.depth;
    const studyDaysPerWeek: 5 | 6 | 7 =
      parsed.studyDaysPerWeek === 5 ||
      parsed.studyDaysPerWeek === 6 ||
      parsed.studyDaysPerWeek === 7
        ? parsed.studyDaysPerWeek
        : base.studyDaysPerWeek;

    const rawSem = parsed.nursingSemester;
    const nursingSemester =
      typeof rawSem === 'number' && Number.isInteger(rawSem) && rawSem >= 1 && rawSem <= 8
        ? (rawSem as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8)
        : undefined;
    const isNursing = nursingSemester !== undefined;

    return {
      goalCategory,
      enableMocks: typeof parsed.enableMocks === 'boolean' ? parsed.enableMocks : base.enableMocks,
      enableSpeedDrills:
        typeof parsed.enableSpeedDrills === 'boolean'
          ? parsed.enableSpeedDrills
          : base.enableSpeedDrills,
      enableTyping:
        typeof parsed.enableTyping === 'boolean' ? parsed.enableTyping : base.enableTyping,
      dailyMinutes:
        typeof parsed.dailyMinutes === 'number' && Number.isFinite(parsed.dailyMinutes)
          ? Math.max(60, Math.min(720, Math.round(parsed.dailyMinutes)))
          : base.dailyMinutes,
      sideTrackDailyMinutes:
        typeof parsed.sideTrackDailyMinutes === 'number' &&
        Number.isFinite(parsed.sideTrackDailyMinutes)
          ? Math.max(0, Math.min(240, Math.round(parsed.sideTrackDailyMinutes)))
          : base.sideTrackDailyMinutes,
      studyDaysPerWeek,
      sideTrackSubjects: Array.isArray(parsed.sideTrackSubjects)
        ? parsed.sideTrackSubjects.filter((s): s is string => typeof s === 'string')
        : [],
      totalPlannedDays:
        typeof parsed.totalPlannedDays === 'number' && Number.isFinite(parsed.totalPlannedDays)
          ? Math.max(7, Math.min(365, Math.round(parsed.totalPlannedDays)))
          : base.totalPlannedDays,
      depth,
      phases: parsed.phases,
      ...(isNursing
        ? {
            nursingSemester,
            enableNursingTestSlicer:
              typeof parsed.enableNursingTestSlicer === 'boolean'
                ? parsed.enableNursingTestSlicer
                : true,
            enableNursingPyqVault:
              typeof parsed.enableNursingPyqVault === 'boolean'
                ? parsed.enableNursingPyqVault
                : true,
            enableNursingInternals:
              typeof parsed.enableNursingInternals === 'boolean'
                ? parsed.enableNursingInternals
                : true,
            enableNursingClinicalLogbook:
              typeof parsed.enableNursingClinicalLogbook === 'boolean'
                ? parsed.enableNursingClinicalLogbook
                : true,
          }
        : {}),
    };
  } catch {
    return base;
  }
}

export interface OnboardingStartupCheckInput {
  onboardingCompletedPref: string;
  studyBlocks: ReadonlyArray<{ status: string }>;
  telemetrySessions: readonly unknown[];
  drillSessions: readonly unknown[];
  typingSessions: readonly unknown[];
  mockAttempts: readonly unknown[];
  workspaces: ReadonlyArray<{ is_custom?: number }>;
}

/**
 * Returns true ONLY on a genuinely fresh install with zero existing user progress.
 * Existing users are NEVER interrupted by onboarding on app update.
 */
export function shouldLaunchOnboardingOnStartup(input: OnboardingStartupCheckInput): boolean {
  if (input.onboardingCompletedPref === '1') return false;
  if (input.studyBlocks.some((b) => b.status === 'DONE')) return false;
  if (input.telemetrySessions.length > 0) return false;
  if (input.drillSessions.length > 0) return false;
  if (input.typingSessions.length > 0) return false;
  if (input.mockAttempts.length > 0) return false;
  if (input.workspaces.some((w) => (w.is_custom ?? 0) === 1)) return false;
  return true;
}
