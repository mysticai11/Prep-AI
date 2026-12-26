// Pure TypeScript user profile, avatar presets & subtle Nursing editorial colophon.
// Zero React Native / Expo imports.

export type AvatarPresetId =
  | 'INK_NIB'
  | 'PANDA_MONO'
  | 'STETHOSCOPE'
  | 'CHRONO_RING'
  | 'K_SEAL'
  | 'TORII_GRID'
  | 'COMPASS'
  | 'WAVE_CREST';

export type AvatarKind = 'PRESET' | 'PHOTO' | 'INITIALS';

export interface UserProfileData {
  displayName: string;
  subtitle: string;
  avatarKind: AvatarKind;
  avatarPresetId: AvatarPresetId;
  avatarPhotoUri: string | null;
}

export const USER_PROFILE_PREF_KEY = 'user_profile_json';

export const AVATAR_PRESETS: ReadonlyArray<{ id: AvatarPresetId; label: string }> = [
  { id: 'K_SEAL', label: 'Seal' },
  { id: 'PANDA_MONO', label: 'Panda' },
  { id: 'STETHOSCOPE', label: 'Pulse' },
  { id: 'INK_NIB', label: 'Nib' },
  { id: 'CHRONO_RING', label: 'Dial' },
  { id: 'TORII_GRID', label: 'Gate' },
  { id: 'COMPASS', label: 'North' },
  { id: 'WAVE_CREST', label: 'Wave' },
];

const PRESET_SET = new Set<string>(AVATAR_PRESETS.map((p) => p.id));

export function defaultUserProfile(): UserProfileData {
  return {
    displayName: 'Student',
    subtitle: 'Focused daily prep',
    avatarKind: 'INITIALS',
    avatarPresetId: 'K_SEAL',
    avatarPhotoUri: null,
  };
}

export function parseUserProfile(rawJson: string | null | undefined): UserProfileData {
  const base = defaultUserProfile();
  if (!rawJson) return base;
  try {
    const parsed = JSON.parse(rawJson) as Partial<UserProfileData>;
    if (!parsed || typeof parsed !== 'object') return base;
    const avatarKind: AvatarKind =
      parsed.avatarKind === 'PHOTO' ||
      parsed.avatarKind === 'PRESET' ||
      parsed.avatarKind === 'INITIALS'
        ? parsed.avatarKind
        : base.avatarKind;
    const avatarPresetId: AvatarPresetId =
      typeof parsed.avatarPresetId === 'string' && PRESET_SET.has(parsed.avatarPresetId)
        ? (parsed.avatarPresetId as AvatarPresetId)
        : base.avatarPresetId;
    const avatarPhotoUri =
      typeof parsed.avatarPhotoUri === 'string' && parsed.avatarPhotoUri.trim().length > 0
        ? parsed.avatarPhotoUri.trim()
        : null;

    return {
      displayName:
        typeof parsed.displayName === 'string' && parsed.displayName.trim().length > 0
          ? parsed.displayName.trim().slice(0, 40)
          : base.displayName,
      subtitle:
        typeof parsed.subtitle === 'string'
          ? parsed.subtitle.trim().slice(0, 60)
          : base.subtitle,
      avatarKind: avatarKind === 'PHOTO' && !avatarPhotoUri ? 'INITIALS' : avatarKind,
      avatarPresetId,
      avatarPhotoUri,
    };
  } catch {
    return base;
  }
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0);
  if (parts.length === 0) return 'K';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export interface NursingColophonInfo {
  serial: string;
  dateNote: string | null;
}

/**
 * Subtle private editorial colophon shown quietly inside the B.Sc. Nursing workspace only.
 */
export function getNursingSubtleColophon(studyDateIso: string): NursingColophonInfo {
  let dateNote: string | null = null;
  if (studyDateIso.endsWith('-11-01')) {
    dateNote = '01·11 · BIRTHDAY EDITION';
  } else if (studyDateIso.endsWith('-12-21')) {
    dateNote = '21·12 · SINCE 2019';
  }
  return {
    serial: 'ED. 21·12·19',
    dateNote,
  };
}
