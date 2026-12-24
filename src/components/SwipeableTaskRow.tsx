import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  LinearTransition,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { ArrowRight, Check } from 'lucide-react-native';
import { useTokens } from '../theme/ThemeProvider';
import { FONTS } from '../theme/tokens';

const SWIPE_THRESHOLD = 72;

export function SwipeableTaskRow({
  children,
  onToggleComplete,
  onDeferToTomorrow,
  isLastPending,
  showTopDivider,
  isDone,
}: {
  children: React.ReactNode;
  onToggleComplete: () => void;
  onDeferToTomorrow?: () => void;
  isLastPending?: boolean;
  showTopDivider?: boolean;
  isDone?: boolean;
}) {
  const t = useTokens();
  const reduced = useReducedMotion();
  const translateX = useSharedValue(0);

  const triggerComplete = () => {
    if (!isDone && isLastPending) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    }
    onToggleComplete();
  };

  const triggerDefer = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    onDeferToTomorrow?.();
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-14, 14])
    .failOffsetY([-10, 10])
    .onUpdate((e) => {
      const minX = onDeferToTomorrow ? -110 : 0;
      const maxX = 110;
      translateX.value = Math.max(minX, Math.min(maxX, e.translationX));
    })
    .onEnd((e) => {
      if (e.translationX >= SWIPE_THRESHOLD) {
        runOnJS(triggerComplete)();
      } else if (e.translationX <= -SWIPE_THRESHOLD && onDeferToTomorrow) {
        runOnJS(triggerDefer)();
      }
      translateX.value = reduced ? 0 : withSpring(0, { damping: 22, stiffness: 280 });
    });

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const rightCueStyle = useAnimatedStyle(() => ({
    opacity: translateX.value > 12 ? Math.min(1, translateX.value / SWIPE_THRESHOLD) : 0,
  }));

  const leftCueStyle = useAnimatedStyle(() => ({
    opacity: translateX.value < -12 ? Math.min(1, Math.abs(translateX.value) / SWIPE_THRESHOLD) : 0,
  }));

  return (
    <Animated.View
      layout={reduced ? undefined : LinearTransition.springify()}
      style={[
        styles.outer,
        showTopDivider && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.hairline },
      ]}
    >
      {/* Swipe cues behind row */}
      <View style={styles.backdrop} pointerEvents="none">
        <Animated.View style={[styles.cueLeft, rightCueStyle]}>
          <Check color={t.accent} size={16} strokeWidth={2} />
          <Text style={[styles.cueText, { color: t.accent }]}>
            {isDone ? 'Undo' : 'Complete'}
          </Text>
        </Animated.View>
        <Animated.View style={[styles.cueRight, leftCueStyle]}>
          <Text style={[styles.cueText, { color: t.warn }]}>Tomorrow</Text>
          <ArrowRight color={t.warn} size={16} strokeWidth={2} />
        </Animated.View>
      </View>

      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.foreground, { backgroundColor: t.canvas }, rowStyle]}>
          {children}
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  outer: {
    position: 'relative',
    overflow: 'hidden',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  cueLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cueRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cueText: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
  },
  foreground: {
    width: '100%',
  },
});
