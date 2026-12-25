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
import { ArrowRight, Check, ChevronDown, ChevronUp, Edit3, Play, RotateCcw } from 'lucide-react-native';
import { SpringPressable } from './SpringPressable';
import type { DbStudyBlockRow } from '../db/repository';
import { useTokens } from '../theme/ThemeProvider';
import { FONTS, RADIUS, TYPE } from '../theme/tokens';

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
  const isRevision = block.block_kind === 'REVISION';
  const railColor = isDone ? t.donebg : isNext ? t.rose : 'transparent';
  const doneSet = React.useMemo(() => new Set(subtopicsDone), [subtopicsDone]);
  const doneSubCount = subtopics.filter((s) => doneSet.has(s)).length;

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
        { borderBottomColor: t.line, backgroundColor: t.wash },
      ]}
    >
      <View style={styles.underlay} pointerEvents="none">
        <Text style={[styles.underText, { color: t.ink }]}>Done</Text>
        <Text style={[styles.underText, { color: t.rose }]}>Tomorrow</Text>
      </View>

      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.surface, { backgroundColor: t.paper }, animStyle]}>
          {/* Signature 3px Full-Height Left Rail */}
          <View style={[styles.rail, { backgroundColor: railColor }]} />

          <View style={styles.body}>
            {/* Clean 2-Line Default Row (Keeps 4+ Tasks Clearly Visible Above the Fold) */}
            <View style={styles.mainRow}>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => undefined);
                  setExpanded((v) => !v);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${block.title}. Tap to ${expanded ? 'collapse' : 'expand'} details`}
                style={styles.textCol}
              >
                <View style={styles.metaRow}>
                  <Text
                    style={[
                      styles.metaText,
                      { color: isNext ? t.rose : t.muted },
                    ]}
                  >
                    {isRevision ? 'Review · ' : ''}
                    {block.subject} · {block.mins}m
                    {block.pushed_from_day && !isRevision ? ` · from Day ${block.pushed_from_day}` : ''}
                  </Text>
                  {subtopics.length > 0 ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                      <Text
                        style={[
                          TYPE.mono,
                          { color: doneSubCount === subtopics.length ? t.success : t.ink },
                        ]}
                      >
                        {doneSubCount}/{subtopics.length}
                      </Text>
                      {expanded ? (
                        <ChevronUp size={13} strokeWidth={2} color={t.ink} />
                      ) : (
                        <ChevronDown size={13} strokeWidth={2} color={t.ink} />
                      )}
                    </View>
                  ) : isDone ? (
                    <Text style={[TYPE.mono, { color: t.success }]}>Done</Text>
                  ) : null}
                </View>

                <Text
                  style={[
                    styles.title,
                    {
                      color: isDone ? t.muted : t.text,
                      textDecorationLine: isDone ? 'line-through' : 'none',
                    },
                  ]}
                >
                  {block.title.replace(/\s*\+\s*typing\s*$/i, '')}
                </Text>
              </Pressable>

              {/* Right Controls: Quiet Timer Play + Crisp Checkbox */}
              <View style={styles.rightControls}>
                <SpringPressable
                  scaleTo={0.88}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
                    onStartFocus();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Start timer for ${block.title}`}
                  hitSlop={6}
                  style={styles.timerHit}
                >
                  {isRevision ? (
                    <RotateCcw size={17} strokeWidth={1.8} color={isNext ? t.rose : t.soft} />
                  ) : (
                    <Play size={17} strokeWidth={1.8} color={isNext ? t.rose : t.soft} />
                  )}
                </SpringPressable>

                <SpringPressable
                  scaleTo={0.86}
                  onPress={(e) => fireDone(e.nativeEvent.pageY)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isDone }}
                  accessibilityLabel={`Mark ${block.title} complete`}
                  hitSlop={6}
                  style={styles.checkHit}
                >
                  <View
                    style={[
                      styles.checkBox,
                      {
                        borderColor: isDone ? t.donebg : isNext ? t.rose : t.rule,
                        backgroundColor: isDone ? t.donebg : 'transparent',
                      },
                    ]}
                  >
                    {isDone ? <Check size={14} strokeWidth={2.6} color={t.onDone} /> : null}
                  </View>
                </SpringPressable>
              </View>
            </View>

            {/* Tap-to-Expand Bright High-Contrast Subtopics & Actions */}
            {expanded ? (
              <View style={[styles.expandedArea, { borderTopColor: t.line }]}>
                {subtopics.length > 0 ? (
                  <View style={styles.subList}>
                    {subtopics.map((st) => {
                      const checked = doneSet.has(st);
                      return (
                        <Pressable
                          key={st}
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => undefined);
                            onToggleSubtopic?.(st);
                          }}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked }}
                          style={styles.subRow}
                        >
                          <View
                            style={[
                              styles.subCheck,
                              {
                                borderColor: checked ? t.success : t.rule,
                                backgroundColor: checked ? t.success : 'transparent',
                              },
                            ]}
                          >
                            {checked ? <Check size={11} strokeWidth={2.6} color={t.onDone} /> : null}
                          </View>
                          <Text
                            style={[
                              styles.subText,
                              {
                                color: checked ? t.muted : t.soft,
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

                <View style={styles.expandedActions}>
                  <Pressable onPress={onStartFocus} hitSlop={8} style={styles.inlineAction}>
                    <Play size={14} strokeWidth={2} color={t.rose} />
                    <Text style={[styles.inlineActionText, { color: t.rose }]}>Start timer</Text>
                  </Pressable>
                  <Pressable onPress={firePush} hitSlop={8} style={styles.inlineAction}>
                    <Text style={[styles.inlineActionText, { color: t.soft }]}>Tomorrow</Text>
                    <ArrowRight size={14} strokeWidth={1.8} color={t.soft} />
                  </Pressable>
                  <Pressable onPress={onPressBlock} hitSlop={8} style={styles.inlineAction}>
                    <Edit3 size={14} strokeWidth={1.8} color={t.ink} />
                    <Text style={[styles.inlineActionText, { color: t.ink }]}>Edit</Text>
                  </Pressable>
                </View>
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
    paddingHorizontal: 22,
  },
  underText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
  },
  surface: {
    flexDirection: 'row',
  },
  rail: {
    width: 3,
  },
  body: {
    flex: 1,
    paddingLeft: 17,
    paddingRight: 14,
    paddingVertical: 18,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  textCol: {
    flex: 1,
    gap: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  metaText: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    lineHeight: 17,
  },
  title: {
    fontFamily: FONTS.semibold,
    fontSize: 18.5,
    lineHeight: 24,
    letterSpacing: -0.25,
  },
  rightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  timerHit: {
    width: 38,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBox: {
    width: 26,
    height: 26,
    borderRadius: RADIUS.sm,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandedArea: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    gap: 12,
  },
  subList: {
    gap: 4,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    paddingVertical: 6,
    minHeight: 36,
  },
  subCheck: {
    width: 19,
    height: 19,
    borderRadius: RADIUS.sm,
    borderWidth: 1.6,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    flexShrink: 0,
  },
  subText: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 15.5,
    lineHeight: 22,
  },
  expandedActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingTop: 2,
  },
  inlineAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
  },
  inlineActionText: {
    fontFamily: FONTS.semibold,
    fontSize: 13.5,
  },
});
