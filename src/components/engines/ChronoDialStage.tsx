import React, { useMemo, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { Canvas, Circle, Line, Path, vec } from '@shopify/react-native-skia';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { RollingDigits } from '../manga/MangaPrimitives';
import { useTokens } from '../../theme/ThemeProvider';
import { TYPE } from '../../theme/tokens';

/**
 * Braun / Swiss 60-Tick Precision Rotary Chronograph (100% Skia GPU vector).
 * - Solid Cobalt / Rose remaining arc sector + crisp 1.5dp outer bezel ring
 * - 12 major 5-minute batons + 48 hairline minute ticks
 * - Rotary bezel drag winding (5m–90m in 5m detents with ratchet haptics) when paused at 0
 * - Dead-center RollingDigits with crisp micro telemetry
 */
export function ChronoDialStage({
  formatted,
  caption,
  ratio,
  running,
  isOvertime = false,
  targetMins = 25,
  scrubEnabled = false,
  onScrubMinutes,
}: {
  formatted: string;
  caption: string;
  ratio: number;
  running: boolean;
  isOvertime?: boolean;
  targetMins?: number;
  scrubEnabled?: boolean;
  onScrubMinutes?: (mins: number) => void;
}) {
  const t = useTokens();
  const [size, setSize] = useState({ w: 340, h: 360 });
  const [windPreview, setWindPreview] = useState<number | null>(null);
  const lastMinsRef = useRef(targetMins);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0 && (Math.abs(width - size.w) > 2 || Math.abs(height - size.h) > 2)) {
      setSize({ w: width, h: height });
    }
  };

  const dialSize = Math.min(size.w - 40, size.h - 24, 340);
  const cx = size.w / 2;
  const cy = size.h / 2;
  const outerR = Math.max(104, dialSize / 2 - 6);
  const trackR = outerR - 20;
  const clampedRatio = Math.max(0, Math.min(1, ratio));
  const accentColor = isOvertime ? t.nowFill : t.actionFill;
  const accentTextColor = isOvertime ? t.nowText : t.actionText;

  // Build 60-tick precision calibration marks
  const ticks = useMemo(() => {
    return Array.from({ length: 60 }, (_, i) => {
      const ang = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const isMajor = i % 5 === 0;
      const r1 = outerR - (isMajor ? 14 : 7);
      const r2 = outerR;
      return {
        p1: vec(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1),
        p2: vec(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2),
        isMajor,
      };
    });
  }, [cx, cy, outerR]);

  // Remaining arc SVG path starting from 12 o'clock clockwise (Skia 2.14 immutable path friendly)
  const sweepPath = useMemo(() => {
    const sweepDeg = clampedRatio * 360;
    if (sweepDeg <= 0.5) return '';
    if (sweepDeg >= 359.5) {
      return `M ${cx.toFixed(1)} ${(cy - trackR).toFixed(1)} A ${trackR.toFixed(1)} ${trackR.toFixed(1)} 0 1 1 ${cx.toFixed(1)} ${(cy + trackR).toFixed(1)} A ${trackR.toFixed(1)} ${trackR.toFixed(1)} 0 1 1 ${cx.toFixed(1)} ${(cy - trackR).toFixed(1)}`;
    }
    const endAng = (sweepDeg * Math.PI) / 180 - Math.PI / 2;
    const endX = cx + Math.cos(endAng) * trackR;
    const endY = cy + Math.sin(endAng) * trackR;
    const largeArc = sweepDeg > 180 ? 1 : 0;
    return `M ${cx.toFixed(1)} ${(cy - trackR).toFixed(1)} A ${trackR.toFixed(1)} ${trackR.toFixed(1)} 0 ${largeArc} 1 ${endX.toFixed(1)} ${endY.toFixed(1)}`;
  }, [cx, cy, trackR, clampedRatio]);

  // Leading crisp mechanical pointer dot on the arc tip
  const pointerAng = (clampedRatio * Math.PI * 2) - Math.PI / 2;
  const pointerX = cx + Math.cos(pointerAng) * trackR;
  const pointerY = cy + Math.sin(pointerAng) * trackR;

  const updateAngle = (x: number, y: number) => {
    if (!scrubEnabled || !onScrubMinutes) return;
    const dx = x - cx;
    const dy = y - cy;
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    if (deg < 0) deg += 360;
    const minsRaw = (deg / 360) * 60;
    const snapped = Math.max(5, Math.min(90, Math.round(minsRaw / 5) * 5));
    setWindPreview(snapped);
    if (snapped !== lastMinsRef.current) {
      lastMinsRef.current = snapped;
      Haptics.selectionAsync().catch(() => undefined);
      onScrubMinutes(snapped);
    }
  };

  const windGesture = Gesture.Pan()
    .enabled(scrubEnabled && Boolean(onScrubMinutes))
    .onBegin((e) => runOnJS(updateAngle)(e.x, e.y))
    .onUpdate((e) => runOnJS(updateAngle)(e.x, e.y))
    .onFinalize(() => runOnJS(setWindPreview)(null));

  const digitSize = Math.min(84, Math.max(62, Math.floor(dialSize * 0.25)));

  return (
    <GestureDetector gesture={windGesture}>
      <View
        onLayout={onLayout}
        style={[
          styles.root,
          {
            backgroundColor: t.bg,
            borderTopColor: t.fg,
            borderBottomColor: t.fg,
          },
        ]}
      >
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
          {/* Outer precision ring */}
          <Circle
            cx={cx}
            cy={cy}
            r={outerR}
            color={t.fg}
            style="stroke"
            strokeWidth={1.5}
          />
          {/* Subtle inner recessed plane */}
          <Circle cx={cx} cy={cy} r={trackR - 14} color={t.plane} />
          {/* Background arc track */}
          <Circle
            cx={cx}
            cy={cy}
            r={trackR}
            color={t.hairline}
            style="stroke"
            strokeWidth={10}
          />
          {/* Solid Cobalt / Rose active arc */}
          {sweepPath ? (
            <Path
              path={sweepPath}
              color={accentColor}
              style="stroke"
              strokeWidth={10}
              strokeCap="butt"
            />
          ) : null}
          {/* 60 mechanical calibration ticks */}
          {ticks.map((tk, i) => (
            <Line
              key={i}
              p1={tk.p1}
              p2={tk.p2}
              color={tk.isMajor ? t.fg : t.inkMuted}
              strokeWidth={tk.isMajor ? 2 : 1}
            />
          ))}
          {/* Active leading hand marker */}
          {clampedRatio > 0.005 ? (
            <>
              <Circle cx={pointerX} cy={pointerY} r={7} color={t.fg} />
              <Circle cx={pointerX} cy={pointerY} r={3.5} color={t.onFill} />
            </>
          ) : null}
        </Canvas>

        {/* Dead-center digital readout */}
        <View style={styles.centerOverlay} pointerEvents="none">
          <Text
            style={[TYPE.label, { color: accentTextColor, marginBottom: 4 }]}
            allowFontScaling={false}
          >
            {windPreview !== null
              ? `WIND ${windPreview}M`
              : running
                ? isOvertime
                  ? 'OVERTIME'
                  : 'RUNNING'
                : 'PAUSED'}
          </Text>
          <RollingDigits
            value={formatted}
            color={isOvertime ? t.nowText : t.fg}
            fontSize={digitSize}
            lineHeight={digitSize}
            maxWidth={Math.max(120, (trackR - 26) * 2)}
          />
          <Text
            style={[TYPE.label, { color: t.inkMuted, marginTop: 8, textAlign: 'center' }]}
            allowFontScaling={false}
          >
            {scrubEnabled ? 'DRAG BEZEL TO SET' : caption}
          </Text>
        </View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    minHeight: 300,
    borderTopWidth: 2,
    borderBottomWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  centerOverlay: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
});
