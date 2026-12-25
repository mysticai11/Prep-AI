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
  subtopics = [],
  subtopicsDone = [],
  onToggleSubtopic,
  onPressBlock,
  onStartFocus,
  onToggleDone,
  onPushTomorrow,
}: {
  block: DbStudyBlockRow;
  isNext: boolean;
  subtopics?: string[];
  subtopicsDone?: string[];
  onToggleSubtopic?: (sub: string) => void;
  onPressBlock: () => void;
  onStartFocus: () => void;
  onToggleDone: (originY?: number) => void;
  onPushTomorrow: () => void;
}) {
  const t = useTokens();
  const reduced = useReducedMotion();
  const translateX = useSharedValue(0);
  const [expanded, setExpanded] = React.useState(false);

  const isDone = block.status === 'DONE';
  const railColor = isDone ? t.donebg : isNext ? t.rose : t.line;
  const doneSubCount = subtopics.filter((s) => subtopicsDone.includes(s)).length;

  const fireDone = (originY?: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
    onToggleDone(originY);
  };

  const firePush = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    onPushTomorrow();
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-18, 18])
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
          borderBottomColor: t.line,
          backgroundColor: t.wash,
        },
      ]}
    >
      <View style={styles.underlay} pointerEvents="none">
        <Text style={[styles.underText, { color: t.ink }]}>Done ✓</Text>
        <Text style={[styles.underText, { color: t.rose }]}>Tomorrow →</Text>
      </View>

      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.surface, { backgroundColor: t.paper }, animStyle]}>
          {/* 4dp Calm Editorial Left Accent Rail */}
          <View style={[styles.accentRail, { backgroundColor: railColor }]} />

          <View style={styles.body}>
            <View style={styles.topRow}>
              <Pressable onPress={onPressBlock} style={styles.contentCol}>
                <Text style={[SWISS_TYPE.meta, { color: isNext ? t.rose : t.soft }]}>
                  {isNext ? 'UP NEXT · ' : isDone ? 'DONE · ' : ''}
                  {block.subject} · {block.mins}m
                  {block.pushed_from_day ? ` · from Day ${block.pushed_from_day}` : ''}
                </Text>
                <Text
                  style={[
                    styles.title,
                    {
                      color: isDone ? t.soft : t.text,
                      textDecorationLine: isDone ? 'line-through' : 'none',
                    },
                  ]}
                >
                  {block.title}
                </Text>
              </Pressable>

              {/* 48x48dp accessible hit target */}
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
                      borderColor: isDone ? t.donebg : isNext ? t.rose : t.rule,
                      backgroundColor: isDone ? t.donebg : 'transparent',
                    },
                  ]}
                >
                  {isDone ? (
                    <Text style={[styles.checkGlyph, { color: t.onDone }]}>✓</Text>
                  ) : null}
                </View>
              </SpringPressable>
            </View>

            {/* Clear Calm Action Row */}
            <View style={styles.actionRow}>
              <SpringPressable
                scaleTo={0.95}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
                  onStartFocus();
                }}
                style={[
                  styles.timerBtn,
                  isNext
                    ? { backgroundColor: t.rose, borderColor: t.rose }
                    : { backgroundColor: 'transparent', borderColor: t.rule },
                ]}
              >
                <Text
                  style={[
                    styles.timerBtnText,
                    { color: isNext ? t.onRose : t.text },
                  ]}
                >
                  ▶ Timer
                </Text>
              </SpringPressable>

              {subtopics.length > 0 ? (
                <Pressable
                  onPress={() => setExpanded((v) => !v)}
                  hitSlop={8}
                  style={styles.metaBtn}
                >
                  <Text style={[SWISS_TYPE.meta, { color: t.ink }]}>
                    {expanded ? 'Hide topics ▲' : `Subtopics (${doneSubCount}/${subtopics.length}) ▼`}
                  </Text>
                </Pressable>
              ) : null}

              <Pressable onPress={firePush} hitSlop={8} style={styles.pushBtn}>
                <Text style={[SWISS_TYPE.meta, { color: t.soft }]}>Tomorrow →</Text>
              </Pressable>
            </View>

            {/* Optional Inline Checkable Subtopics */}
            {expanded && subtopics.length > 0 ? (
              <View style={[styles.subList, { borderTopColor: t.line }]}>
                {subtopics.map((st) => {
                  const checked = subtopicsDone.includes(st);
                  return (
                    <Pressable
                      key={st}
                      onPress={() => onToggleSubtopic?.(st)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked }}
                      style={styles.subRow}
                    >
                      <View
                        style={[
                          styles.subBox,
                          {
                            borderColor: checked ? t.donebg : t.rule,
                            backgroundColor: checked ? t.donebg : 'transparent',
                          },
                        ]}
                      >
                        {checked ? (
                          <Text style={[styles.subCheck, { color: t.onDone }]}>✓</Text>
                        ) : null}
                      </View>
                      <Text
                        style={[
                          SWISS_TYPE.body,
                          {
                            flex: 1,
                            color: checked ? t.soft : t.text,
                            textDecorationLine: checked ? 'line-through' : 'none',
                          },
                        ]}
                      >
                        {st}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    borderBottomWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  underlay: {
    position: 'absolute',
    inset: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  underText: {
    fontFamily: ANEK_FONTS.bold,
    fontSize: 13,
  },
  surface: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  accentRail: {
    width: 4,
    flexShrink: 0,
  },
  body: {
    flex: 1,
    paddingLeft: 16,
    paddingRight: 14,
    paddingVertical: 16,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  contentCol: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontFamily: ANEK_FONTS.semibold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
  },
  checkHit: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -6,
    marginRight: -6,
    flexShrink: 0,
  },
  checkRing: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkGlyph: {
    fontFamily: ANEK_FONTS.bold,
    fontSize: 15,
    lineHeight: 17,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  timerBtn: {
    borderWidth: RULE_WIDTH,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 7,
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerBtnText: {
    fontFamily: ANEK_FONTS.bold,
    fontSize: 13,
    lineHeight: 16,
  },
  metaBtn: {
    paddingVertical: 6,
  },
  pushBtn: {
    marginLeft: 'auto',
    paddingVertical: 6,
  },
  subList: {
    borderTopWidth: 1,
    paddingTop: 8,
    gap: 4,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  subBox: {
    width: 20,
    height: 20,
    borderWidth: RULE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  subCheck: {
    fontFamily: ANEK_FONTS.bold,
    fontSize: 12,
    lineHeight: 14,
  },
});
