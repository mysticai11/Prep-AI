import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { Canvas, Circle, Path } from '@shopify/react-native-skia';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { RollingDigits } from '../manga/MangaPrimitives';
import { useSakugaStore, type DrainingClockEdge } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { GRID, TYPE } from '../../theme/tokens';

/**
 * Precision Swiss vernier ruler along the left edge (100%, 75%, 50%, 25%, 0%).
 */
function VernierRuler({ color, subtleColor }: { color: string; subtleColor: string }) {
  const ticks = Array.from({ length: 17 }, (_, i) => i);
  return (
    <View style={styles.ruler} pointerEvents="none">
      {ticks.map((idx) => {
        const isMajor = idx % 4 === 0;
        const isMid = idx === 8;
        return (
          <View
            key={idx}
            style={[
              styles.rulerTick,
              {
                width: isMid ? 20 : isMajor ? 13 : 6,
                height: isMajor ? 1.5 : 1,
                backgroundColor: isMajor ? color : subtleColor,
              },
            ]}
          />
        );
      })}
    </View>
  );
}

/**
 * Deterministic flat Ben-Day ink specks inside submerged liquid for subtle manga texture.
 */
function buildSubmergedSpecks(w: number, h: number): Array<{ cx: number; cy: number; r: number }> {
  const specks: Array<{ cx: number; cy: number; r: number }> = [];
  const count = 26;
  for (let i = 0; i < count; i++) {
    const t1 = ((i * 73 + 17) % 100) / 100;
    const t2 = ((i * 41 + 29) % 100) / 100;
    specks.push({
      cx: 28 + t1 * Math.max(80, w - 56),
      cy: 34 + t2 * Math.max(80, h - 68),
      r: i % 3 === 0 ? 2.1 : 1.25,
    });
  }
  return specks;
}

/**
 * Living Manga Cel-Ink Vessel — full-viewport Skia fluid instrument:
 * - 60fps UI-thread dual-harmonic cubic Bezier meniscus
 * - Physical damped spring slosh on Start / Pause / +5M
 * - Thumb vertical-drag scrubbing to set 5m–90m before starting
 * - Subpixel split-color RollingDigits above/below the live water line
 */
