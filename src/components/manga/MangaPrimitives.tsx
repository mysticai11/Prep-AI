import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Circle, Line, Pattern, Rect } from 'react-native-svg';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { triggerHaptic } from '../../core/native/haptics';
import { computeFittedClockMetrics } from '../../core/dayScale';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { GRID, RADIUS, TYPE } from '../../theme/tokens';

/**
 * Pure lightweight SVG Ben-Day dot band (ZERO Skia GPU canvases!).
 * Adds subtle tactile printed texture where requested.
 */
export function MangaHalftoneBand({
  color,
  height = 8,
  rows = 2,
  pitch = 10,
  maxRadius = 1.6,
  flip = false,
  opacity = 0.16,
  style,
}: {
  color?: string;
  height?: number;
  rows?: number;
  pitch?: number;
  maxRadius?: number;
  flip?: boolean;
  opacity?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTokens();
  const { width: winWidth } = useWindowDimensions();
  const [width, setWidth] = useState(Math.max(320, Math.round(winWidth)));
  const dotColor = color ?? t.fg;
  const patternId = useMemo(
    () => `ht_${Math.round(pitch)}_${Math.round(height)}_${flip ? 'f' : 'n'}`,
    [pitch, height, flip],
  );

  const safeRows = Math.max(1, rows);
  const rowStep = height / safeRows;

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - width) > 4) setWidth(w);
  };

  return (
    <View
      onLayout={onLayout}
      pointerEvents="none"
      style={[{ width: '100%', height, opacity, overflow: 'hidden' }, style]}
    >
      <Svg width={width} height={height}>
        <Pattern id={patternId} width={pitch} height={height} patternUnits="userSpaceOnUse">
          {Array.from({ length: safeRows }, (_, rIdx) => {
            const weight = flip ? (rIdx + 1) / safeRows : (safeRows - rIdx) / safeRows;
            const r = Math.max(0.6, maxRadius * weight);
            const cy = rowStep * rIdx + rowStep / 2;
            const cx = rIdx % 2 === 1 ? pitch / 2 : 0;
            return (
              <React.Fragment key={rIdx}>
                <Circle cx={cx} cy={cy} r={r} fill={dotColor} />
                {rIdx % 2 === 0 ? <Circle cx={pitch} cy={cy} r={r} fill={dotColor} /> : null}
              </React.Fragment>
            );
          })}
        </Pattern>
        <Rect x={0} y={0} width={width} height={height} fill={`url(#${patternId})`} />
      </Svg>
    </View>
  );
}

/**
 * Soft warm stationery panel frame (replaces harsh 2dp black cages).
 * Keeps optional subtle corner registration ticks when explicitly requested.
 */
