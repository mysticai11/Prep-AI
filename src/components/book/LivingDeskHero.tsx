import React, { useEffect } from 'react';
import {
  Image,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { MangaHalftoneBand } from '../manga/MangaPrimitives';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { FONTS } from '../../theme/tokens';

export type LivingDeskStage = 'QUIET' | 'ACTIVE' | 'CLEARED';

/**
 * Bespoke lossless 4× nearest-neighbor Eastward-style 240×96 pixel-art desk PNGs.
 * Camera, desk, shelf/corkboard, and window stay 100% locked across all 3 stages.
 */
export const DESK_ART_ASSETS: Record<
  'his' | 'her',
  Record<LivingDeskStage, ImageSourcePropType>
> = {
  his: {
    QUIET: require('../../../assets/desk/desk_his_quiet.png'),
    ACTIVE: require('../../../assets/desk/desk_his_active.png'),
    CLEARED: require('../../../assets/desk/desk_his_cleared.png'),
  },
  her: {
    QUIET: require('../../../assets/desk/desk_her_quiet.png'),
    ACTIVE: require('../../../assets/desk/desk_her_active.png'),
    CLEARED: require('../../../assets/desk/desk_her_cleared.png'),
  },
};

const STAGE_LABEL: Record<'his' | 'her', Record<LivingDeskStage, string>> = {
  his: {
    QUIET: 'Quiet desk · Ready to start',
    ACTIVE: 'Lamp lit · Session active',
    CLEARED: 'Day cleared · Stamp pressed',
  },
  her: {
    QUIET: 'Quiet desk · Ready to start',
    ACTIVE: 'Lamp lit · Session active',
    CLEARED: 'Day cleared · Rest well',
  },
};

function TwinklingStar({
  leftPct,
  topPct,
  delayMs,
  active,
}: {
  leftPct: `${number}%`;
  topPct: `${number}%`;
  delayMs: number;
  active: boolean;
}) {
  const opacity = useSharedValue(0.25);
  useEffect(() => {
    if (!active) {
      opacity.value = 0;
      return;
    }
    opacity.value = withDelay(
      delayMs,
      withRepeat(
        withSequence(
          withTiming(0.95, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.2, { duration: 1300, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      ),
    );
  }, [active, delayMs, opacity]);

  const anim = useAnimatedStyle(() => ({ opacity: opacity.value }));
  if (!active) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.starPixel,
        { left: leftPct, top: topPct },
        anim,
      ]}
    />
  );
}

function DriftingPetal({
  startLeftPct,
  delayMs,
  active,
}: {
  startLeftPct: `${number}%`;
  delayMs: number;
  active: boolean;
}) {
  const progress = useSharedValue(0);
  useEffect(() => {
    if (!active) {
      progress.value = 0;
      return;
    }
    progress.value = withDelay(
      delayMs,
      withRepeat(
        withTiming(1, { duration: 4800, easing: Easing.linear }),
        -1,
        false,
      ),
    );
  }, [active, delayMs, progress]);

  const anim = useAnimatedStyle(() => ({
    opacity: progress.value < 0.1 || progress.value > 0.9 ? 0 : 0.85,
    transform: [
      { translateY: progress.value * 66 },
      { translateX: Math.sin(progress.value * Math.PI * 2) * 8 + progress.value * 10 },
      { rotate: `${progress.value * 210}deg` },
    ],
  }));
  if (!active) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.petalPixel,
        { left: startLeftPct, top: '12%' },
        anim,
      ]}
    />
  );
}

export function LivingDeskHero({
  isHer,
  stage,
  subtitle,
  rightMeta,
  compact = false,
  framed = true,
}: {
  isHer: boolean;
  stage: LivingDeskStage;
  subtitle?: string;
  rightMeta?: string;
  compact?: boolean;
  framed?: boolean;
}) {
  const t = useTokens();
  const sysReduced = useReducedMotion();
  const sakugaEnabled = useSakugaStore((s) => s.sakugaEnabled);
  const reducedPref = useSakugaStore((s) => s.reducedMotion);
  const ambientOn = Boolean(sakugaEnabled && !sysReduced && !reducedPref && stage !== 'QUIET');

  const who = isHer ? 'her' : 'his';
  const asset = DESK_ART_ASSETS[who][stage];
  const height = compact ? 104 : 138;
  const accent = isHer ? t.nowFill : t.actionFill;
  const accentText = isHer ? t.nowText : t.actionText;
  const dotColor =
    stage === 'CLEARED'
      ? accent
      : stage === 'ACTIVE'
        ? t.nowFill
        : t.inkMuted;

  return (
    <View
      style={[
        styles.container,
        framed && [
          styles.framed,
          { borderColor: t.fg, backgroundColor: t.bgSubtle },
        ],
        !framed && {
          borderBottomWidth: 2,
          borderBottomColor: t.fg,
          backgroundColor: t.bgSubtle,
        },
      ]}
    >
      <View style={[styles.imageWrap, { height }]}>
        <Image
          source={asset}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />

        {/* Subtle 60fps Reanimated ambient life strictly over the window */}
        {!isHer ? (
          <>
            <TwinklingStar leftPct="31%" topPct="18%" delayMs={0} active={ambientOn} />
            <TwinklingStar leftPct="44%" topPct="24%" delayMs={520} active={ambientOn} />
            <TwinklingStar leftPct="62%" topPct="16%" delayMs={980} active={ambientOn && stage === 'CLEARED'} />
            <TwinklingStar leftPct="53%" topPct="28%" delayMs={1400} active={ambientOn && stage === 'CLEARED'} />
          </>
        ) : (
          <>
            <DriftingPetal startLeftPct="34%" delayMs={0} active={ambientOn} />
            <DriftingPetal startLeftPct="52%" delayMs={1600} active={ambientOn} />
            <DriftingPetal startLeftPct="64%" delayMs={3000} active={ambientOn && stage === 'CLEARED'} />
          </>
        )}
      </View>

      <MangaHalftoneBand color={accent} height={7} rows={2} opacity={0.18} />

      <View
        style={[
          styles.statusBar,
          { borderTopColor: t.fg, backgroundColor: t.bgSubtle },
        ]}
      >
        <View style={styles.statusLeft}>
          <View style={[styles.stageDot, { backgroundColor: dotColor }]} />
          <Text style={[styles.statusText, { color: t.fg }]} numberOfLines={1}>
            {subtitle ?? STAGE_LABEL[who][stage]}
          </Text>
        </View>
        {rightMeta ? (
          <Text style={[styles.rightMeta, { color: accentText }]}>
            {rightMeta}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
  },
  framed: {
    borderWidth: 2,
  },
  imageWrap: {
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
  },
  starPixel: {
    position: 'absolute',
    width: 3,
    height: 3,
    backgroundColor: '#FFF6CE',
  },
  petalPixel: {
    position: 'absolute',
    width: 5,
    height: 3,
    backgroundColor: '#FAD1DF',
    borderWidth: 0.5,
    borderColor: '#E07D9E',
  },
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderTopWidth: 1.5,
    gap: 8,
  },
  statusLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  stageDot: {
    width: 6,
    height: 6,
  },
  statusText: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 10,
    letterSpacing: 0.65,
    textTransform: 'uppercase',
  },
  rightMeta: {
    fontFamily: FONTS.condensed,
    fontSize: 14,
    letterSpacing: 0.4,
    fontVariant: ['tabular-nums'],
  },
});
