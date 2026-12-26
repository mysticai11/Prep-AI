import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import {
  getInitials,
  type AvatarPresetId,
  type UserProfileData,
} from '../../core/profile';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, RADIUS } from '../../theme/tokens';

/**
 * Tiny 3-circle geometric panda-ear micro-mark for the B.Sc. Nursing colophon only.
 * Looks purely architectural & minimal to anyone else.
 */
export function PandaMicroMark({ size = 14, color }: { size?: number; color?: string }) {
  const t = useTokens();
  const c = color ?? t.inkMuted;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={6.5} cy={7} r={3.5} fill={c} />
      <Circle cx={17.5} cy={7} r={3.5} fill={c} />
      <Circle cx={12} cy={13.5} r={6.8} fill="none" stroke={c} strokeWidth={2.2} />
      <Circle cx={9.4} cy={13} r={1.6} fill={c} />
      <Circle cx={14.6} cy={13} r={1.6} fill={c} />
    </Svg>
  );
}

/**
 * Flat Swiss / Editorial Manga SVG preset avatars (zero gradients, zero blur, zero emoji).
 */
export function PresetAvatarArt({
  presetId,
  size = 44,
}: {
  presetId: AvatarPresetId;
  size?: number;
}) {
  const t = useTokens();
  const bg = presetId === 'PANDA_MONO' || presetId === 'STETHOSCOPE' ? t.plane : t.actionFill;
  const fg = presetId === 'PANDA_MONO' || presetId === 'STETHOSCOPE' ? t.fg : t.onFill;
  const acc = t.nowFill;

  return (
    <View
      style={[
        styles.frame,
        {
          width: size,
          height: size,
          backgroundColor: bg,
          borderColor: t.fg,
        },
      ]}
    >
      <Svg width={size - 4} height={size - 4} viewBox="0 0 48 48">
        {presetId === 'PANDA_MONO' ? (
          <>
            <Circle cx={13} cy={14} r={6} fill={fg} />
            <Circle cx={35} cy={14} r={6} fill={fg} />
            <Circle cx={24} cy={26} r={13} fill={t.bg} stroke={fg} strokeWidth={2.8} />
            <Circle cx={18.5} cy={24.5} r={3.4} fill={fg} />
            <Circle cx={29.5} cy={24.5} r={3.4} fill={fg} />
            <Circle cx={24} cy={30.5} r={2} fill={acc} />
          </>
        ) : presetId === 'STETHOSCOPE' ? (
          <>
            <Path
              d="M15 11v9a9 9 0 0 0 18 0v-9"
              fill="none"
              stroke={fg}
              strokeWidth={3}
              strokeLinecap="square"
            />
            <Line x1={24} y1={29} x2={24} y2={36} stroke={fg} strokeWidth={3} />
            <Circle cx={24} cy={37.5} r={4} fill={acc} stroke={fg} strokeWidth={2} />
            <Circle cx={15} cy={11} r={2.2} fill={fg} />
            <Circle cx={33} cy={11} r={2.2} fill={fg} />
          </>
        ) : presetId === 'INK_NIB' ? (
          <>
            <Path d="M24 8 L36 26 L29 40 H19 L12 26 Z" fill={fg} />
            <Line x1={24} y1={8} x2={24} y2={25} stroke={bg} strokeWidth={2.5} />
            <Circle cx={24} cy={26} r={3.2} fill={acc} />
          </>
        ) : presetId === 'CHRONO_RING' ? (
          <>
            <Circle cx={24} cy={24} r={14} fill="none" stroke={fg} strokeWidth={2.8} />
            <Line x1={24} y1={13} x2={24} y2={24} stroke={fg} strokeWidth={2.8} />
            <Line x1={24} y1={24} x2={33} y2={28} stroke={acc} strokeWidth={2.8} />
            <Circle cx={24} cy={24} r={2.5} fill={fg} />
          </>
        ) : presetId === 'TORII_GRID' ? (
          <>
            <Rect x={8} y={12} width={32} height={4} fill={fg} />
            <Rect x={11} y={19} width={26} height={3} fill={fg} />
            <Rect x={15} y={16} width={3.5} height={22} fill={fg} />
            <Rect x={29.5} y={16} width={3.5} height={22} fill={fg} />
            <Rect x={22} y={24} width={4} height={8} fill={acc} />
          </>
        ) : presetId === 'COMPASS' ? (
          <>
            <Circle cx={24} cy={24} r={14} fill="none" stroke={fg} strokeWidth={2.4} />
            <Path d="M24 10 L29 24 L24 38 L19 24 Z" fill={fg} />
            <Path d="M24 10 L29 24 L19 24 Z" fill={acc} />
          </>
        ) : presetId === 'WAVE_CREST' ? (
          <>
            <Path
              d="M6 27 Q15 16 24 27 T42 27 V40 H6 Z"
              fill={fg}
            />
            <Path
              d="M6 19 Q15 9 24 19 T42 19"
              fill="none"
              stroke={acc}
              strokeWidth={2.6}
            />
          </>
        ) : (
          /* K_SEAL */
          <>
            <Rect x={9} y={9} width={30} height={30} fill="none" stroke={fg} strokeWidth={2.6} />
            <Line x1={18} y1={15} x2={18} y2={33} stroke={fg} strokeWidth={3.6} />
            <Path d="M31 15 L19 24 L31 33" fill="none" stroke={fg} strokeWidth={3.6} />
            <Rect x={30} y={30} width={5} height={5} fill={acc} />
          </>
        )}
      </Svg>
    </View>
  );
}