export function MangaFrame({
  children,
  borderColor,
  tickColor,
  showTicks = false,
  style,
}: {
  children: React.ReactNode;
  borderColor?: string;
  tickColor?: string;
  showTicks?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTokens();
  const bColor = borderColor ?? t.hairline;
  const tc = tickColor ?? bColor;

  return (
    <View style={[styles.frameRoot, { borderColor: bColor }, style]}>
      {children}
      {showTicks ? (
        <>
          <View pointerEvents="none" style={[styles.tickH, { top: 6, left: 6, backgroundColor: tc }]} />
          <View pointerEvents="none" style={[styles.tickV, { top: 6, left: 6, backgroundColor: tc }]} />
          <View pointerEvents="none" style={[styles.tickH, { top: 6, right: 6, backgroundColor: tc }]} />
          <View pointerEvents="none" style={[styles.tickV, { top: 6, right: 6, backgroundColor: tc }]} />
          <View pointerEvents="none" style={[styles.tickH, { bottom: 6, left: 6, backgroundColor: tc }]} />
          <View pointerEvents="none" style={[styles.tickV, { bottom: 6, left: 6, backgroundColor: tc }]} />
          <View pointerEvents="none" style={[styles.tickH, { bottom: 6, right: 6, backgroundColor: tc }]} />
          <View pointerEvents="none" style={[styles.tickV, { bottom: 6, right: 6, backgroundColor: tc }]} />
        </>
      ) : null}
    </View>
  );
}

function RollingGlyph({
  char,
  color,
  fontSize,
  lineHeight,
  boxWidth,
  reduced,
}: {
  char: string;
  color: string;
  fontSize: number;
  lineHeight: number;
  boxWidth: number;
  reduced: boolean;
}) {
  const lastCharRef = useRef(char);
  const progress = useSharedValue(1);

  useEffect(() => {
    if (char === lastCharRef.current) return;
    lastCharRef.current = char;
    if (reduced || char === ':') {
      progress.value = 1;
    } else {
      progress.value = 0;
      progress.value = withTiming(1, {
        duration: 140,
        easing: Easing.out(Easing.cubic),
      });
    }
  }, [char, reduced, progress]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * 14 }],
    opacity: 0.4 + progress.value * 0.6,
  }));

  return (
    <View
      style={{
        width: boxWidth,
        height: lineHeight,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Animated.Text
        allowFontScaling={false}
        style={[
          TYPE.display,
          { fontSize, lineHeight, color },
          !reduced && char !== ':' ? animStyle : undefined,
        ]}
      >
        {char}
      </Animated.Text>
    </View>
  );
}

export function RollingDigits({
  value,
  color,
  fontSize = 112,
  lineHeight = 112,
  digitWidth,
  colonWidth,
  maxWidth,
}: {
  value: string;
  color: string;
  fontSize?: number;
  lineHeight?: number;
  digitWidth?: number;
  colonWidth?: number;
  maxWidth?: number;
}) {
  const sysReduced = useReducedMotion();
  const reducedPref = useSakugaStore((s) => s.reducedMotion);
  const reduced = Boolean(sysReduced || reducedPref);
  const fitted = computeFittedClockMetrics(value, fontSize, maxWidth);
  const effectiveFontSize = fitted.fontSize;
  const effectiveLineHeight =
    maxWidth && lineHeight === fontSize
      ? fitted.fontSize
      : Math.min(lineHeight, Math.round(fitted.fontSize * (lineHeight / Math.max(1, fontSize))));
  const dw = digitWidth ? Math.min(digitWidth, fitted.digitWidth) : fitted.digitWidth;
  const cw = colonWidth ? Math.min(colonWidth, fitted.colonWidth) : fitted.colonWidth;

  return (
    <View style={styles.digitsRow} accessibilityLabel={value}>
      {value.split('').map((ch, idx) => (
        <RollingGlyph
          key={idx}
          char={ch}
          color={color}
          fontSize={effectiveFontSize}
          lineHeight={effectiveLineHeight}
          boxWidth={ch === ':' ? cw : ch === ' ' ? Math.round(cw * 0.7) : dw}
          reduced={reduced}
        />
      ))}
    </View>
  );
}

export interface MatrixCellItem {
  id: string;
  label: string;
  state: 'done' | 'now' | 'todo';
}

/**
 * Interactive SVG Mastery Matrix (zero Skia canvases).
 */
export function SkiaMasteryMatrix({
  items,
  columns = 10,
  cellSize = 22,
  gap = 4,
}: {
  items: readonly MatrixCellItem[];
  columns?: number;
  cellSize?: number;
  gap?: number;
}) {
  const t = useTokens();
  const sysReduced = useReducedMotion();
  const reducedPref = useSakugaStore((s) => s.reducedMotion);
  const reduced = Boolean(sysReduced || reducedPref);

  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [revealStep, setRevealStep] = useState(reduced ? 999 : 0);
  const [containerW, setContainerW] = useState(280);
  const lastHapticIdx = useRef<number>(-1);

  const safeCols = Math.max(1, columns);
  const effectiveCellSize = Math.max(
    10,
    Math.min(cellSize, Math.floor((containerW - Math.max(0, safeCols - 1) * gap) / safeCols)),
  );
  const rows = Math.max(1, Math.ceil(items.length / safeCols));
  const svgW = safeCols * effectiveCellSize + Math.max(0, safeCols - 1) * gap;
  const svgH = rows * effectiveCellSize + Math.max(0, rows - 1) * gap;

  useEffect(() => {
    if (reduced) {
      setRevealStep(999);
      return;
    }
    setRevealStep(0);
    const maxDiag = rows + safeCols;
    let step = 0;
    const id = setInterval(() => {
      step += 3;
      setRevealStep(step);
      if (step >= maxDiag + 2) {
        clearInterval(id);
      }
    }, 28);
    return () => clearInterval(id);
  }, [items.length, rows, safeCols, reduced]);

  const updateIndexAt = (x: number, y: number) => {
    const stride = effectiveCellSize + gap;
    const col = Math.floor(x / stride);
    const row = Math.floor(y / stride);
    if (col < 0 || col >= safeCols || row < 0 || row >= rows) {
      setActiveIdx(null);
      return;
    }
    const idx = row * safeCols + col;
    if (idx < 0 || idx >= items.length) {
      setActiveIdx(null);
      return;
    }
    if (idx !== lastHapticIdx.current) {
      lastHapticIdx.current = idx;
      triggerHaptic('selection');
    }
    setActiveIdx(idx);
  };

  const pan = Gesture.Pan()
    .onBegin((e) => runOnJS(updateIndexAt)(e.x, e.y))
    .onUpdate((e) => runOnJS(updateIndexAt)(e.x, e.y))
    .onFinalize(() => {
      lastHapticIdx.current = -1;
    });

  const activeItem = activeIdx !== null ? items[activeIdx] ?? null : null;
  const activeCol = activeIdx !== null ? activeIdx % safeCols : -1;
  const activeRow = activeIdx !== null ? Math.floor(activeIdx / safeCols) : -1;

  return (
    <View
      style={styles.matrixWrap}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        if (w > 40 && Math.abs(w - containerW) > 2) setContainerW(w);
      }}
    >
      <GestureDetector gesture={pan}>
        <View style={{ width: svgW, height: svgH }}>
          <Svg width={svgW} height={svgH}>
            {items.map((item, idx) => {
              const col = idx % safeCols;
              const row = Math.floor(idx / safeCols);
              const x = col * (effectiveCellSize + gap);
              const y = row * (effectiveCellSize + gap);
              const revealed = col + row <= revealStep;
              const color = !revealed
                ? t.hairline
                : item.state === 'done'
                  ? t.actionFill
                  : item.state === 'now'
                    ? t.nowFill
                    : t.hairline;
              return (
                <Rect
                  key={item.id}
                  x={x}
                  y={y}
                  width={effectiveCellSize}
                  height={effectiveCellSize}
                  rx={3}
                  ry={3}
                  fill={color}
                />
              );
            })}
            {activeIdx !== null ? (
              <>
                <Line
                  x1={activeCol * (effectiveCellSize + gap) + effectiveCellSize / 2}
                  y1={0}
                  x2={activeCol * (effectiveCellSize + gap) + effectiveCellSize / 2}
                  y2={svgH}
                  stroke={t.fg}
                  strokeWidth={1.2}
                />
                <Line
                  x1={0}
                  y1={activeRow * (effectiveCellSize + gap) + effectiveCellSize / 2}
                  x2={svgW}
                  y2={activeRow * (effectiveCellSize + gap) + effectiveCellSize / 2}
                  stroke={t.fg}
                  strokeWidth={1.2}
                />
              </>
            ) : null}
          </Svg>
        </View>
      </GestureDetector>

      <View
        style={[
          styles.matrixReadout,
          { backgroundColor: t.plane, borderTopColor: t.hairline },
        ]}
      >
        <Text style={[TYPE.label, { color: activeItem ? t.fg : t.inkMuted }]}>
          {activeItem
            ? `#${(activeIdx ?? 0) + 1} · ${activeItem.label} · ${activeItem.state}`
            : 'Drag across grid to inspect any topic'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frameRoot: {
    borderWidth: 1,
    borderRadius: RADIUS.card,
    position: 'relative',
    overflow: 'hidden',
  },
  tickH: {
    position: 'absolute',
    width: 6,
    height: 1.5,
  },
  tickV: {
    position: 'absolute',
    width: 1.5,
    height: 6,
  },
  digitsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  matrixWrap: {
    gap: 10,
  },
  matrixReadout: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderTopWidth: GRID.ruleHair,
  },
});