export function DrainingClockStage({
  formatted,
  caption,
  ratio,
  running,
  isOvertime = false,
  edge = 'HAND_CUT',
  zenMode = false,
  stageHeight,
  scrubEnabled = false,
  currentTargetMins = 25,
  onScrubMinutes,
}: {
  formatted: string;
  caption: string;
  ratio: number;
  running: boolean;
  isOvertime?: boolean;
  edge?: DrainingClockEdge;
  zenMode?: boolean;
  stageHeight?: number;
  scrubEnabled?: boolean;
  currentTargetMins?: number;
  onScrubMinutes?: (mins: number) => void;
}) {
  const t = useTokens();
  const sysReduced = useReducedMotion();
  const reducedPref = useSakugaStore((s) => s.reducedMotion);
  const reduced = Boolean(sysReduced || reducedPref);

  const [size, setSize] = useState({ w: 360, h: stageHeight ?? 420 });
  const [scrubPreviewMins, setScrubPreviewMins] = useState<number | null>(null);
  const prevRunningRef = useRef(running);
  const prevOvertimeRef = useRef(isOvertime);
  const lastScrubMinsRef = useRef<number>(currentTargetMins);

  const clampedRatio = Math.max(0, Math.min(1, ratio));
  const fillRatioSV = useSharedValue(clampedRatio);
  const wavePhase = useSharedValue(0);
  const sloshAmp = useSharedValue(0);
  const stageW = useSharedValue(size.w);
  const stageH = useSharedValue(stageHeight ?? size.h);

  useEffect(() => {
    stageW.value = size.w;
    stageH.value = stageHeight ?? size.h;
  }, [size.w, size.h, stageHeight, stageW, stageH]);

  // Smooth UI-thread drain
  useEffect(() => {
    if (reduced) {
      fillRatioSV.value = clampedRatio;
    } else {
      fillRatioSV.value = withTiming(clampedRatio, {
        duration: 420,
        easing: Easing.out(Easing.cubic),
      });
    }
  }, [clampedRatio, reduced, fillRatioSV]);

  // Continuous calm harmonic phase when active (zero React re-renders)
  useEffect(() => {
    if (zenMode || reduced || edge !== 'HAND_CUT') {
      cancelAnimation(wavePhase);
      wavePhase.value = 0;
      return;
    }
    wavePhase.value = 0;
    wavePhase.value = withRepeat(
      withTiming(Math.PI * 2, { duration: running ? 3600 : 8400, easing: Easing.linear }),
      -1,
      false,
    );
    return () => cancelAnimation(wavePhase);
  }, [zenMode, reduced, edge, running, wavePhase]);

  // Physical slosh impulse on Start / Pause / Overtime transition
  useEffect(() => {
    if (reduced || zenMode) {
      prevRunningRef.current = running;
      prevOvertimeRef.current = isOvertime;
      return;
    }
    if (prevRunningRef.current !== running || prevOvertimeRef.current !== isOvertime) {
      prevRunningRef.current = running;
      prevOvertimeRef.current = isOvertime;
      sloshAmp.value = 14;
      sloshAmp.value = withSpring(0, { damping: 6, stiffness: 88 });
    }
  }, [running, isOvertime, reduced, zenMode, sloshAmp]);

  const actualH = stageHeight ?? size.h;
  const inkFillColor = isOvertime ? t.nowFill : t.actionFill;
  const secondaryWaveColor = isOvertime ? t.nowText : t.actionText;
  const pctLabel = `${Math.round(clampedRatio * 100)}%`;
  const specks = useMemo(() => buildSubmergedSpecks(size.w, actualH), [size.w, actualH]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0 && (Math.abs(width - size.w) > 2 || Math.abs(height - size.h) > 2)) {
      setSize({ w: width, h: height });
    }
  };

  // UI-thread Skia SVG path strings (immutable, Skia 2.14 compatible, zero JS re-renders)
  const frontWavePath = useDerivedValue(() => {
    'worklet';
    const w = Math.max(120, stageW.value);
    const h = Math.max(120, stageH.value);
    const baseY = (1 - fillRatioSV.value) * h;
    const isFlat = edge !== 'HAND_CUT' || reduced;
    const amp = isFlat ? 0 : (running ? 6.5 : 2.5) + sloshAmp.value;

    const y0 = baseY + Math.sin(wavePhase.value) * amp;
    let d = `M 0 ${h.toFixed(1)} L 0 ${y0.toFixed(1)}`;
    const segs = 4;
    const step = w / segs;
    for (let i = 0; i < segs; i++) {
      const x1 = i * step + step * 0.35;
      const x2 = i * step + step * 0.65;
      const x3 = (i + 1) * step;
      const ang1 = wavePhase.value + ((i + 0.35) / segs) * Math.PI * 2;
      const ang2 = wavePhase.value + ((i + 0.65) / segs) * Math.PI * 2;
      const ang3 = wavePhase.value + ((i + 1) / segs) * Math.PI * 2;
      const cy1 = baseY + Math.sin(ang1) * amp + Math.cos(ang1 * 2) * (amp * 0.25);
      const cy2 = baseY + Math.sin(ang2) * amp - Math.cos(ang2 * 2) * (amp * 0.2);
      const cy3 = baseY + Math.sin(ang3) * amp;
      d += ` C ${x1.toFixed(1)} ${cy1.toFixed(1)} ${x2.toFixed(1)} ${cy2.toFixed(1)} ${x3.toFixed(1)} ${cy3.toFixed(1)}`;
    }
    d += ` L ${w.toFixed(1)} ${h.toFixed(1)} Z`;
    return d;
  });

  const backWavePath = useDerivedValue(() => {
    'worklet';
    const w = Math.max(120, stageW.value);
    const h = Math.max(120, stageH.value);
    const isFlat = edge !== 'HAND_CUT' || reduced;
    const baseY = (1 - fillRatioSV.value) * h - (isFlat ? 0 : 7);
    const amp = isFlat ? 0 : (running ? 8 : 3) + sloshAmp.value * 0.7;

    const y0 = baseY + Math.sin(wavePhase.value + 1.4) * amp;
    let d = `M 0 ${h.toFixed(1)} L 0 ${y0.toFixed(1)}`;
    const segs = 3;
    const step = w / segs;
    for (let i = 0; i < segs; i++) {
      const x1 = i * step + step * 0.35;
      const x2 = i * step + step * 0.65;
      const x3 = (i + 1) * step;
      const cy1 = baseY + Math.sin(wavePhase.value + 1.4 + ((i + 0.35) / segs) * Math.PI * 2) * amp;
      const cy2 = baseY + Math.sin(wavePhase.value + 1.4 + ((i + 0.65) / segs) * Math.PI * 2) * amp;
      const cy3 = baseY + Math.sin(wavePhase.value + 1.4 + ((i + 1) / segs) * Math.PI * 2) * amp;
      d += ` C ${x1.toFixed(1)} ${cy1.toFixed(1)} ${x2.toFixed(1)} ${cy2.toFixed(1)} ${x3.toFixed(1)} ${cy3.toFixed(1)}`;
    }
    d += ` L ${w.toFixed(1)} ${h.toFixed(1)} Z`;
    return d;
  });

  const crestStrokePath = useDerivedValue(() => {
    'worklet';
    const w = Math.max(120, stageW.value);
    const h = Math.max(120, stageH.value);
    const baseY = (1 - fillRatioSV.value) * h;
    const isFlat = edge !== 'HAND_CUT' || reduced;
    const amp = isFlat ? 0 : (running ? 6.5 : 2.5) + sloshAmp.value;

    let d = `M 0 ${(baseY + Math.sin(wavePhase.value) * amp).toFixed(1)}`;
    const segs = 4;
    const step = w / segs;
    for (let i = 0; i < segs; i++) {
      const x1 = i * step + step * 0.35;
      const x2 = i * step + step * 0.65;
      const x3 = (i + 1) * step;
      const ang1 = wavePhase.value + ((i + 0.35) / segs) * Math.PI * 2;
      const ang2 = wavePhase.value + ((i + 0.65) / segs) * Math.PI * 2;
      const ang3 = wavePhase.value + ((i + 1) / segs) * Math.PI * 2;
      const cy1 = baseY + Math.sin(ang1) * amp + Math.cos(ang1 * 2) * (amp * 0.25);
      const cy2 = baseY + Math.sin(ang2) * amp - Math.cos(ang2 * 2) * (amp * 0.2);
      const cy3 = baseY + Math.sin(ang3) * amp;
      d += ` C ${x1.toFixed(1)} ${cy1.toFixed(1)} ${x2.toFixed(1)} ${cy2.toFixed(1)} ${x3.toFixed(1)} ${cy3.toFixed(1)}`;
    }
    return d;
  });

  const applyScrubAtY = (y: number) => {
    if (!scrubEnabled || !onScrubMinutes) return;
    const pctFromBottom = Math.max(0.05, Math.min(1, 1 - y / Math.max(120, actualH)));
    const snapped = Math.max(5, Math.min(90, Math.round((pctFromBottom * 90) / 5) * 5));
    setScrubPreviewMins(snapped);
    if (snapped !== lastScrubMinsRef.current) {
      lastScrubMinsRef.current = snapped;
      Haptics.selectionAsync().catch(() => undefined);
      onScrubMinutes(snapped);
    }
  };

  const scrubGesture = Gesture.Pan()
    .enabled(scrubEnabled && !zenMode && Boolean(onScrubMinutes))
    .onBegin((e) => {
      sloshAmp.value = 6;
      runOnJS(applyScrubAtY)(e.y);
    })
    .onUpdate((e) => {
      runOnJS(applyScrubAtY)(e.y);
    })
    .onFinalize(() => {
      sloshAmp.value = reduced ? 0 : withSpring(0, { damping: 7, stiffness: 90 });
      runOnJS(setScrubPreviewMins)(null);
    });

  // Clipped container for razor-clean split-color twin white digits
  const fillClipStyle = useAnimatedStyle(() => ({
    height: fillRatioSV.value * stageH.value,
  }));

  // Zen descending horizon line
  const zenLineStyle = useAnimatedStyle(() => ({
    top: Math.max(0, (1 - fillRatioSV.value) * (stageH.value - 3)),
  }));

  const digitFontSize = Math.min(126, Math.max(94, Math.floor(size.w * 0.31)));

  // --- ZEN MODE: pure #000000 + rolling white digits + single descending ink horizon ---
  if (zenMode) {
    return (
      <View
        onLayout={onLayout}
        style={[
          styles.zenStage,
          stageHeight ? { height: stageHeight } : styles.flex1,
          { backgroundColor: t.bg },
        ]}
      >
        <View style={styles.centerLayer}>
          <RollingDigits
            value={formatted}
            color={t.fg}
            fontSize={digitFontSize}
            lineHeight={digitFontSize}
          />
        </View>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.zenHorizon,
            { backgroundColor: inkFillColor },
            zenLineStyle,
          ]}
        />
      </View>
    );
  }

  return (
    <GestureDetector gesture={scrubGesture}>
      <View
        onLayout={onLayout}
        style={[
          styles.stage,
          stageHeight ? { height: stageHeight } : styles.flex1,
          {
            backgroundColor: t.bg,
            borderTopColor: t.fg,
            borderBottomColor: t.fg,
          },
        ]}
      >
        {/* Layer 0: Back-wave & front fluid cel-ink vessel on GPU Canvas */}
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
          <Path path={backWavePath} color={secondaryWaveColor} opacity={0.32} />
          <Path path={frontWavePath} color={inkFillColor} />
          {clampedRatio > 0.01 && clampedRatio < 0.99 ? (
            <Path
              path={crestStrokePath}
              color={t.fg}
              style="stroke"
              strokeWidth={2}
            />
          ) : null}
          {specks.map((sp, idx) => (
            <Circle
              key={idx}
              cx={sp.cx}
              cy={sp.cy}
              r={sp.r}
              color={t.onFill}
              opacity={0.14}
            />
          ))}
        </Canvas>

        {/* Precision ruler ticks along left edge */}
        <VernierRuler color={t.fg} subtleColor={t.inkMuted} />

        {/* Percentage / scrub readout pill top-right */}
        <View
          pointerEvents="none"
          style={[
            styles.topRightBadge,
            { backgroundColor: t.bg, borderColor: isOvertime ? t.nowFill : t.fg },
          ]}
        >
          <Text
            style={[TYPE.label, { color: isOvertime ? t.nowText : t.fg }]}
            allowFontScaling={false}
          >
            {scrubPreviewMins !== null
              ? `SET ${scrubPreviewMins}M`
              : isOvertime
                ? `OVERTIME · ${pctLabel}`
                : pctLabel}
          </Text>
        </View>

        {/* Single crisp Editorial Manga Clock Plate (100% ZERO text duplication / ghosting) */}
        <View style={styles.centerLayer} pointerEvents="none">
          <View
            style={[
              styles.clockPlate,
              {
                backgroundColor: t.bg,
                borderColor: isOvertime ? t.nowFill : t.fg,
              },
            ]}
          >
            <View pointerEvents="none" style={[styles.plateTickH, { top: 5, left: 5, backgroundColor: t.fg }]} />
            <View pointerEvents="none" style={[styles.plateTickV, { top: 5, left: 5, backgroundColor: t.fg }]} />
            <View pointerEvents="none" style={[styles.plateTickH, { bottom: 5, right: 5, backgroundColor: t.fg }]} />
            <View pointerEvents="none" style={[styles.plateTickV, { bottom: 5, right: 5, backgroundColor: t.fg }]} />
            <RollingDigits
              value={formatted}
              color={isOvertime ? t.nowText : t.fg}
              fontSize={Math.min(108, digitFontSize)}
              lineHeight={Math.min(108, digitFontSize)}
            />
            <Text
              style={[
                TYPE.label,
                styles.captionText,
                { color: isOvertime ? t.nowText : t.inkMuted },
              ]}
            >
              {scrubEnabled ? 'DRAG INK TO SET MINUTES' : caption}
            </Text>
          </View>
        </View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  stage: {
    width: '100%',
    minHeight: 280,
    borderTopWidth: 2,
    borderBottomWidth: 2,
    overflow: 'hidden',
    position: 'relative',
  },
  zenStage: {
    width: '100%',
    minHeight: 260,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
  },
  zenHorizon: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 3,
  },
  fullLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  centerLayer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  fillClip: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  innerTwin: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  ruler: {
    position: 'absolute',
    left: 0,
    top: 24,
    bottom: 24,
    justifyContent: 'space-between',
  },
  rulerTick: {
    borderRadius: 0,
  },
  topRightBadge: {
    position: 'absolute',
    top: 12,
    right: GRID.outerMargin,
    borderWidth: 1.5,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  clockPlate: {
    borderWidth: 2,
    paddingHorizontal: 20,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  plateTickH: {
    position: 'absolute',
    width: 8,
    height: 1.5,
  },
  plateTickV: {
    position: 'absolute',
    width: 1.5,
    height: 8,
  },
  captionText: {
    marginTop: 8,
    paddingHorizontal: 8,
    textAlign: 'center',
  },
});
