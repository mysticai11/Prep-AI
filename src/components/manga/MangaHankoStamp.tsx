import React, { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';

/**
 * Crisp double-bordered Japanese Hanko ink seal:
 * - Her mode (`variant === 'her'`): 5-petal Rose blossom seal (花)
 * - His mode (`variant === 'his'`): Vermilion/Cobalt `済` ("done") chop seal
 * Pure lightweight react-native-svg (ZERO Skia GPU canvas overhead) with optional physical stamp slam!
 */
export const MangaHankoStamp = React.memo(function MangaHankoStamp({
  size = 24,
  color,
  cutoutColor,
  variant = 'her',
  animateSlam = false,
  slamKey,
  accessibilityLabel = 'Completed stamp',
}: {
  size?: number;
  color?: string;
  cutoutColor?: string;
  variant?: 'his' | 'her';
  animateSlam?: boolean;
  slamKey?: string | number;
  accessibilityLabel?: string;
}) {
  const t = useTokens();
  const sysReduced = useReducedMotion();
  const reducedPref = useSakugaStore((s) => s.reducedMotion);
  const sakugaEnabled = useSakugaStore((s) => s.sakugaEnabled);
  const reduced = Boolean(sysReduced || reducedPref || !sakugaEnabled);

  const ink = color ?? (variant === 'his' ? t.actionFill : t.nowFill);
  const scale = useSharedValue(animateSlam && !reduced ? 1.7 : 1);
  const rotateDeg = useSharedValue(animateSlam && !reduced ? -16 : -8);
  const opacity = useSharedValue(animateSlam && !reduced ? 0.2 : 0.96);

  useEffect(() => {
    if (!animateSlam || reduced) {
      scale.value = 1;
      rotateDeg.value = -8;
      opacity.value = 0.96;
      return;
    }
    scale.value = 1.72;
    rotateDeg.value = -16;
    opacity.value = 0.25;
    scale.value = withSequence(
      withTiming(0.92, { duration: 120 }),
      withSpring(1, { damping: 11, stiffness: 280, mass: 0.6 }),
    );
    rotateDeg.value = withSpring(-8, { damping: 12, stiffness: 260 });
    opacity.value = withTiming(0.96, { duration: 110 });
  }, [animateSlam, slamKey, reduced, scale, rotateDeg, opacity]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }, { rotate: `${rotateDeg.value}deg` }],
  }));

  const { petalPaths, center } = useMemo(() => {
    const cx = size / 2;
    const cy = size / 2;
    const dist = size * 0.165;
    const rx = size * 0.115;
    const ry = size * 0.165;
    const paths: string[] = [];

    for (let i = 0; i < 5; i += 1) {
      const ang = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      const px = cx + Math.cos(ang) * dist;
      const py = cy + Math.sin(ang) * dist;
      const cosA = Math.cos(ang + Math.PI / 2);
      const sinA = Math.sin(ang + Math.PI / 2);
      const dx = -sinA * ry;
      const dy = cosA * ry;
      const wx = cosA * rx;
      const wy = sinA * rx;
      const p = [
        `M ${(px + dx * 0.95).toFixed(2)} ${(py + dy * 0.95).toFixed(2)}`,
        `Q ${(px + wx * 1.15).toFixed(2)} ${(py + wy * 1.15).toFixed(2)}, ${(px - dx * 0.75).toFixed(2)} ${(py - dy * 0.75).toFixed(2)}`,
        `Q ${(px - wx * 1.15).toFixed(2)} ${(py - wy * 1.15).toFixed(2)}, ${(px + dx * 0.95).toFixed(2)} ${(py + dy * 0.95).toFixed(2)}`,
        'Z',
      ].join(' ');
      paths.push(p);
    }
    return { petalPaths: paths, center: { cx, cy } };
  }, [size]);

  return (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[styles.wrap, { width: size, height: size }, animStyle]}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Rect
          x={1}
          y={1}
          width={size - 2}
          height={size - 2}
          fill="none"
          stroke={ink}
          strokeWidth={Math.max(1.4, size * 0.065)}
        />
        <Rect
          x={3.2}
          y={3.2}
          width={size - 6.4}
          height={size - 6.4}
          fill="none"
          stroke={ink}
          strokeWidth={0.75}
          opacity={0.72}
        />
        {variant === 'her' ? (
          <>
            {petalPaths.map((d, idx) => (
              <Path key={idx} d={d} fill={ink} />
            ))}
            {cutoutColor ? (
              <Circle cx={center.cx} cy={center.cy} r={size * 0.055} fill={cutoutColor} />
            ) : null}
          </>
        ) : null}
      </Svg>
      {variant === 'his' ? (
        <Text
          allowFontScaling={false}
          style={[
            styles.kanji,
            {
              color: ink,
              fontSize: Math.round(size * 0.48),
              lineHeight: Math.round(size * 0.54),
            },
          ]}
        >
          済
        </Text>
      ) : null}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  kanji: {
    position: 'absolute',
    fontWeight: '700',
    includeFontPadding: false,
  },
});
