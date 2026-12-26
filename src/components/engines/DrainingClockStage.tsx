import React, { useEffect, useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSakugaStore, type DrainingClockEdge } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { GRID, MOTION, TYPE } from '../../theme/tokens';

/**
 * Fixed-width digit clock so Android condensed numerals never jitter horizontally
 * and upper/lower clipped layers match to the exact subpixel.
 */
function PinnedDigits({ value, color }: { value: string; color: string }) {
  return (
    <View style={styles.digitsRow} accessibilityLabel={value}>
      {value.split('').map((ch, i) => {
        const isColon = ch === ':';
        return (
          <View
            key={`${i}_${ch}`}
            style={{ width: isColon ? 26 : 52, alignItems: 'center' }}
          >
            <Text style={[TYPE.display, { color }]} allowFontScaling={false}>
              {ch}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/**
 * Minimal architectural tick ruler along the left edge (100%, 75%, 50%, 25%, 0%).
 */
function RulerTicks({ color, subtleColor }: { color: string; subtleColor: string }) {
  return (
    <View style={styles.ruler} pointerEvents="none">
      {[0, 1, 2, 3, 4].map((idx) => (
        <View
          key={idx}
          style={[
            styles.rulerTick,
            {
              width: idx === 0 || idx === 2 || idx === 4 ? 14 : 8,
              backgroundColor: idx === 2 ? color : subtleColor,
            },
          ]}
        />
      ))}
    </View>
  );
}

/**
 * Builds 3 discrete hand-cut 2D cel-ink brush horizon silhouettes across width `w`.
 */
function buildHandCutPath(w: number, frame: 0 | 1 | 2): string {
  const safeW = Math.max(120, w);
  const segs = 12;
  const step = safeW / segs;
  const offsets: readonly number[][] = [
    [9, 4, 12, 3, 10, 6, 13, 2, 9, 5, 11, 4, 8],
    [6, 12, 4, 11, 3, 13, 5, 10, 4, 12, 3, 10, 7],
    [11, 5, 8, 13, 4, 9, 12, 6, 11, 3, 9, 12, 6],
  ];
  const pts = offsets[frame];
  let d = `M 0 18 L 0 ${pts[0]}`;
  for (let i = 1; i <= segs; i++) {
    const x = (i * step).toFixed(1);
    d += ` L ${x} ${pts[i]}`;
  }
  d += ` L ${safeW.toFixed(1)} 18 Z`;
  return d;
}

export function DrainingClockStage({
  formatted,
  caption,
  ratio,
  running,
  isOvertime = false,
  edge = 'HAND_CUT',
  zenMode = false,
  stageHeight = 296,
}: {
  formatted: string;
  caption: string;
  ratio: number;
  running: boolean;
  isOvertime?: boolean;
  edge?: DrainingClockEdge;
  zenMode?: boolean;
  stageHeight?: number;
}) {
  const t = useTokens();
  const sysReduced = useReducedMotion();
  const reducedPref = useSakugaStore((s) => s.reducedMotion);
  const reduced = Boolean(sysReduced || reducedPref);
  const [stageWidth, setStageWidth] = useState(360);

  const clampedRatio = Math.max(0, Math.min(1, ratio));
  const fillRatioSV = useSharedValue(clampedRatio);
  const celPhase = useSharedValue(0);

  // Smooth UI-thread drain (instant step when system or in-app Reduced Motion is on)
  useEffect(() => {
    if (reduced) {
      fillRatioSV.value = clampedRatio;
    } else {
      fillRatioSV.value = withTiming(clampedRatio, {
        duration: 420,
        easing: Easing.linear,
      });
    }
  }, [clampedRatio, reduced, fillRatioSV]);

  // Animate 2D cel-ink brush horizon strictly on twos (~83ms) on the UI thread (zero React re-renders)
  useEffect(() => {
    if (zenMode || edge !== 'HAND_CUT' || !running || reduced) {
      cancelAnimation(celPhase);
      celPhase.value = 0;
      return;
    }
    celPhase.value = 0;
    celPhase.value = withRepeat(
      withTiming(3, { duration: MOTION.twosMs * 3, easing: Easing.linear }),
      -1,
      false,
    );
    return () => {
      cancelAnimation(celPhase);
    };
  }, [zenMode, edge, running, reduced, celPhase]);

  const op0 = useDerivedValue(() => (celPhase.value < 1 ? 1 : 0));
  const op1 = useDerivedValue(() => (celPhase.value >= 1 && celPhase.value < 2 ? 1 : 0));
  const op2 = useDerivedValue(() => (celPhase.value >= 2 ? 1 : 0));

  const inkFillColor = isOvertime ? t.nowFill : t.actionFill;
  const pctLabel = `${Math.round(clampedRatio * 100)}%`;
  const showHorizonEdge = clampedRatio > 0.002 && clampedRatio < 0.998;

  const handCutPaths = useMemo(() => {
    if (zenMode || edge !== 'HAND_CUT') return null;
    const p0 = Skia.Path.MakeFromSVGString(buildHandCutPath(stageWidth, 0));
    const p1 = Skia.Path.MakeFromSVGString(buildHandCutPath(stageWidth, 1));
    const p2 = Skia.Path.MakeFromSVGString(buildHandCutPath(stageWidth, 2));
    if (!p0 || !p1 || !p2) return null;
    return [p0, p1, p2] as const;
  }, [stageWidth, zenMode, edge]);

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - stageWidth) > 2) setStageWidth(w);
  };

  // Layer 2 height (draining from top down, bottom-anchored)
  const fillClipStyle = useAnimatedStyle(() => ({
    height: fillRatioSV.value * stageHeight,
  }));

  // Zen descending horizon line Y offset
  const zenLineStyle = useAnimatedStyle(() => ({
    top: (1 - fillRatioSV.value) * (stageHeight - 4),
  }));

  // --- ZEN MODE: pure #000000 + white digits + single descending ink horizon line ---
  if (zenMode) {
    return (
      <View
        onLayout={onLayout}
        style={[
          styles.zenStage,
          { height: stageHeight, backgroundColor: t.bg },
        ]}
      >
        <View style={styles.centerLayer}>
          <PinnedDigits value={formatted} color={t.fg} />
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

  // --- STANDARD DRAINING CLOCK: dual-clipped split-color 112sp digits ---
  return (
    <View
      onLayout={onLayout}
      style={[
        styles.stage,
        {
          height: stageHeight,
          backgroundColor: t.bg,
          borderTopColor: t.fg,
          borderBottomColor: t.fg,
        },
      ]}
    >
      {/* Layer 1: Empty Paper (Navy/White ink on Paper) */}
      <View style={styles.fullLayer}>
        <RulerTicks color={t.fg} subtleColor={t.hairline} />
        <Text style={[styles.pctTopRight, TYPE.label, { color: t.inkMuted }]} allowFontScaling={false}>
          {isOvertime ? `OVERTIME · ${pctLabel}` : pctLabel}
        </Text>
        <View style={styles.centerLayer}>
          <PinnedDigits value={formatted} color={t.fg} />
          <Text
            style={[
              TYPE.label,
              styles.captionText,
              { color: isOvertime ? t.nowText : t.inkMuted },
            ]}
          >
            {caption}
          </Text>
        </View>
      </View>

      {/* Layer 2: Solid Ink Fill clipped from bottom upward, containing EXACT twin white digits */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.fillClip,
          { backgroundColor: inkFillColor },
          fillClipStyle,
        ]}
      >
        {/* Horizon edge right along top of fill (hidden at 0% / 100% bounds) */}
        {showHorizonEdge ? (
          edge === 'HAND_CUT' && handCutPaths ? (
            <View style={styles.handCutWrap} pointerEvents="none">
              <Canvas style={{ width: stageWidth, height: 18 }}>
                <Path path={handCutPaths[0]} color={inkFillColor} opacity={op0} />
                <Path path={handCutPaths[1]} color={inkFillColor} opacity={op1} />
                <Path path={handCutPaths[2]} color={inkFillColor} opacity={op2} />
              </Canvas>
            </View>
          ) : (
            <View
              style={[
                styles.straightEdge,
                { backgroundColor: t.fg },
              ]}
            />
          )
        ) : null}

        {/* Clipped strictly to fillClip height so twin white digits switch EXACTLY at the horizon */}
        <View style={styles.innerClip} pointerEvents="none">
          <View style={[styles.innerTwin, { height: stageHeight }]}>
            <RulerTicks color={t.onFill} subtleColor="rgba(255,255,255,0.42)" />
            <Text
              style={[styles.pctTopRight, TYPE.label, { color: 'rgba(255,255,255,0.88)' }]}
              allowFontScaling={false}
            >
              {isOvertime ? `OVERTIME · ${pctLabel}` : pctLabel}
            </Text>
            <View style={styles.centerLayer}>
              <PinnedDigits value={formatted} color={t.onFill} />
              <Text
                style={[
                  TYPE.label,
                  styles.captionText,
                  { color: 'rgba(255,255,255,0.9)' },
                ]}
              >
                {caption}
              </Text>
            </View>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    width: '100%',
    borderTopWidth: GRID.ruleThick,
    borderBottomWidth: GRID.ruleThick,
    overflow: 'hidden',
    position: 'relative',
  },
  zenStage: {
    width: '100%',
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
  },
  digitsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fillClip: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'visible',
  },
  innerClip: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
  },
  innerTwin: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  handCutWrap: {
    position: 'absolute',
    top: -17,
    left: 0,
    right: 0,
    height: 18,
  },
  straightEdge: {
    position: 'absolute',
    top: -1.5,
    left: 0,
    right: 0,
    height: 2,
  },
  ruler: {
    position: 'absolute',
    left: 0,
    top: 24,
    bottom: 24,
    justifyContent: 'space-between',
  },
  rulerTick: {
    height: 1.5,
  },
  pctTopRight: {
    position: 'absolute',
    top: 12,
    right: GRID.outerMargin,
  },
  captionText: {
    marginTop: 10,
    paddingHorizontal: 16,
    textAlign: 'center',
  },
});
