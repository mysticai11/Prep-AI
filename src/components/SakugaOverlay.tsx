import React, { useEffect, useMemo } from 'react';
import { AccessibilityInfo, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Canvas, Circle, Group, Line, Rect, vec } from '@shopify/react-native-skia';
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSakugaStore } from '../stores/useSakugaStore';
import { ANEK_FONTS } from '../theme/tokens';

const SPARK_COUNT = 12;
const SPEEDLINE_COUNT = 28;

export function SakugaOverlay() {
  const { width, height } = useWindowDimensions();
  const lastEvent = useSakugaStore((s) => s.lastEvent);
  const sakugaEnabled = useSakugaStore((s) => s.sakugaEnabled);
  const reducedMotion = useSakugaStore((s) => s.reducedMotion);
  const zenDimActive = useSakugaStore((s) => s.zenDimActive);

  const [sysReduced, setSysReduced] = React.useState(false);
  const [stampBanner, setStampBanner] = React.useState<{ text: string; bg: string } | null>(null);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setSysReduced)
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setSysReduced);
    return () => sub.remove();
  }, []);

  const isReduced = !sakugaEnabled || reducedMotion || sysReduced;

  const flashOpacity = useSharedValue(0);
  const flashColorKind = useSharedValue(0); // 0 = cobalt, 1 = rose
  const slashProgress = useSharedValue(0);
  const slashY = useSharedValue(height * 0.45);
  const slashSweepX = useSharedValue(0);
  const sparkRadius = useSharedValue(0);
  const sparkOpacity = useSharedValue(0);
  const speedlineOpacity = useSharedValue(0);
  const speedlineScale = useSharedValue(0.8);
  const speedlineColorKind = useSharedValue(1); // 0 = cobalt, 1 = rose
  const wipeX = useSharedValue(-width);
  const wipeOpacity = useSharedValue(0);
  const stampOpacity = useSharedValue(0);
  const stampScale = useSharedValue(1.4);
  const stampRotate = useSharedValue(-6);

  useEffect(() => {
    if (!lastEvent || isReduced) return;

    const showStamp = (text: string, bg: string, ms = 1100) => {
      setStampBanner({ text, bg });
      stampScale.value = 1.45;
      stampRotate.value = -7;
      stampOpacity.value = withSequence(
        withTiming(1, { duration: 85 }),
        withTiming(1, { duration: ms }),
        withTiming(0, { duration: 220 }),
      );
      stampScale.value = withSpring(1, { damping: 12, stiffness: 320 });
      stampRotate.value = withSpring(-3, { damping: 14, stiffness: 260 });
    };

    if (lastEvent.kind === 'BLOCK_DONE') {
      flashColorKind.value = 0;
      slashY.value = Math.max(100, Math.min(height - 100, lastEvent.originY ?? height * 0.42));
      flashOpacity.value = withSequence(
        withTiming(0.24, { duration: 35 }),
        withTiming(0, { duration: 190 }),
      );
      slashSweepX.value = -width * 0.25;
      slashSweepX.value = withTiming(width * 0.08, { duration: 260, easing: Easing.out(Easing.cubic) });
      slashProgress.value = 0;
      slashProgress.value = withSequence(
        withTiming(1, { duration: 180, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 180 }),
      );
      sparkRadius.value = 6;
      sparkOpacity.value = 1;
      sparkRadius.value = withTiming(82, { duration: 340, easing: Easing.out(Easing.cubic) });
      sparkOpacity.value = withTiming(0, { duration: 360 });
    } else if (lastEvent.kind === 'CORRECT_HIT') {
      flashColorKind.value = 0;
      slashY.value = lastEvent.originY ?? height * 0.46;
      flashOpacity.value = withSequence(
        withTiming(0.16, { duration: 30 }),
        withTiming(0, { duration: 140 }),
      );
      sparkRadius.value = 4;
      sparkOpacity.value = 1;
      sparkRadius.value = withTiming(64, { duration: 280, easing: Easing.out(Easing.cubic) });
      sparkOpacity.value = withTiming(0, { duration: 300 });
    } else if (lastEvent.kind === 'WRONG_HIT') {
      flashColorKind.value = 1;
      flashOpacity.value = withSequence(
        withTiming(0.2, { duration: 40 }),
        withTiming(0, { duration: 180 }),
      );
    } else if (lastEvent.kind === 'CARD_PROMOTE') {
      flashColorKind.value = 0;
      flashOpacity.value = withSequence(
        withTiming(0.14, { duration: 30 }),
        withTiming(0, { duration: 120 }),
      );
      slashY.value = height * 0.5;
      sparkRadius.value = 4;
      sparkOpacity.value = 0.9;
      sparkRadius.value = withTiming(48, { duration: 240, easing: Easing.out(Easing.cubic) });
      sparkOpacity.value = withTiming(0, { duration: 250 });
    } else if (lastEvent.kind === 'START_FOCUS') {
      flashColorKind.value = 1;
      speedlineColorKind.value = 1;
      flashOpacity.value = withSequence(
        withTiming(0.26, { duration: 40 }),
        withTiming(0, { duration: 200 }),
      );
      speedlineScale.value = 0.72;
      speedlineOpacity.value = withSequence(
        withTiming(0.85, { duration: 65 }),
        withTiming(0, { duration: 320 }),
      );
      speedlineScale.value = withTiming(1.22, { duration: 360, easing: Easing.out(Easing.cubic) });
    } else if (lastEvent.kind === 'TAB_WIPE') {
      const startX = lastEvent.direction > 0 ? -width * 0.5 : width;
      const endX = lastEvent.direction > 0 ? width : -width * 0.5;
      wipeX.value = startX;
      wipeOpacity.value = 0.16;
      wipeX.value = withTiming(endX, { duration: 170, easing: Easing.out(Easing.cubic) });
      wipeOpacity.value = withTiming(0, { duration: 175 });
    } else if (lastEvent.kind === 'FINAL_5M') {
      if (zenDimActive) return;
      speedlineColorKind.value = 1;
      speedlineScale.value = 0.92;
      speedlineOpacity.value = withSequence(
        withTiming(0.38, { duration: 350 }),
        withTiming(0, { duration: 900 }),
      );
      speedlineScale.value = withTiming(1.12, { duration: 1200 });
    } else if (lastEvent.kind === 'DAY_CLEARED') {
      flashColorKind.value = 0;
      speedlineColorKind.value = 0;
      flashOpacity.value = withSequence(
        withTiming(0.28, { duration: 50 }),
        withTiming(0, { duration: 260 }),
      );
      speedlineScale.value = 0.78;
      speedlineOpacity.value = withSequence(
        withTiming(0.85, { duration: 90 }),
        withTiming(0, { duration: 580 }),
      );
      speedlineScale.value = withTiming(1.25, { duration: 620, easing: Easing.out(Easing.cubic) });
      showStamp(`DAY ${lastEvent.dayNumber} CLEARED`, '#2B3FCB', 1100);
    } else if (lastEvent.kind === 'MOCK_SUBMIT') {
      flashColorKind.value = 0;
      speedlineColorKind.value = 0;
      flashOpacity.value = withSequence(
        withTiming(0.24, { duration: 40 }),
        withTiming(0, { duration: 220 }),
      );
      speedlineScale.value = 0.8;
      speedlineOpacity.value = withSequence(
        withTiming(0.75, { duration: 80 }),
        withTiming(0, { duration: 480 }),
      );
      speedlineScale.value = withTiming(1.2, { duration: 520 });
      showStamp('MOCK LOGGED', '#B4265A', 900);
    }
  }, [lastEvent, isReduced, zenDimActive, width, height]);

  const cx = width / 2;
  const cy = height / 2;

  const cobaltOpacity = useDerivedValue(() =>
    flashColorKind.value === 0 ? flashOpacity.value : 0,
  );
  const roseOpacity = useDerivedValue(() =>
    flashColorKind.value === 1 ? flashOpacity.value : 0,
  );
  const speedlineTransform = useDerivedValue(() => [{ scale: speedlineScale.value }]);
  const speedRoseOpacity = useDerivedValue(() =>
    speedlineColorKind.value === 1 ? speedlineOpacity.value : 0,
  );
  const speedCobaltOpacity = useDerivedValue(() =>
    speedlineColorKind.value === 0 ? speedlineOpacity.value : 0,
  );
  const slashTransform = useDerivedValue(() => [
    { translateX: slashSweepX.value },
    { translateY: slashY.value },
  ]);

  const speedlines = useMemo(() => {
    const maxR = Math.hypot(width, height) * 0.65;
    const innerR = Math.min(width, height) * 0.25;
    return Array.from({ length: SPEEDLINE_COUNT }, (_, i) => {
      const ang = (i / SPEEDLINE_COUNT) * Math.PI * 2;
      return {
        p1: vec(cx + Math.cos(ang) * innerR, cy + Math.sin(ang) * innerR),
        p2: vec(cx + Math.cos(ang) * maxR, cy + Math.sin(ang) * maxR),
      };
    });
  }, [width, height, cx, cy]);

  const sparkAngles = useMemo(
    () =>
      Array.from({ length: SPARK_COUNT }, (_, i) => ({
        dx: Math.cos((i / SPARK_COUNT) * Math.PI * 2),
        dy: Math.sin((i / SPARK_COUNT) * Math.PI * 2),
        r: i % 2 === 0 ? 5.2 : 3.4,
        color: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? '#2B3FCB' : '#B4265A',
      })),
    [],
  );

  // Real animated radial expansion for sparks
  const sparkCx = width * 0.68;
  const sparkPos0 = useDerivedValue(() => sparkCx + sparkAngles[0].dx * sparkRadius.value);
  const sparkPy0 = useDerivedValue(() => slashY.value + sparkAngles[0].dy * sparkRadius.value);
  const sparkPos1 = useDerivedValue(() => sparkCx + sparkAngles[1].dx * sparkRadius.value);
  const sparkPy1 = useDerivedValue(() => slashY.value + sparkAngles[1].dy * sparkRadius.value);
  const sparkPos2 = useDerivedValue(() => sparkCx + sparkAngles[2].dx * sparkRadius.value);
  const sparkPy2 = useDerivedValue(() => slashY.value + sparkAngles[2].dy * sparkRadius.value);
  const sparkPos3 = useDerivedValue(() => sparkCx + sparkAngles[3].dx * sparkRadius.value);
  const sparkPy3 = useDerivedValue(() => slashY.value + sparkAngles[3].dy * sparkRadius.value);
  const sparkPos4 = useDerivedValue(() => sparkCx + sparkAngles[4].dx * sparkRadius.value);
  const sparkPy4 = useDerivedValue(() => slashY.value + sparkAngles[4].dy * sparkRadius.value);
  const sparkPos5 = useDerivedValue(() => sparkCx + sparkAngles[5].dx * sparkRadius.value);
  const sparkPy5 = useDerivedValue(() => slashY.value + sparkAngles[5].dy * sparkRadius.value);
  const sparkPos6 = useDerivedValue(() => sparkCx + sparkAngles[6].dx * sparkRadius.value);
  const sparkPy6 = useDerivedValue(() => slashY.value + sparkAngles[6].dy * sparkRadius.value);
  const sparkPos7 = useDerivedValue(() => sparkCx + sparkAngles[7].dx * sparkRadius.value);
  const sparkPy7 = useDerivedValue(() => slashY.value + sparkAngles[7].dy * sparkRadius.value);
  const sparkPos8 = useDerivedValue(() => sparkCx + sparkAngles[8].dx * sparkRadius.value);
  const sparkPy8 = useDerivedValue(() => slashY.value + sparkAngles[8].dy * sparkRadius.value);
  const sparkPos9 = useDerivedValue(() => sparkCx + sparkAngles[9].dx * sparkRadius.value);
  const sparkPy9 = useDerivedValue(() => slashY.value + sparkAngles[9].dy * sparkRadius.value);
  const sparkPos10 = useDerivedValue(() => sparkCx + sparkAngles[10].dx * sparkRadius.value);
  const sparkPy10 = useDerivedValue(() => slashY.value + sparkAngles[10].dy * sparkRadius.value);
  const sparkPos11 = useDerivedValue(() => sparkCx + sparkAngles[11].dx * sparkRadius.value);
  const sparkPy11 = useDerivedValue(() => slashY.value + sparkAngles[11].dy * sparkRadius.value);

  const stampAnimStyle = useAnimatedStyle(() => ({
    opacity: stampOpacity.value,
    transform: [
      { scale: stampScale.value },
      { rotate: `${stampRotate.value}deg` },
    ],
  }));

  if (isReduced) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill}>
        {/* 2-frame impact flashes */}
        <Rect x={0} y={0} width={width} height={height} color="#2B3FCB" opacity={cobaltOpacity} />
        <Rect x={0} y={0} width={width} height={height} color="#B4265A" opacity={roseOpacity} />

        {/* Directional Tab Smear-Wipe */}
        <Rect
          x={wipeX}
          y={0}
          width={width * 0.48}
          height={height}
          color="#2B3FCB"
          opacity={wipeOpacity}
        />

        {/* Diagonal Cel-Ink Slash */}
        <Group transform={slashTransform} opacity={slashProgress}>
          <Line
            p1={vec(width * 0.08, 12)}
            p2={vec(width * 0.92, -28)}
            color="#2B3FCB"
            strokeWidth={7}
            strokeCap="round"
          />
          <Line
            p1={vec(width * 0.16, 10)}
            p2={vec(width * 0.86, -24)}
            color="#FFFFFF"
            strokeWidth={2.5}
            strokeCap="round"
          />
        </Group>

        {/* Truly Flying Radial Ink Sparks */}
        <Group opacity={sparkOpacity}>
          <Circle cx={sparkPos0} cy={sparkPy0} r={sparkAngles[0].r} color={sparkAngles[0].color} />
          <Circle cx={sparkPos1} cy={sparkPy1} r={sparkAngles[1].r} color={sparkAngles[1].color} />
          <Circle cx={sparkPos2} cy={sparkPy2} r={sparkAngles[2].r} color={sparkAngles[2].color} />
          <Circle cx={sparkPos3} cy={sparkPy3} r={sparkAngles[3].r} color={sparkAngles[3].color} />
          <Circle cx={sparkPos4} cy={sparkPy4} r={sparkAngles[4].r} color={sparkAngles[4].color} />
          <Circle cx={sparkPos5} cy={sparkPy5} r={sparkAngles[5].r} color={sparkAngles[5].color} />
          <Circle cx={sparkPos6} cy={sparkPy6} r={sparkAngles[6].r} color={sparkAngles[6].color} />
          <Circle cx={sparkPos7} cy={sparkPy7} r={sparkAngles[7].r} color={sparkAngles[7].color} />
          <Circle cx={sparkPos8} cy={sparkPy8} r={sparkAngles[8].r} color={sparkAngles[8].color} />
          <Circle cx={sparkPos9} cy={sparkPy9} r={sparkAngles[9].r} color={sparkAngles[9].color} />
          <Circle cx={sparkPos10} cy={sparkPy10} r={sparkAngles[10].r} color={sparkAngles[10].color} />
          <Circle cx={sparkPos11} cy={sparkPy11} r={sparkAngles[11].r} color={sparkAngles[11].color} />
        </Group>

        {/* True Scaling Radial Shuchusen Speedlines */}
        <Group origin={vec(cx, cy)} transform={speedlineTransform} opacity={speedRoseOpacity}>
          {speedlines.map((ln, idx) => (
            <Line
              key={`r_${idx}`}
              p1={ln.p1}
              p2={ln.p2}
              color="#B4265A"
              strokeWidth={idx % 3 === 0 ? 3 : 1.4}
            />
          ))}
        </Group>
        <Group origin={vec(cx, cy)} transform={speedlineTransform} opacity={speedCobaltOpacity}>
          {speedlines.map((ln, idx) => (
            <Line
              key={`c_${idx}`}
              p1={ln.p1}
              p2={ln.p2}
              color="#2B3FCB"
              strokeWidth={idx % 3 === 0 ? 3 : 1.4}
            />
          ))}
        </Group>
      </Canvas>

      {stampBanner ? (
        <Animated.View style={[styles.stampWrap, stampAnimStyle]} pointerEvents="none">
          <View style={[styles.stampBox, { backgroundColor: stampBanner.bg }]}>
            <Text style={styles.stampText}>{stampBanner.text}</Text>
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stampWrap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stampBox: {
    borderWidth: 3,
    borderColor: '#FFFFFF',
    paddingHorizontal: 28,
    paddingVertical: 14,
  },
  stampText: {
    fontFamily: ANEK_FONTS.condensedBold,
    fontSize: 34,
    letterSpacing: 1.5,
    color: '#FFFFFF',
  },
});
