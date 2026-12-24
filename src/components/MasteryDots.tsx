import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTokens } from '../theme/ThemeProvider';

export function MasteryDots({
  confidence,
  onPress,
}: {
  confidence: 1 | 2 | 3;
  onPress: () => void;
}) {
  const t = useTokens();
  const [tinted, setTinted] = useState(false);

  useEffect(() => {
    if (!tinted) return;
    const id = setTimeout(() => setTinted(false), 1600);
    return () => clearTimeout(id);
  }, [tinted, confidence]);

  const activeColor = tinted
    ? confidence === 3
      ? t.accent
      : confidence === 1
      ? t.danger
      : t.warn
    : t.text2;

  const label = confidence === 3 ? 'Strong' : confidence === 1 ? 'Weak' : 'Okay';

  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        setTinted(true);
        onPress();
      }}
      hitSlop={10}
      accessibilityLabel={`Confidence: ${label}. Tap to cycle.`}
      style={styles.wrap}
    >
      {[1, 2, 3].map((dot) => {
        const filled = dot <= confidence;
        return (
          <View
            key={dot}
            style={[
              styles.dot,
              filled
                ? { backgroundColor: activeColor }
                : { borderWidth: 1.2, borderColor: t.muted, backgroundColor: 'transparent' },
            ]}
          />
        );
      })}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
