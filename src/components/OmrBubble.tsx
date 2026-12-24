import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTokens } from '../theme/ThemeProvider';

interface OmrBubbleProps {
  checked: boolean;
  onToggle: () => void;
  accessibilityLabel: string;
  isLastPending?: boolean;
}

export function OmrBubble({
  checked,
  onToggle,
  accessibilityLabel,
  isLastPending,
}: OmrBubbleProps) {
  const t = useTokens();
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);

  useEffect(() => {
    if (reduced) {
      scale.value = 1;
      return;
    }
    scale.value = withSpring(checked ? 1.08 : 1, {
      damping: 16,
      stiffness: 300,
    });
  }, [checked, reduced, scale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      onPress={() => {
        if (!checked && isLastPending) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        } else {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        }
        onToggle();
      }}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={accessibilityLabel}
      hitSlop={12}
      style={styles.hit}
    >
      <Animated.View
        style={[
          styles.outer,
          animStyle,
          {
            borderColor: checked ? t.accent : t.muted,
            backgroundColor: checked ? t.accentSoft : 'transparent',
          },
        ]}
      >
        {checked ? <View style={[styles.dot, { backgroundColor: t.accent }]} /> : null}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outer: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.75,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
