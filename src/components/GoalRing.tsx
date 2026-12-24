import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTokens } from '../theme/ThemeProvider';
import { FONTS } from '../theme/tokens';

export function GoalRing({
  doneMinutes,
  goalMinutes,
}: {
  doneMinutes: number;
  goalMinutes: number;
}) {
  const t = useTokens();
  const size = 72;
  const stroke = 4.5;
  const r = (size - stroke) / 2 - 2;
  const circ = 2 * Math.PI * r;
  const ratio = goalMinutes > 0 ? Math.min(1, doneMinutes / goalMinutes) : 0;
  const offset = circ * (1 - ratio);
  const pct = Math.round(ratio * 100);

  return (
    <View style={styles.wrap}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={t.hairline}
          strokeWidth={stroke}
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={t.accent}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={styles.center}>
        <Text style={[styles.pct, { color: t.studioText }]}>{pct}%</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    position: 'absolute',
    alignItems: 'center',
  },
  pct: {
    fontFamily: FONTS.monoMedium,
    fontVariant: ['tabular-nums'],
    fontSize: 14,
  },
});
