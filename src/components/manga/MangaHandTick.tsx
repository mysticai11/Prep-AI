import React, { useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, {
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

/**
 * 60/120fps pure-SVG hand-drawn ink check circle (ZERO Skia GPU canvases per row!).
 * Animates a crisp Reanimated micro-pop on toggle so even 100+ syllabus items feel instantaneous.
 * Touch target is strictly 48x48dp (or 52x52dp via hitSlop).
 */
export const MangaHandTick = React.memo(function MangaHandTick({
  checked,
  partial = false,
  tone = 'action',
  size = 26,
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
  const prevCheckedRef = useRef(checked);

  useEffect(() => {
    if (prevCheckedRef.current === checked) return;
    prevCheckedRef.current = checked;
    if (reduced) {
      scale.value = 1;
      return;
    }
    if (checked) {
      scale.value = withSequence(
        withTiming(0.84, { duration: 55 }),
        withSpring(1, { damping: 14, stiffness: 360, mass: 0.55 }),
      );
    } else {
      scale.value = withSequence(
        withTiming(0.92, { duration: 45 }),
        withSpring(1, { damping: 18, stiffness: 320, mass: 0.5 }),
      );
    }
  }, [checked, reduced, scale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const accentFill = tone === 'now' ? t.nowFill : t.actionFill;
  const accentText = tone === 'now' ? t.nowText : t.actionText;
  const isPartial = partial && !checked;
  const ringColor = checked ? accentFill : isPartial ? accentText : t.controlOutline;
  const svgSize = size + 6;

  const { circlePath, checkPath, partialSlashPath } = useMemo(() => {
    const cx = svgSize / 2;
    const cy = svgSize / 2;
    const r = size / 2 - 2;
    const circle = `M ${(cx - r * 0.94).toFixed(1)} ${(cy + r * 0.06).toFixed(1)} C ${(cx - r * 1.02).toFixed(1)} ${(cy - r * 0.76).toFixed(1)}, ${(cx - r * 0.24).toFixed(1)} ${(cy - r * 1.02).toFixed(1)}, ${(cx + r * 0.22).toFixed(1)} ${(cy - r * 0.95).toFixed(1)} C ${(cx + r * 0.86).toFixed(1)} ${(cy - r * 0.82).toFixed(1)}, ${(cx + r * 1.03).toFixed(1)} ${(cy - r * 0.06).toFixed(1)}, ${(cx + r * 0.93).toFixed(1)} ${(cy + r * 0.30).toFixed(1)} C ${(cx + r * 0.79).toFixed(1)} ${(cy + r * 0.95).toFixed(1)}, ${(cx + r * 0.02).toFixed(1)} ${(cy + r * 1.02).toFixed(1)}, ${(cx - r * 0.35).toFixed(1)} ${(cy + r * 0.92).toFixed(1)} C ${(cx - r * 0.85).toFixed(1)} ${(cy + r * 0.75).toFixed(1)}, ${(cx - r * 0.91).toFixed(1)} ${(cy + r * 0.33).toFixed(1)}, ${(cx - r * 0.94).toFixed(1)} ${(cy + r * 0.06).toFixed(1)} Z`;

    const check = `M ${(cx - r * 0.42).toFixed(1)} ${(cy + r * 0.04).toFixed(1)} L ${(cx - r * 0.12).toFixed(1)} ${(cy + r * 0.38).toFixed(1)} L ${(cx + r * 0.52).toFixed(1)} ${(cy - r * 0.38).toFixed(1)}`;
    const ps = `M ${(cx - r * 0.44).toFixed(1)} ${(cy + r * 0.42).toFixed(1)} L ${(cx + r * 0.44).toFixed(1)} ${(cy - r * 0.42).toFixed(1)}`;
    return { circlePath: circle, checkPath: check, partialSlashPath: ps };
  }, [svgSize, size]);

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
      style={({ pressed }) => [styles.hit, { opacity: pressed ? 0.78 : 1 }]}
    >
      <Animated.View style={[styles.center, { width: svgSize, height: svgSize }, animStyle]}>
        <Svg width={svgSize} height={svgSize} viewBox={`0 0 ${svgSize} ${svgSize}`}>
          {checked ? <Path d={circlePath} fill={accentFill} /> : null}
          {isPartial ? <Path d={circlePath} fill={t.accentSoft} /> : null}
          <Path
            d={circlePath}
            fill="none"
            stroke={ringColor}
            strokeWidth={checked ? 1.8 : isPartial ? 1.9 : 1.7}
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
            <Path
              d={checkPath}
              fill="none"
              stroke={t.onFill}
              strokeWidth={2.6}
              strokeLinecap="round"
              strokeLinejoin="round"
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
