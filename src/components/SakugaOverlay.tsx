import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Canvas, Group, Line, Oval, vec } from '@shopify/react-native-skia';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { MangaHalftoneBand } from './manga/MangaPrimitives';
import { useSakugaStore, type SakugaVariant } from '../stores/useSakugaStore';
import { useTokens } from '../theme/ThemeProvider';
import { FONTS, MOTION, RADIUS } from '../theme/tokens';

const SPEEDLINE_COUNT = 28;
const PETAL_COUNT = 24;
const SAKURA_PETAL_COLORS = ['#B4265A', '#E38AA7', '#F7C6D5'] as const;

interface ChopState {
  text: string;
  color: string;
  variant: SakugaVariant;
  frame: number;
}

/**
 * Global full-screen cel-ink overlay reserved strictly for DAY_CLEARED & MOCK_SUBMIT hanko chops.
 * - SHONEN variant: 3-frame cel speedlines + double-bordered hanko chop.
 * - SAKURA variant (Her Mode): soft falling Skia rose/blush petals + Rose double-bordered hanko chop.
 */
export function SakugaOverlay() {
  const t = useTokens();
  const { width, height } = useWindowDimensions();
  const lastEvent = useSakugaStore((s) => s.lastEvent);
  const sakugaEnabled = useSakugaStore((s) => s.sakugaEnabled);
  const reducedMotion = useSakugaStore((s) => s.reducedMotion);
  const zenDimActive = useSakugaStore((s) => s.zenDimActive);

  const [sysReduced, setSysReduced] = useState(false);
  const [chopState, setChopState] = useState<ChopState | null>(null);
  const [wipeDir, setWipeDir] = useState<1 | -1 | null>(null);

  const lastConsumedNonceRef = useRef<number>(0);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const wipeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wipeProgress = useSharedValue(0);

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
      if (wipeTimerRef.current) clearTimeout(wipeTimerRef.current);
    };
  }, []);

  const isSuppressed = !sakugaEnabled || reducedMotion || sysReduced || zenDimActive;

  const stampOpacity = useSharedValue(0);
  const stampScale = useSharedValue(1.4);

  useEffect(() => {
    if (!lastEvent || isSuppressed) return;
    if (lastEvent.nonce === lastConsumedNonceRef.current) return;

    if (lastEvent.kind === 'TAB_WIPE') {
      lastConsumedNonceRef.current = lastEvent.nonce;
      const dir: 1 | -1 = lastEvent.direction === -1 ? -1 : 1;
      setWipeDir(dir);
      wipeProgress.value = 0;
      wipeProgress.value = withTiming(1, { duration: 120, easing: Easing.out(Easing.cubic) });
      if (wipeTimerRef.current) clearTimeout(wipeTimerRef.current);
      wipeTimerRef.current = setTimeout(() => setWipeDir(null), 130);
      return;
    }

    if (lastEvent.kind !== 'DAY_CLEARED' && lastEvent.kind !== 'MOCK_SUBMIT') return;
    lastConsumedNonceRef.current = lastEvent.nonce;

    for (const id of timersRef.current) clearTimeout(id);
    timersRef.current = [];

    const schedule = (fn: () => void, ms: number) => {
      const id = setTimeout(fn, ms);
      timersRef.current.push(id);
    };

    const variant: SakugaVariant = lastEvent.variant === 'SAKURA' ? 'SAKURA' : 'SHONEN';
    const label =
      lastEvent.kind === 'DAY_CLEARED'
        ? lastEvent.label
          ? lastEvent.label
          : 'DAY CLEARED'
        : 'MOCK LOGGED';
    const color =
      variant === 'SAKURA'
        ? t.nowFill
        : lastEvent.kind === 'DAY_CLEARED'
          ? t.actionFill
          : t.nowFill;

    setChopState({ text: label, color, variant, frame: 0 });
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

    if (variant === 'SAKURA') {
      // Gentle falling petals stepping on twos across the chop hold duration
      const totalFrames = 14;
      for (let f = 1; f < totalFrames; f++) {
        schedule(
          () => setChopState({ text: label, color, variant, frame: f }),
          f * MOTION.twosMs,
        );
      }
      schedule(() => setChopState(null), MOTION.chopInMs + MOTION.chopHoldMs + 240);
    } else {
      schedule(() => setChopState({ text: label, color, variant, frame: 1 }), MOTION.twosMs);
      schedule(() => setChopState({ text: label, color, variant, frame: 2 }), MOTION.twosMs * 2);
      schedule(() => setChopState({ text: label, color, variant, frame: -1 }), MOTION.twosMs * 3);
      schedule(() => setChopState(null), MOTION.chopInMs + MOTION.chopHoldMs + 180);
    }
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

  const sakuraPetals = useMemo(() => {
    return Array.from({ length: PETAL_COUNT }, (_, i) => {
      const seed = (i * 73 + 19) % 100;
      return {
        startX: (seed / 100) * width,
        startY: -24 - ((i * 53) % Math.max(120, Math.round(height * 0.55))),
        speedY: 36 + (i % 5) * 14,
        driftAmp: 10 + (i % 4) * 6,
        phase: i * 0.85,
        rotStart: (i % 6) * 0.5,
        w: 9 + (i % 3) * 3,
        h: 15 + (i % 3) * 4,
        color: SAKURA_PETAL_COLORS[i % SAKURA_PETAL_COLORS.length],
      };
    });
  }, [width, height]);

  const stampAnimStyle = useAnimatedStyle(() => ({
    opacity: stampOpacity.value,
    transform: [{ rotate: '-5deg' }, { scale: stampScale.value }],
  }));

  const wipeLineStyle = useAnimatedStyle(() => {
    const startX = wipeDir === -1 ? width : 0;
    const endX = wipeDir === -1 ? 0 : width;
    return {
      transform: [{ translateX: startX + (endX - startX) * wipeProgress.value }],
      opacity: 1 - wipeProgress.value * 0.65,
    };
  });

  if (isSuppressed) return null;

  return (
    <View style={styles.overlay} pointerEvents="none">
      {wipeDir !== null ? (
        <Animated.View
          style={[
            styles.wipeCut,
            { backgroundColor: t.fg, height },
            wipeLineStyle,
          ]}
        />
      ) : null}

      {chopState ? (
        <>
          <View
            pointerEvents="none"
            style={[styles.overlay, { backgroundColor: t.scrim, opacity: 0.42 }]}
          />
          <Canvas style={styles.overlay}>
            {chopState.variant === 'SAKURA' ? (
              sakuraPetals.map((pt, idx) => {
                const x = pt.startX + Math.sin(chopState.frame * 0.45 + pt.phase) * pt.driftAmp;
                const y = pt.startY + chopState.frame * pt.speedY;
                const rot = pt.rotStart + chopState.frame * 0.14;
                return (
                  <Group
                    key={`p_${idx}`}
                    origin={vec(x + pt.w / 2, y + pt.h / 2)}
                    transform={[{ rotate: rot }]}
                  >
                    <Oval x={x} y={y} width={pt.w} height={pt.h} color={pt.color} />
                  </Group>
                );
              })
            ) : chopState.frame >= 0 ? (
              <Group
                origin={vec(cx, cy)}
                transform={[{ rotate: chopState.frame * 0.055 }]}
              >
                {edgeSpeedlines.map((ln, idx) =>
                  (idx + chopState.frame) % 2 === 0 ? (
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
                <Text style={[styles.stampEyebrow, { color: t.onFill, opacity: 0.88 }]}>
                  {chopState.variant === 'SAKURA' ? 'SEALED' : 'KUON · SEALED'}
                </Text>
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
        </>
      ) : null}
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
  wipeCut: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 3,
  },
});
