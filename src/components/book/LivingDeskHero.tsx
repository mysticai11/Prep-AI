import React from 'react';
import {
  Image,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';
import Svg, { Circle, Line, Path, Polygon, Rect } from 'react-native-svg';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS, GRID } from '../../theme/tokens';

export type LivingDeskStage = 'QUIET' | 'ACTIVE' | 'CLEARED';

/**
 * Drop-in seam for bespoke generated 32-bit pixel-art desk PNGs (once quota resets).
 * When null, renders the handcrafted multi-layer SVG diorama below at 60fps offline.
 */
export const DESK_ART_ASSETS: Record<
  'his' | 'her',
  Record<LivingDeskStage, ImageSourcePropType | null>
> = {
  his: {
    QUIET: null,
    ACTIVE: null,
    CLEARED: null,
  },
  her: {
    QUIET: null,
    ACTIVE: null,
    CLEARED: null,
  },
};

const STAGE_LABEL: Record<LivingDeskStage, string> = {
  QUIET: 'Quiet desk · Ready to start',
  ACTIVE: 'Lamp lit · Session in progress',
  CLEARED: 'Day cleared · Rest well',
};

export function LivingDeskHero({
  isHer,
  stage,
  subtitle,
  compact = false,
}: {
  isHer: boolean;
  stage: LivingDeskStage;
  subtitle?: string;
  compact?: boolean;
}) {
  const t = useTokens();
  const asset = DESK_ART_ASSETS[isHer ? 'her' : 'his'][stage];
  const height = compact ? 112 : 148;
  const accent = isHer ? t.nowFill : t.actionFill;

  // Color palette tailored for His twilight Himalayan desk vs Her sunlit Sakura desk
  const skyTop = isHer
    ? stage === 'CLEARED'
      ? '#F5CDD9'
      : stage === 'ACTIVE'
        ? '#FCE4EB'
        : '#F4EAEF'
    : stage === 'CLEARED'
      ? '#0F1836'
      : stage === 'ACTIVE'
        ? '#1B2854'
        : '#27304A';
  const skyBottom = isHer
    ? stage === 'CLEARED'
      ? '#FDECF1'
      : '#FFF7F9'
    : stage === 'CLEARED'
      ? '#243568'
      : stage === 'ACTIVE'
        ? '#39477A'
        : '#4A5268';
  const mountainFar = isHer ? '#D9AFC0' : '#1E2A4A';
  const mountainNear = isHer ? '#C48CA3' : '#131B33';
  const deskWood = isHer ? '#7C5A55' : '#3C2F28';
  const deskTop = isHer ? '#99706A' : '#534239';
  const lampGlow = stage === 'QUIET' ? 0 : stage === 'ACTIVE' ? 0.34 : 0.52;
  const lampShade = isHer ? '#B4265A' : '#2B3FCB';
  const wallBg = isHer
    ? t.isDark
      ? '#241820'
      : '#F6E5EA'
    : t.isDark
      ? '#161C30'
      : '#E8E4DA';

  return (
    <View
      style={[
        styles.container,
        {
          height,
          borderBottomColor: t.fg,
          backgroundColor: wallBg,
        },
      ]}
    >
      {asset ? (
        <Image source={asset} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : (
        <Svg
          width="100%"
          height={height}
          viewBox="0 0 360 148"
          preserveAspectRatio="xMidYMid slice"
        >
          {/* Wall & subtle wainscoting line */}
          <Rect x={0} y={0} width={360} height={148} fill={wallBg} />
          <Line x1={0} y1={108} x2={360} y2={108} stroke={t.hairline} strokeWidth={1.5} />

          {/* Study Window Frame */}
          <Rect x={86} y={10} width={188} height={92} fill={skyTop} stroke={deskWood} strokeWidth={4} />
          <Rect x={90} y={56} width={180} height={44} fill={skyBottom} />

          {/* Celestial glow / stars (His) or sun + sakura branch (Her) */}
          {isHer ? (
            <>
              <Circle
                cx={236}
                cy={32}
                r={stage === 'CLEARED' ? 14 : 11}
                fill={stage === 'QUIET' ? '#F3D2DB' : '#FFF4E8'}
                opacity={0.95}
              />
              {/* Soft mountain ridge */}
              <Polygon points="90,100 132,68 176,84 224,62 270,100" fill={mountainFar} />
              <Polygon points="90,100 116,80 164,96 206,76 270,100" fill={mountainNear} />
              {/* Sakura branch sweeping across top of window */}
              <Path
                d="M88 26 Q135 20 176 34 Q212 46 254 32"
                stroke="#5A333A"
                strokeWidth={3}
                fill="none"
                strokeLinecap="round"
              />
              <Circle cx={128} cy={22} r={5} fill="#F29DB8" />
              <Circle cx={146} cy={28} r={4.5} fill="#F7C6D5" />
              <Circle cx={166} cy={26} r={5} fill="#E38AA7" />
              {stage !== 'QUIET' ? (
                <>
                  <Circle cx={188} cy={36} r={5.5} fill="#F29DB8" />
                  <Circle cx={208} cy={40} r={4.5} fill="#F7C6D5" />
                  <Circle cx={234} cy={34} r={5} fill="#B4265A" opacity={0.65} />
                </>
              ) : null}
              {stage === 'CLEARED' ? (
                <>
                  <Circle cx={120} cy={54} r={2.5} fill="#E38AA7" />
                  <Circle cx={162} cy={62} r={2} fill="#F29DB8" />
                  <Circle cx={212} cy={58} r={2.5} fill="#F7C6D5" />
                  <Circle cx={246} cy={68} r={2} fill="#E38AA7" />
                  <Circle cx={196} cy={74} r={2} fill="#B4265A" opacity={0.6} />
                </>
              ) : null}
            </>
          ) : (
            <>
              {/* Moon & stars */}
              <Circle
                cx={236}
                cy={30}
                r={stage === 'CLEARED' ? 11 : 8}
                fill={stage === 'CLEARED' ? '#FFF0C2' : '#D5DDF5'}
              />
              <Circle cx={118} cy={24} r={1.6} fill="#FFFFFF" opacity={stage === 'QUIET' ? 0.35 : 0.85} />
              <Circle cx={148} cy={34} r={1.4} fill="#FFFFFF" opacity={stage === 'CLEARED' ? 0.95 : 0.45} />
              <Circle cx={194} cy={22} r={1.8} fill="#FFFFFF" opacity={stage === 'CLEARED' ? 1 : 0.5} />
              {stage === 'CLEARED' ? (
                <>
                  <Circle cx={132} cy={42} r={1.2} fill="#FFE9A3" />
                  <Circle cx={172} cy={30} r={1.5} fill="#FFFFFF" />
                  <Circle cx={212} cy={40} r={1.3} fill="#FFE9A3" />
                </>
              ) : null}
              {/* Layered Himalayan twilight ridges */}
              <Polygon points="90,100 128,62 162,78 198,52 238,76 270,58 270,100" fill={mountainFar} />
              <Polygon points="90,100 112,78 156,94 188,70 232,92 270,78 270,100" fill={mountainNear} />
            </>
          )}

          {/* Window cross mullions */}
          <Line x1={180} y1={10} x2={180} y2={102} stroke={deskWood} strokeWidth={3} />
          <Line x1={86} y1={62} x2={274} y2={62} stroke={deskWood} strokeWidth={2.5} />

          {/* Study Desk Surface */}
          <Rect x={0} y={108} width={360} height={14} fill={deskTop} />
          <Rect x={0} y={122} width={360} height={26} fill={deskWood} />

          {/* Left Lamp + Warm Cone Glow */}
          {lampGlow > 0 ? (
            <Polygon points="54,76 22,120 96,120" fill="#FFE6A8" opacity={lampGlow} />
          ) : null}
          <Rect x={48} y={106} width={22} height={5} fill="#1E1B18" />
          <Line x1={59} y1={106} x2={52} y2={82} stroke="#1E1B18" strokeWidth={3} />
          <Line x1={52} y1={82} x2={60} y2={70} stroke="#1E1B18" strokeWidth={3} />
          <Polygon points="44,78 72,78 65,64 51,64" fill={lampShade} stroke="#1E1B18" strokeWidth={1.5} />
          {stage !== 'QUIET' ? (
            <Circle cx={58} cy={79} r={4} fill="#FFF4CC" />
          ) : null}

          {/* Stacked Books */}
          <Rect x={118} y={96} width={38} height={12} fill={isHer ? '#E38AA7' : '#2B3FCB'} stroke="#1E1B18" strokeWidth={1.2} />
          <Rect x={122} y={87} width={32} height={9} fill="#F4EDE2" stroke="#1E1B18" strokeWidth={1.2} />
          <Rect x={126} y={79} width={26} height={8} fill={isHer ? '#B4265A' : '#4C63E6'} stroke="#1E1B18" strokeWidth={1.2} />

          {/* Open Notebook on Center Desk */}
          <Polygon points="174,109 234,109 240,119 168,119" fill="#FFFDF8" stroke="#1E1B18" strokeWidth={1.2} />
          <Line x1={204} y1={109} x2={204} y2={119} stroke="#CFC5B2" strokeWidth={1.2} />
          {stage !== 'QUIET' ? (
            <>
              <Line x1={180} y1={113} x2={198} y2={113} stroke={accent} strokeWidth={1.3} />
              <Line x1={210} y1={113} x2={230} y2={113} stroke="#9E9484" strokeWidth={1.1} />
              <Line x1={179} y1={116} x2={194} y2={116} stroke="#9E9484" strokeWidth={1.1} />
            </>
          ) : null}

          {/* Steaming Tea Mug */}
          <Rect x={264} y={96} width={16} height={13} fill="#FAF7F0" stroke="#1E1B18" strokeWidth={1.3} />
          <Rect x={280} y={99} width={5} height={7} fill="none" stroke="#1E1B18" strokeWidth={1.3} />
          {stage !== 'QUIET' ? (
            <>
              <Path d="M268 92 Q265 86 269 81" stroke="#FFFFFF" strokeWidth={1.4} fill="none" opacity={0.75} strokeLinecap="round" />
              <Path d="M275 91 Q278 85 274 80" stroke="#FFFFFF" strokeWidth={1.4} fill="none" opacity={0.65} strokeLinecap="round" />
            </>
          ) : null}
        </Svg>
      )}

      {/* Quiet bottom status ribbon inside diorama */}
      <View style={styles.captionBar}>
        <View style={[styles.captionPill, { backgroundColor: t.isDark ? 'rgba(14,17,32,0.78)' : 'rgba(255,252,248,0.88)', borderColor: t.hairline }]}>
          <View style={[styles.stageDot, { backgroundColor: stage === 'QUIET' ? t.inkMuted : accent }]} />
          <Text style={[styles.captionText, { color: t.fg }]}>
            {subtitle ?? STAGE_LABEL[stage]}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
    borderBottomWidth: 2,
    position: 'relative',
  },
  captionBar: {
    position: 'absolute',
    bottom: 8,
    left: GRID.outerMargin,
    right: GRID.outerMargin,
    flexDirection: 'row',
    alignItems: 'center',
  },
  captionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
  },
  stageDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  captionText: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    letterSpacing: 0.2,
  },
});
