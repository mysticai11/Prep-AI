import React, { useEffect, useRef } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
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
import { FONTS, GRID } from '../../theme/tokens';

/**
 * Wraps any screen in Kuon's tactile bound-book paper surface with a soft, warm
 * left spine crease (3 subtle translucent ink bands, zero elevation/blur).
 */
export function BoundBookShell({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTokens();
  const spineBase = t.isDark ? 'rgba(0,0,0,0.44)' : 'rgba(30,22,14,0.08)';
  const spineMid = t.isDark ? 'rgba(0,0,0,0.18)' : 'rgba(30,22,14,0.035)';
  const spineEdge = t.isDark ? 'rgba(255,255,255,0.025)' : 'rgba(30,22,14,0.01)';

  return (
    <View style={[styles.shell, { backgroundColor: t.bg }, style]}>
      {children}
      <View pointerEvents="none" style={styles.spineOverlay}>
        <View style={[styles.spineBand1, { backgroundColor: spineBase }]} />
        <View style={[styles.spineBand2, { backgroundColor: spineMid }]} />
        <View style={[styles.spineBand3, { backgroundColor: spineEdge }]} />
      </View>
    </View>
  );
}

/**
 * Renders single-line text with an irregular hand-inked SVG calligraphy brush
 * slash when `slashed === true`. For multi-line titles, prefer native `line-through`.
 */
export function CelInkSlashText({
  children,
  slashed,
  color,
  slashColor,
  style,
  numberOfLines,
}: {
  children: React.ReactNode;
  slashed: boolean;
  color: string;
  slashColor: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  return (
    <View style={styles.slashWrap}>
      <Text style={[style, { color }]} numberOfLines={numberOfLines}>
        {children}
      </Text>
      {slashed ? (
        <View pointerEvents="none" style={styles.slashSvgWrap}>
          <Svg width="100%" height={12} viewBox="0 0 220 12" preserveAspectRatio="none">
            <Path
              d="M1 7.4C34 4.8 78 6.4 118 5.2C156 4.0 190 5.7 219 4.5"
              stroke={slashColor}
              strokeWidth={2.4}
              strokeLinecap="round"
            />
            <Path
              d="M6 8.3C50 6.9 112 7.2 169 6.0C190 5.6 206 6.4 215 5.9"
              stroke={slashColor}
              strokeWidth={1.1}
              strokeLinecap="round"
              opacity={0.5}
            />
          </Svg>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Bold editorial manga section rule header on open paper.
 */
export function BoundSectionRule({
  label,
  right,
  style,
}: {
  label: string;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTokens();
  return (
    <View
      style={[
        styles.sectionRule,
        { borderBottomColor: t.fg },
        style,
      ]}
    >
      <Text style={[styles.sectionLabel, { color: t.fg }]}>{label}</Text>
      {right ? <View>{right}</View> : null}
    </View>
  );
}

/**
 * Quiet Japanese editorial brand mark (`久遠` = Kuon) for headers.
 */
export function VerticalKuonSeal({ color, size = 11 }: { color?: string; size?: number }) {
  const t = useTokens();
  const c = color ?? t.inkMuted;
  return (
    <View style={[styles.kuonSeal, { borderColor: t.hairline }]}>
      <Text style={[styles.kuonSealTxt, { color: c, fontSize: size, lineHeight: size + 2 }]}>久</Text>
      <Text style={[styles.kuonSealTxt, { color: c, fontSize: size, lineHeight: size + 2 }]}>遠</Text>
    </View>
  );
}

/**
 * Mechanical stepping counter for lecture/class numbers with Reanimated vertical pop.
 */
export function SteppingCounter({
  value,
  style,
  color,
}: {
  value: number | string;
  style?: StyleProp<TextStyle>;
  color: string;
}) {
  const sysReduced = useReducedMotion();
  const sakugaEnabled = useSakugaStore((s) => s.sakugaEnabled);
  const reduced = Boolean(sysReduced || !sakugaEnabled);
  const prevRef = useRef(value);
  const ty = useSharedValue(0);
  const sc = useSharedValue(1);

  useEffect(() => {
    if (prevRef.current === value) return;
    prevRef.current = value;
    if (reduced) return;
    ty.value = 9;
    sc.value = 0.88;
    ty.value = withSpring(0, { damping: 14, stiffness: 320 });
    sc.value = withSequence(
      withTiming(1.12, { duration: 90 }),
      withSpring(1, { damping: 14, stiffness: 300 }),
    );
  }, [value, reduced, ty, sc]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: ty.value }, { scale: sc.value }],
  }));

  return (
    <Animated.Text style={[style, { color }, animStyle]}>
      {value}
    </Animated.Text>
  );
}

/**
 * Tactile anime spring-press wrapper for ink buttons & rows.
 */
export function AnimeInkPressable({
  children,
  style,
  scaleTo = 0.965,
  ...rest
}: PressableProps & {
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  children: React.ReactNode;
}) {
  const sysReduced = useReducedMotion();
  const sakugaEnabled = useSakugaStore((s) => s.sakugaEnabled);
  const reduced = Boolean(sysReduced || !sakugaEnabled);
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      {...rest}
      onPressIn={(e) => {
        if (!reduced) scale.value = withTiming(scaleTo, { duration: 60 });
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (!reduced) scale.value = withSpring(1, { damping: 14, stiffness: 360 });
        rest.onPressOut?.(e);
      }}
    >
      <Animated.View style={[style, animStyle]}>{children}</Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    position: 'relative',
  },
  spineOverlay: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 10,
    flexDirection: 'row',
    zIndex: 10,
  },
  spineBand1: { width: 3 },
  spineBand2: { width: 4 },
  spineBand3: { width: 3 },
  slashWrap: {
    position: 'relative',
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  slashSvgWrap: {
    position: 'absolute',
    left: -3,
    right: -3,
    top: '50%',
    marginTop: -6,
    height: 12,
  },
  sectionRule: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: GRID.outerMargin,
    paddingTop: 14,
    paddingBottom: 6,
    borderBottomWidth: 2,
  },
  sectionLabel: {
    fontFamily: FONTS.condensed,
    fontSize: 15,
    letterSpacing: 1.0,
    textTransform: 'uppercase',
  },
  kuonSeal: {
    borderWidth: 1,
    paddingHorizontal: 4,
    paddingVertical: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kuonSealTxt: {
    fontWeight: '700',
    includeFontPadding: false,
  },
});
