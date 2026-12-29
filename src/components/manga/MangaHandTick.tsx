import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Canvas, Path } from '@shopify/react-native-skia';
import { useReducedMotion } from 'react-native-reanimated';
import { triggerHaptic } from '../../core/native/haptics';
import { useSakugaStore } from '../../stores/useSakugaStore';
import { useTokens } from '../../theme/ThemeProvider';
import { MOTION } from '../../theme/tokens';

/**
 * GPU-accelerated Skia hand-drawn manga ink circle + tapered brush check mark.
 * Wrapped in React.memo + memoized SVG paths so toggling one row never re-renders siblings.
 * Animates on twos (3 crisp frames x 83ms) using strictly Kuon Cobalt / Rose / Deep Ink tokens.
 * Touch target is strictly 52x52dp (>= 48dp minimum).
 */
export const MangaHandTick = React.memo(function MangaHandTick({
  checked,
  partial = false,
  tone = 'action',
  size = 34,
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

  const [strokeStep, setStrokeStep] = useState<0 | 1 | 2>(checked ? 2 : 0);
  const prevCheckedRef = useRef(checked);

  useEffect(() => {
    if (prevCheckedRef.current === checked) return;
    prevCheckedRef.current = checked;
    if (!checked) {
      setStrokeStep(0);
      return;
    }
    if (reduced) {
      setStrokeStep(2);
      return;
    }
    setStrokeStep(0);
    const t1 = setTimeout(() => setStrokeStep(1), Math.round(MOTION.twosMs * 0.7));
    const t2 = setTimeout(() => setStrokeStep(2), Math.round(MOTION.twosMs * 1.5));
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [checked, reduced]);

  const accentFill = tone === 'now' ? t.nowFill : t.actionFill;
  const accentText = tone === 'now' ? t.nowText : t.actionText;
  const isPartial = partial && !checked;
  const ringColor = checked ? accentFill : isPartial ? accentText : t.controlOutline;
  const canvasSize = size + 6;

  const { circlePath, checkStep1Path, checkStep2Path, partialSlashPath } = useMemo(() => {
    const cx = canvasSize / 2;
    const cy = canvasSize / 2;
    const r = size / 2 - 2.5;
    const circle = `M ${(cx - r * 0.92).toFixed(1)} ${(cy + r * 0.08).toFixed(1)} C ${(cx - r * 1.04).toFixed(1)} ${(cy - r * 0.78).toFixed(1)}, ${(cx - r * 0.25).toFixed(1)} ${(cy - r * 1.04).toFixed(1)}, ${(cx + r * 0.24).toFixed(1)} ${(cy - r * 0.95).toFixed(1)} C ${(cx + r * 0.88).toFixed(1)} ${(cy - r * 0.82).toFixed(1)}, ${(cx + r * 1.05).toFixed(1)} ${(cy - r * 0.08).toFixed(1)}, ${(cx + r * 0.94).toFixed(1)} ${(cy + r * 0.32).toFixed(1)} C ${(cx + r * 0.80).toFixed(1)} ${(cy + r * 0.96).toFixed(1)}, ${(cx + r * 0.02).toFixed(1)} ${(cy + r * 1.04).toFixed(1)}, ${(cx - r * 0.36).toFixed(1)} ${(cy + r * 0.93).toFixed(1)} C ${(cx - r * 0.86).toFixed(1)} ${(cy + r * 0.76).toFixed(1)}, ${(cx - r * 0.90).toFixed(1)} ${(cy + r * 0.35).toFixed(1)}, ${(cx - r * 0.92).toFixed(1)} ${(cy + r * 0.08).toFixed(1)} Z`;

    const sx = (cx - r * 0.44).toFixed(1);
    const sy = (cy + r * 0.04).toFixed(1);
    const mx = (cx - r * 0.12).toFixed(1);
    const my = (cy + r * 0.42).toFixed(1);
    const ex = (cx + r * 0.62).toFixed(1);
    const ey = (cy - r * 0.46).toFixed(1);
    const c1 = `M ${sx} ${sy} Q ${(cx - r * 0.28).toFixed(1)} ${(cy + r * 0.28).toFixed(1)} ${mx} ${my}`;
    const c2 = `${c1} Q ${(cx + r * 0.22).toFixed(1)} ${(cy - r * 0.04).toFixed(1)} ${ex} ${ey}`;
    const ps = `M ${(cx - r * 0.48).toFixed(1)} ${(cy + r * 0.46).toFixed(1)} L ${(cx + r * 0.48).toFixed(1)} ${(cy - r * 0.46).toFixed(1)}`;
    return { circlePath: circle, checkStep1Path: c1, checkStep2Path: c2, partialSlashPath: ps };
  }, [canvasSize, size]);

  const showCheck = checked && strokeStep >= 1;
  const checkPath = strokeStep === 1 ? checkStep1Path : checkStep2Path;

  return (
    <Pressable
      onPress={() => {
        triggerHaptic(checked  ? 'light' : 'medium');
        onPress();
      }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: checked ? true : isPartial ? 'mixed' : false }}
      accessibilityLabel={accessibilityLabel}
      hitSlop={6}
      style={({ pressed }) => [styles.hit, { opacity: pressed ? 0.78 : 1 }]}
    >
      <View style={{ width: canvasSize, height: canvasSize, alignItems: 'center', justifyContent: 'center' }}>
        <Canvas style={{ width: canvasSize, height: canvasSize }}>
          {checked ? <Path path={circlePath} color={accentFill} /> : null}
          {isPartial ? <Path path={circlePath} color={t.accentSoft} /> : null}
          <Path
            path={circlePath}
            color={ringColor}
            style="stroke"
            strokeWidth={checked ? 2.4 : isPartial ? 2.2 : 2.0}
          />
          {isPartial ? (
            <Path
              path={partialSlashPath}
              color={accentText}
              style="stroke"
              strokeWidth={3.0}
              strokeCap="round"
            />
          ) : null}
          {showCheck ? (
            <Path
              path={checkPath}
              color={t.onFill}
              style="stroke"
              strokeWidth={3.4}
              strokeCap="round"
              strokeJoin="round"
            />
          ) : null}
        </Canvas>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  hit: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
