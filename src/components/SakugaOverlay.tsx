import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Canvas, Group, Line, Path, Rect, Skia, vec } from '@shopify/react-native-skia';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSakugaStore, type SakugaRect } from '../stores/useSakugaStore';
import { FONTS, MOTION, RADIUS } from '../theme/tokens';

const SPEEDLINE_COUNT = 24;

export function SakugaOverlay() {
  const { width, height } = useWindowDimensions();
  const lastEvent = useSakugaStore((s) => s.lastEvent);
  const sakugaEnabled = useSakugaStore((s) => s.sakugaEnabled);
  const reducedMotion = useSakugaStore((s) => s.reducedMotion);
  const zenDimActive = useSakugaStore((s) => s.zenDimActive);

  const [sysReduced, setSysReduced] = useState(false);

  // Discrete "on twos" (~83ms) visual states
  const [cutState, setCutState] = useState<{
    rect: SakugaRect;
    frame: 0 | 1 | 2;
  } | null>(null);
  const [chopState, setChopState] = useState<{
    text: string;
    color: string;
    speedFrame: 0 | 1 | 2 | -1;
  } | null>(null);
  const [flightText, setFlightText] = useState<string | null>(null);

  // Guard: never replay an event when Zen closes or dependencies re-run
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

  // Stamp animation values (-5deg, 1.35 -> 0.96 -> 1.00 in 180ms, hold 900ms)
  const stampOpacity = useSharedValue(0);
  const stampScale = useSharedValue(1.35);

  // Start numeral flight overlay (260ms)
  const flightX = useSharedValue(0);
  const flightY = useSharedValue(0);
  const flightScale = useSharedValue(1);
  const flightOpacity = useSharedValue(0);

  useEffect(() => {
    if (!lastEvent || isSuppressed) return;
    if (lastEvent.nonce === lastConsumedNonceRef.current) return;
    lastConsumedNonceRef.current = lastEvent.nonce;

    const schedule = (fn: () => void, ms: number) => {
      const id = setTimeout(fn, ms);
      timersRef.current.push(id);
    };

    if (lastEvent.kind === 'BLOCK_DONE') {
      const fallbackY = lastEvent.originY ?? height * 0.42;
      const rect: SakugaRect = lastEvent.rect ?? {
        x: 0,
        y: Math.max(0, fallbackY - 36),
        width,
        height: 72,
      };
      // On twos: 3 crisp discrete frames (0 -> 1 -> 2 -> clear)
      setCutState({ rect, frame: 0 });
      schedule(() => setCutState({ rect, frame: 1 }), MOTION.twosMs);
      schedule(() => setCutState({ rect, frame: 2 }), MOTION.twosMs * 2);
      schedule(() => setCutState(null), MOTION.twosMs * 3);
    } else if (lastEvent.kind === 'START_FLIGHT') {
      const startX = lastEvent.rect.x;
      const startY = lastEvent.rect.y;
      const targetX = width / 2 - 42;
      const targetY = height * 0.24;

      setFlightText(lastEvent.text);
      flightX.value = startX;
      flightY.value = startY;
      flightScale.value = 1;
      flightOpacity.value = 1;

      flightX.value = withTiming(targetX, {
        duration: MOTION.startFlightMs,
        easing: Easing.out(Easing.cubic),
      });
      flightY.value = withTiming(targetY, {
        duration: MOTION.startFlightMs,
        easing: Easing.out(Easing.cubic),
      });
      flightScale.value = withTiming(2.1, {
        duration: MOTION.startFlightMs,
        easing: Easing.out(Easing.cubic),
      });
      flightOpacity.value = withSequence(
        withTiming(1, { duration: MOTION.startFlightMs - 60 }),
        withTiming(0, { duration: 60 }),
      );
      schedule(() => setFlightText(null), MOTION.startFlightMs + 20);
    } else if (lastEvent.kind === 'DAY_CLEARED' || lastEvent.kind === 'MOCK_SUBMIT') {
      const label =
        lastEvent.kind === 'DAY_CLEARED'
          ? `DAY ${lastEvent.dayNumber} CLEARED`
          : 'MOCK LOGGED';
      const color = lastEvent.kind === 'DAY_CLEARED' ? '#2B3FCB' : '#B4265A';

      setChopState({ text: label, color, speedFrame: 0 });
      stampScale.value = 1.35;
      stampOpacity.value = withSequence(
        withTiming(1, { duration: 45 }),
        withTiming(1, { duration: MOTION.chopInMs + MOTION.chopHoldMs }),
        withTiming(0, { duration: 120 }),
      );
      stampScale.value = withSequence(
        withTiming(0.96, { duration: 110, easing: Easing.out(Easing.quad) }),
        withTiming(1.0, { duration: 70, easing: Easing.out(Easing.quad) }),
      );

      // Edge-only speedlines in 3 discrete redraws on twos
      schedule(() => setChopState({ text: label, color, speedFrame: 1 }), MOTION.twosMs);
      schedule(() => setChopState({ text: label, color, speedFrame: 2 }), MOTION.twosMs * 2);
      schedule(() => setChopState({ text: label, color, speedFrame: -1 }), MOTION.twosMs * 3);
      schedule(() => setChopState(null), MOTION.chopInMs + MOTION.chopHoldMs + 180);
    }
  }, [
    lastEvent,
    isSuppressed,
    width,
    height,
    flightX,
    flightY,
    flightScale,
    flightOpacity,
    stampOpacity,
    stampScale,
  ]);

  // Row-clipped tapered 2D cel-ink slash geometry for The Cut
  const cutPath = useMemo(() => {
    if (!cutState) return null;
    const { rect, frame } = cutState;
    const startX = rect.x + 8;
    const endX =
      frame === 0
        ? rect.x + rect.width * 0.62
        : rect.x + rect.width - 8;
    const startY = rect.y + rect.height * 0.66;
    const endY = rect.y + rect.height * 0.34;
    const halfThick = frame === 0 ? 5 : frame === 1 ? 6.5 : 2.5;
    const d = `M ${startX} ${startY - halfThick * 0.25} L ${endX} ${endY - halfThick} L ${endX} ${endY + halfThick * 0.45} L ${startX} ${startY + halfThick * 0.45} Z`;
    return Skia.Path.MakeFromSVGString(d);
  }, [cutState]);

  // Edge-only radial speedlines for The Chop (clear center box!)
  const cx = width / 2;
  const cy = height / 2;
  const edgeSpeedlines = useMemo(() => {
    const outerR = Math.hypot(width, height) * 0.62;
    const innerR = Math.min(width, height) * 0.38;
    return Array.from({ length: SPEEDLINE_COUNT }, (_, i) => {
      const ang = (i / SPEEDLINE_COUNT) * Math.PI * 2;
      const jitter = (i % 3) * 0.04;
      return {
        p1: vec(cx + Math.cos(ang + jitter) * innerR, cy + Math.sin(ang + jitter) * innerR),
        p2: vec(cx + Math.cos(ang + jitter) * outerR, cy + Math.sin(ang + jitter) * outerR),
        w: i % 2 === 0 ? 3.2 : 1.6,
      };
    });
  }, [width, height, cx, cy]);

  const stampAnimStyle = useAnimatedStyle(() => ({
    opacity: stampOpacity.value,
    transform: [{ rotate: '-5deg' }, { scale: stampScale.value }],
  }));

  const flightAnimStyle = useAnimatedStyle(() => ({
    opacity: flightOpacity.value,
    transform: [
      { translateX: flightX.value },
      { translateY: flightY.value },
      { scale: flightScale.value },
    ],
  }));

  if (isSuppressed || (!cutState && !chopState && !flightText)) return null;

  return (
    <View style={styles.overlay} pointerEvents="none">
      <Canvas style={styles.overlay}>
        {/* THE CUT: row-clipped tapered cel-ink slash */}
        {cutState && cutPath ? (
          <Group
            clip={{
              x: cutState.rect.x,
              y: cutState.rect.y,
              width: cutState.rect.width,
              height: cutState.rect.height,
            }}
          >
            <Rect
              x={cutState.rect.x}
              y={cutState.rect.y}
              width={cutState.rect.width}
              height={cutState.rect.height}
              color="#2B3FCB"
              opacity={cutState.frame === 0 ? 0.16 : cutState.frame === 1 ? 0.1 : 0.04}
            />
            <Path
              path={cutPath}
              color={cutState.frame === 1 ? '#FFFFFF' : '#2B3FCB'}
            />
          </Group>
        ) : null}

        {/* THE CHOP: edge-only speedlines in 3 discrete redraws */}
        {chopState && chopState.speedFrame >= 0 ? (
          <Group
            origin={vec(cx, cy)}
            transform={[{ rotate: chopState.speedFrame * 0.06 }]}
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

      {/* THE CHOP stamp (-5deg, 1.35 -> 0.96 -> 1.00, hold 900ms) */}
      {chopState ? (
        <View style={styles.stampCenter} pointerEvents="none">
          <Animated.View
            style={[
              styles.stampBox,
              { backgroundColor: chopState.color, borderColor: '#FFFFFF' },
              stampAnimStyle,
            ]}
          >
            <Text style={styles.stampText}>{chopState.text}</Text>
          </Animated.View>
        </View>
      ) : null}

      {/* START numeral flight overlay (260ms) */}
      {flightText ? (
        <Animated.View style={[styles.flightWrap, flightAnimStyle]} pointerEvents="none">
          <Text style={styles.flightText} allowFontScaling={false}>
            {flightText}
          </Text>
        </Animated.View>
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
  stampBox: {
    borderWidth: 2,
    borderRadius: RADIUS.control,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  stampText: {
    fontFamily: FONTS.condensed,
    fontSize: 32,
    letterSpacing: 1.8,
    color: '#FFFFFF',
  },
  flightWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  flightText: {
    fontFamily: FONTS.condensed,
    fontSize: 36,
    lineHeight: 36,
    color: '#2B3FCB',
  },
});
