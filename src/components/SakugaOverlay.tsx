import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Canvas, Group, Line, vec } from '@shopify/react-native-skia';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { MangaHalftoneBand } from './manga/MangaPrimitives';
import { useSakugaStore } from '../stores/useSakugaStore';
import { useTokens } from '../theme/ThemeProvider';
import { FONTS, MOTION, RADIUS } from '../theme/tokens';

const SPEEDLINE_COUNT = 28;

/**
 * Global full-screen cel-ink overlay reserved strictly for DAY_CLEARED & MOCK_SUBMIT hanko chops.
 * Upgraded v7: double-bordered Japanese hanko seal + Skia halftone band + 3-frame cel speedlines.
 */
export function SakugaOverlay() {
  const t = useTokens();
  const { width, height } = useWindowDimensions();
  const lastEvent = useSakugaStore((s) => s.lastEvent);
  const sakugaEnabled = useSakugaStore((s) => s.sakugaEnabled);
  const reducedMotion = useSakugaStore((s) => s.reducedMotion);
  const zenDimActive = useSakugaStore((s) => s.zenDimActive);

  const [sysReduced, setSysReduced] = useState(false);
  const [chopState, setChopState] = useState<{
    text: string;
    color: string;
    speedFrame: 0 | 1 | 2 | -1;
  } | null>(null);

  const lastConsumedNonceRef = useRef<number>(0);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setSysReduced)
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setSysReduced);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) clearTimeout(id);
      timersRef.current = [];
    };
  }, []);

  const isSuppressed = !sakugaEnabled || reducedMotion || sysReduced || zenDimActive;

  const stampOpacity = useSharedValue(0);
  const stampScale = useSharedValue(1.4);

  useEffect(() => {
    if (!lastEvent || isSuppressed) return;
    if (lastEvent.nonce === lastConsumedNonceRef.current) return;
    if (lastEvent.kind !== 'DAY_CLEARED' && lastEvent.kind !== 'MOCK_SUBMIT') return;
    lastConsumedNonceRef.current = lastEvent.nonce;

    const schedule = (fn: () => void, ms: number) => {
      const id = setTimeout(fn, ms);
      timersRef.current.push(id);
    };

    const label =
      lastEvent.kind === 'DAY_CLEARED'
        ? `DAY ${lastEvent.dayNumber} CLEARED`
        : 'MOCK LOGGED';
    const color = lastEvent.kind === 'DAY_CLEARED' ? t.actionFill : t.nowFill;

    setChopState({ text: label, color, speedFrame: 0 });
    stampScale.value = 1.4;
    stampOpacity.value = withSequence(
      withTiming(1, { duration: 40 }),
      withTiming(1, { duration: MOTION.chopInMs + MOTION.chopHoldMs }),
      withTiming(0, { duration: 120 }),
    );
    stampScale.value = withSequence(
      withTiming(0.95, { duration: 105, easing: Easing.out(Easing.quad) }),
      withTiming(1.0, { duration: 70, easing: Easing.out(Easing.quad) }),
    );

    schedule(() => setChopState({ text: label, color, speedFrame: 1 }), MOTION.twosMs);
    schedule(() => setChopState({ text: label, color, speedFrame: 2 }), MOTION.twosMs * 2);
    schedule(() => setChopState({ text: label, color, speedFrame: -1 }), MOTION.twosMs * 3);
    schedule(() => setChopState(null), MOTION.chopInMs + MOTION.chopHoldMs + 180);
  }, [lastEvent, isSuppressed, stampOpacity, stampScale, t.actionFill, t.nowFill]);

  const cx = width / 2;
  const cy = height / 2;
  const edgeSpeedlines = useMemo(() => {
    const outerR = Math.hypot(width, height) * 0.64;
    const innerR = Math.min(width, height) * 0.34;
    return Array.from({ length: SPEEDLINE_COUNT }, (_, i) => {
      const ang = (i / SPEEDLINE_COUNT) * Math.PI * 2;
      const jitter = (i % 3) * 0.035;
      return {
        p1: vec(cx + Math.cos(ang + jitter) * innerR, cy + Math.sin(ang + jitter) * innerR),
        p2: vec(cx + Math.cos(ang + jitter) * outerR, cy + Math.sin(ang + jitter) * outerR),
        w: i % 3 === 0 ? 3.8 : i % 2 === 0 ? 2.4 : 1.4,
      };
    });
  }, [width, height, cx, cy]);

  const stampAnimStyle = useAnimatedStyle(() => ({
    opacity: stampOpacity.value,
    transform: [{ rotate: '-5deg' }, { scale: stampScale.value }],
  }));

  if (isSuppressed || !chopState) return null;

  return (
    <View style={styles.overlay} pointerEvents="none">
      <Canvas style={styles.overlay}>
        {chopState.speedFrame >= 0 ? (
          <Group
            origin={vec(cx, cy)}
            transform={[{ rotate: chopState.speedFrame * 0.055 }]}
          >
            {edgeSpeedlines.map((ln, idx) =>
              (idx + chopState.speedFrame) % 2 === 0 ? (
                <Line
                  key={`e_${idx}`}
                  p1={ln.p1}
                  p2={ln.p2}
                  color={chopState.color}
                  strokeWidth={ln.w}
                />
              ) : null,
            )}
          </Group>
        ) : null}
      </Canvas>

      <View style={styles.stampCenter} pointerEvents="none">
        <Animated.View
          style={[
            styles.stampOuter,
            { backgroundColor: chopState.color, borderColor: t.onFill },
            stampAnimStyle,
          ]}
        >
          <View style={[styles.stampInner, { borderColor: t.onFill }]}>
            <Text style={[styles.stampEyebrow, { color: t.onFill, opacity: 0.88 }]}>KUON · SEALED</Text>
            <Text style={[styles.stampText, { color: t.onFill }]}>{chopState.text}</Text>
            <MangaHalftoneBand
              color={t.onFill}
              height={10}
              rows={2}
              pitch={8}
              maxRadius={1.8}
              opacity={0.35}
              style={styles.stampTone}
            />
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  stampCenter: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stampOuter: {
    borderWidth: 3,
    borderRadius: RADIUS.control,
    padding: 4,
  },
  stampInner: {
    borderWidth: 1.5,
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 6,
    alignItems: 'center',
    minWidth: 220,
  },
  stampEyebrow: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    letterSpacing: 1.8,
    marginBottom: 2,
  },
  stampText: {
    fontFamily: FONTS.condensed,
    fontSize: 34,
    letterSpacing: 1.8,
  },
  stampTone: {
    marginTop: 4,
  },
});
