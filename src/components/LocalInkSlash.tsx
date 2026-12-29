import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { resolveCutInkColors, type InkSurface } from '../core/inkContrast';
import { useSakugaStore } from '../stores/useSakugaStore';
import { MOTION } from '../theme/tokens';

/**
 * Row-owned 2D cel-ink slash animating on twos (3 frames x 83ms = 249ms)
 * clipped strictly to the owning row/cell bounds.
 */
export function LocalInkSlash({
  triggerKey,
  surface,
  topOffset,
}: {
  triggerKey: number;
  surface: InkSurface;
  topOffset?: number;
}) {
  const sakugaEnabled = useSakugaStore((s) => s.sakugaEnabled);
  const reducedPref = useSakugaStore((s) => s.reducedMotion);
  const sysReduced = useReducedMotion();
  const [frame, setFrame] = useState<0 | 1 | 2 | null>(null);
  const [rowHeight, setRowHeight] = useState(0);
  const lastKeyRef = useRef(0);

  useEffect(() => {
    if (!triggerKey || triggerKey === lastKeyRef.current) return;
    lastKeyRef.current = triggerKey;
    if (!sakugaEnabled || reducedPref || sysReduced) return;

    setFrame(0);
    const t1 = setTimeout(() => setFrame(1), MOTION.twosMs);
    const t2 = setTimeout(() => setFrame(2), MOTION.twosMs * 2);
    const t3 = setTimeout(() => setFrame(null), MOTION.twosMs * 3);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [triggerKey, sakugaEnabled, reducedPref, sysReduced]);

  if (frame === null) return null;
  const colors = resolveCutInkColors(surface);
  const widthPct = frame === 0 ? '62%' : '100%';
  const barHeight = frame === 0 ? 5 : frame === 1 ? 8 : 3;
  const opacity = frame === 2 ? 0.55 : 1;

  const resolvedTop =
    topOffset !== undefined ? topOffset : rowHeight > 68 ? 26 : undefined;

  return (
    <View
      pointerEvents="none"
      onLayout={(e) => {
        const h = e.nativeEvent.layout.height;
        if (Math.abs(h - rowHeight) > 4) setRowHeight(h);
      }}
      style={[
        styles.overlay,
        resolvedTop !== undefined ? { justifyContent: 'flex-start', paddingTop: resolvedTop } : null,
        { backgroundColor: frame === 2 ? 'transparent' : colors.flash },
      ]}
    >
      <View
        style={[
          styles.slashBar,
          {
            width: widthPct,
            height: barHeight,
            backgroundColor: colors.slash,
            opacity,
          },
        ]}
      />
      {frame === 1 ? (
        <View
          style={[
            styles.coreBar,
            resolvedTop !== undefined ? { top: resolvedTop + Math.floor(barHeight / 2) - 1 } : null,
            { backgroundColor: colors.core },
          ]}
        />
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
    overflow: 'hidden',
    justifyContent: 'center',
  },
  slashBar: {
    transform: [{ rotate: '-2.5deg' }],
    alignSelf: 'flex-start',
  },
  coreBar: {
    position: 'absolute',
    left: '8%',
    right: '8%',
    height: 2,
    transform: [{ rotate: '-2.5deg' }],
  },
});
