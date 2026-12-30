import React, { useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { triggerHaptic } from '../../core/native/haptics';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const CHECK_LEN = 26;

/**
 * 60/120fps pure-SVG hand-brushed ink square checkbox (ZERO rounded SaaS checkbox, ZERO Skia GPU canvas).
 * Animates a tactile brush-stroke checkmark draw + crisp spring pop on toggle.
 * Touch target is strictly 48x48dp (or larger via hitSlop).
 */
export const MangaHandTick = React.memo(function MangaHandTick({
  checked,
  partial = false,
  tone = 'action',
  size = 24,
  accessibilityLabel,
  onPress,
}: {
  checked: boolean;
  partial?: boolean;
  tone?: 'action' | 'now';
  size?: number;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const t = useTokens();
  const sysReduced = useReducedMotion();
  const reducedPref = useSakugaStore((s) => s.reducedMotion);
  const sakugaEnabled = useSakugaStore((s) => s.sakugaEnabled);
  const reduced = Boolean(sysReduced || reducedPref || !sakugaEnabled);

  const scale = useSharedValue(1);
  const drawProgress = useSharedValue(checked ? 1 : 0);
  const prevCheckedRef = useRef(checked);

  useEffect(() => {
    if (prevCheckedRef.current === checked) {
      drawProgress.value = checked ? 1 : 0;
      return;
    }
    prevCheckedRef.current = checked;
    if (reduced) {
      scale.value = 1;
      drawProgress.value = checked ? 1 : 0;
      return;
    }
    if (checked) {
      scale.value = withSequence(
        withTiming(0.8, { duration: 55 }),
        withSpring(1, { damping: 12, stiffness: 390, mass: 0.55 }),
      );
      drawProgress.value = 0;
      drawProgress.value = withTiming(1, {
        duration: 180,
        easing: Easing.out(Easing.cubic),
      });
    } else {
      scale.value = withSequence(
        withTiming(0.9, { duration: 45 }),
        withSpring(1, { damping: 18, stiffness: 320, mass: 0.5 }),
      );
      drawProgress.value = withTiming(0, { duration: 90 });
    }
  }, [checked, reduced, scale, drawProgress]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const checkAnimatedProps = useAnimatedProps(() => ({
    strokeDashoffset: CHECK_LEN * (1 - drawProgress.value),
  }));

  const accentFill = tone === 'now' ? t.nowFill : t.actionFill;
  const accentText = tone === 'now' ? t.nowText : t.actionText;
  const isPartial = partial && !checked;
  const strokeColor = checked ? accentFill : isPartial ? accentText : t.controlOutline;
  const svgSize = size + 6;

  const { framePath, checkPath, partialSlashPath } = useMemo(() => {
    const pad = 4;
    const w = svgSize - pad * 2;
    const h = svgSize - pad * 2;
    // Authentic hand-inked square brush box (tiny natural wobble, zero SaaS rounding!)
    const fp = [
      `M ${(pad + 0.4).toFixed(1)} ${(pad + 0.7).toFixed(1)}`,
      `C ${(pad + w * 0.35).toFixed(1)} ${(pad - 0.5).toFixed(1)}, ${(pad + w * 0.7).toFixed(1)} ${(pad + 0.2).toFixed(1)}, ${(pad + w - 0.3).toFixed(1)} ${(pad + 0.6).toFixed(1)}`,
      `C ${(pad + w + 0.6).toFixed(1)} ${(pad + h * 0.35).toFixed(1)}, ${(pad + w - 0.2).toFixed(1)} ${(pad + h * 0.72).toFixed(1)}, ${(pad + w - 0.6).toFixed(1)} ${(pad + h - 0.3).toFixed(1)}`,
      `C ${(pad + w * 0.68).toFixed(1)} ${(pad + h + 0.4).toFixed(1)}, ${(pad + w * 0.3).toFixed(1)} ${(pad + h - 0.2).toFixed(1)}, ${(pad + 0.6).toFixed(1)} ${(pad + h - 0.6).toFixed(1)}`,
      `C ${(pad - 0.4).toFixed(1)} ${(pad + h * 0.66).toFixed(1)}, ${(pad + 0.1).toFixed(1)} ${(pad + h * 0.3).toFixed(1)}, ${(pad + 0.4).toFixed(1)} ${(pad + 0.7).toFixed(1)}`,
      'Z',
    ].join(' ');

    const cp = `M ${(pad + w * 0.14).toFixed(1)} ${(pad + h * 0.52).toFixed(1)} L ${(pad + w * 0.41).toFixed(1)} ${(pad + h * 0.80).toFixed(1)} L ${(pad + w * 1.06).toFixed(1)} ${(pad + h * 0.04).toFixed(1)}`;
    const ps = `M ${(pad + w * 0.20).toFixed(1)} ${(pad + h * 0.80).toFixed(1)} L ${(pad + w * 0.80).toFixed(1)} ${(pad + h * 0.20).toFixed(1)}`;
    return { framePath: fp, checkPath: cp, partialSlashPath: ps };
  }, [svgSize]);

  return (
    <Pressable
      onPress={() => {
        triggerHaptic(checked ? 'light' : 'medium');
        onPress();
      }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: checked ? true : isPartial ? 'mixed' : false }}
      accessibilityLabel={accessibilityLabel}
      hitSlop={6}
      style={({ pressed }) => [styles.hit, { opacity: pressed ? 0.75 : 1 }]}
    >
      <Animated.View style={[styles.center, { width: svgSize, height: svgSize }, animStyle]}>
        <Svg width={svgSize} height={svgSize} viewBox={`0 0 ${svgSize} ${svgSize}`}>
          {isPartial ? <Path d={framePath} fill={t.accentSoft} /> : null}
          <Path
            d={framePath}
            fill="none"
            stroke={strokeColor}
            strokeWidth={checked ? 1.8 : isPartial ? 1.9 : 1.55}
            strokeLinejoin="round"
            opacity={checked ? 0.82 : 0.85}
          />
          {isPartial ? (
            <Path
              d={partialSlashPath}
              fill="none"
              stroke={accentText}
              strokeWidth={2.4}
              strokeLinecap="round"
            />
          ) : null}
          {checked ? (
            <AnimatedPath
              d={checkPath}
              fill="none"
              stroke={accentFill}
              strokeWidth={2.9}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={CHECK_LEN}
              animatedProps={checkAnimatedProps}
            />
          ) : null}
        </Svg>
      </Animated.View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  hit: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
