import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useTokens } from '../../theme/ThemeProvider';

/**
 * Crisp 22x22 double-bordered Rose stationery hanko seal with a 5-petal blossom mark.
 * Pure lightweight react-native-svg (ZERO Skia GPU canvas overhead).
 */
export const MangaHankoStamp = React.memo(function MangaHankoStamp({
  size = 22,
  color,
  cutoutColor,
  accessibilityLabel = 'Completed stamp',
}: {
  size?: number;
  color?: string;
  cutoutColor?: string;
  accessibilityLabel?: string;
}) {
  const t = useTokens();
  const ink = color ?? t.nowFill;

  const { petalPaths, center } = useMemo(() => {
    const cx = size / 2;
    const cy = size / 2;
    const dist = size * 0.165;
    const rx = size * 0.115;
    const ry = size * 0.165;
    const paths: string[] = [];

    for (let i = 0; i < 5; i += 1) {
      const ang = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      const px = cx + Math.cos(ang) * dist;
      const py = cy + Math.sin(ang) * dist;
      const cosA = Math.cos(ang + Math.PI / 2);
      const sinA = Math.sin(ang + Math.PI / 2);
      const dx = -sinA * ry;
      const dy = cosA * ry;
      const wx = cosA * rx;
      const wy = sinA * rx;
      const p = [
        `M ${(px + dx * 0.95).toFixed(2)} ${(py + dy * 0.95).toFixed(2)}`,
        `Q ${(px + wx * 1.15).toFixed(2)} ${(py + wy * 1.15).toFixed(2)}, ${(px - dx * 0.75).toFixed(2)} ${(py - dy * 0.75).toFixed(2)}`,
        `Q ${(px - wx * 1.15).toFixed(2)} ${(py - wy * 1.15).toFixed(2)}, ${(px + dx * 0.95).toFixed(2)} ${(py + dy * 0.95).toFixed(2)}`,
        'Z',
      ].join(' ');
      paths.push(p);
    }
    return { petalPaths: paths, center: { cx, cy } };
  }, [size]);

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[styles.wrap, { width: size, height: size }]}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Rect
          x={1}
          y={1}
          width={size - 2}
          height={size - 2}
          rx={3.5}
          ry={3.5}
          fill="none"
          stroke={ink}
          strokeWidth={1.3}
        />
        <Rect
          x={3.2}
          y={3.2}
          width={size - 6.4}
          height={size - 6.4}
          rx={2}
          ry={2}
          fill="none"
          stroke={ink}
          strokeWidth={0.75}
        />
        {petalPaths.map((d, idx) => (
          <Path key={idx} d={d} fill={ink} />
        ))}
        {cutoutColor ? (
          <Circle cx={center.cx} cy={center.cy} r={size * 0.055} fill={cutoutColor} />
        ) : null}
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
