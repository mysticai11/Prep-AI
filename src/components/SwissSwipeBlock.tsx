import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { SpringPressable } from './SpringPressable';
import type { DbStudyBlockRow } from '../db/repository';
import { useTokens } from '../theme/ThemeProvider';
import { ANEK_FONTS, RULE_WIDTH, SWISS_TYPE } from '../theme/tokens';

const SWIPE_THRESHOLD = 72;

export function SwissSwipeBlock({
  block,
  isNext,
  onPressBlock,
  onStartFocus,
  onToggleDone,
  onPushTomorrow,
}: {
  block: DbStudyBlockRow;
  isNext: boolean;
  onPressBlock: () => void;
  onStartFocus: () => void;
  onToggleDone: (originY?: number) => void;
  onPushTomorrow: () => void;
}) {
  const t = useTokens();
  const reduced = useReducedMotion();
  const translateX = useSharedValue(0);

  const isDone = block.status === 'DONE';
  const bg = isDone ? t.donebg : isNext ? t.nextBg : t.paper;
  const fg = isDone ? t.doneFg : isNext ? t.nextFg : t.text;
  const subFg = isDone || isNext ? 'rgba(255,255,255,0.82)' : t.soft;

  const fireDone = (originY?: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    onToggleDone(originY);
  };

  const firePush = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    onPushTomorrow();
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-16, 16])
    .failOffsetY([-10, 10])
    .onUpdate((e) => {
      translateX.value = Math.max(-108, Math.min(108, e.translationX));
    })
    .onEnd((e) => {
      if (e.translationX >= SWIPE_THRESHOLD) {
        runOnJS(fireDone)();
        translateX.value = reduced ? 0 : withSpring(0, { damping: 20, stiffness: 280 });
      } else if (e.translationX <= -SWIPE_THRESHOLD) {
        runOnJS(firePush)();
        translateX.value = reduced
          ? 0
          : withSequence(withTiming(-10, { duration: 60 }), withTiming(0, { duration: 120 }));
      } else {
        translateX.value = reduced ? 0 : withSpring(0, { damping: 20, stiffness: 280 });
      }
    });

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View
      style={[
        styles.outer,
        {
          flexGrow: Math.max(20, block.mins),
          minHeight: isNext ? 184 : 84,
          borderBottomColor: t.rule,
          backgroundColor: t.wash,
        },
      ]}
    >
      <View style={styles.underlay} pointerEvents="none">
        <Text style={[styles.underText, { color: t.ink }]}>Done ✓</Text>
        <Text style={[styles.underText, { color: t.rose }]}>Tomorrow →</Text>
      </View>

      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.block, { backgroundColor: bg }, animStyle]}>
          <Pressable onPress={onPressBlock} style={styles.row}>
            <View style={styles.contentCol}>
              <Text style={[SWISS_TYPE.meta, { color: subFg }]}>
                {block.subject} · {block.mins}m
                {block.pushed_from_day ? ` · from Day ${block.pushed_from_day}` : ''}
              </Text>
              <Text style={[SWISS_TYPE.blockTitle, { color: fg, marginTop: 4 }]}>
                {block.title}
              </Text>
              {isNext ? (
                <SpringPressable
                  scaleTo={0.95}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => undefined);
                    onStartFocus();
                  }}
                  style={[styles.startPill, { backgroundColor: t.startPillBg }]}
                >
                  <Text style={[styles.startPillText, { color: t.startPillFg }]}>
                    Start timer
                  </Text>
                </SpringPressable>
              ) : null}
            </View>

            {/* Right-aligned 44x44dp hit target with 28dp 2dp-stroke ring */}
            <SpringPressable
              scaleTo={0.86}
              onPress={(e) => fireDone(e.nativeEvent.pageY)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isDone }}
              accessibilityLabel={`Mark ${block.title} complete`}
              style={styles.checkHit}
            >
              <View
                style={[
                  styles.checkRing,
                  {
                    borderColor: isDone || isNext ? '#FFFFFF' : t.rule,
                    backgroundColor: isDone ? '#FFFFFF' : 'transparent',
                  },
                ]}
              >
                {isDone ? (
                  <View style={[styles.checkDot, { backgroundColor: t.donebg }]} />
                ) : null}
              </View>
            </SpringPressable>
          </Pressable>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    borderBottomWidth: RULE_WIDTH,
    overflow: 'hidden',
    position: 'relative',
  },
  underlay: {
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
  underText: {
    fontFamily: ANEK_FONTS.bold,
    fontSize: 13,
  },
  block: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 14,
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  contentCol: {
    flex: 1,
  },
  startPill: {
    marginTop: 16,
    height: 48,
    borderRadius: 24,
    paddingHorizontal: 24,
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
  },
  startPillText: {
    fontFamily: ANEK_FONTS.bold,
    fontSize: 16,
    letterSpacing: -0.2,
  },
  checkHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkRing: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
});