/**
 * Renders the user's cropped photo, flat editorial SVG preset, or bold condensed initials.
 */
export function UserAvatar({
  profile,
  size = 38,
}: {
  profile: UserProfileData;
  size?: number;
}) {
  const t = useTokens();
  const [imgFailed, setImgFailed] = useState(false);

  if (profile.avatarKind === 'PHOTO' && profile.avatarPhotoUri && !imgFailed) {
    return (
      <Image
        source={{ uri: profile.avatarPhotoUri }}
        onError={() => setImgFailed(true)}
        style={[
          styles.frame,
          { width: size, height: size, borderColor: t.fg },
        ]}
        accessibilityLabel={`${profile.displayName} photo avatar`}
      />
    );
  }

  if (profile.avatarKind === 'PRESET') {
    return <PresetAvatarArt presetId={profile.avatarPresetId} size={size} />;
  }

  return (
    <View
      style={[
        styles.frame,
        {
          width: size,
          height: size,
          backgroundColor: t.actionFill,
          borderColor: t.fg,
        },
      ]}
    >
      <Text
        allowFontScaling={false}
        style={{
          fontFamily: FONTS.condensed,
          fontSize: Math.round(size * 0.44),
          color: t.onFill,
          letterSpacing: 0.4,
        }}
      >
        {getInitials(profile.displayName)}
      </Text>
    </View>
  );
}

export type PhotoPickResult =
  | { status: 'ok'; uri: string }
  | { status: 'cancelled' }
  | { status: 'denied' };

/**
 * Opens native Android photo picker with 1:1 square crop enabled,
 * then copies the cropped image into persistent app document storage.
 */
export async function pickAndCropAvatarPhoto(): Promise<PhotoPickResult> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    return { status: 'denied' };
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.85,
  });
  if (result.canceled || !result.assets?.[0]?.uri) {
    return { status: 'cancelled' };
  }
  const pickedUri = result.assets[0].uri;
  try {
    const src = new FileSystem.File(pickedUri);
    const dest = new FileSystem.File(
      FileSystem.Paths.document,
      `kuon-avatar-${Date.now()}.jpg`,
    );
    await src.copy(dest);
    return { status: 'ok', uri: dest.uri };
  } catch {
    return { status: 'ok', uri: pickedUri };
  }
}

const styles = StyleSheet.create({
  frame: {
    borderWidth: 1.5,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
