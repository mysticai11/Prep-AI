import React, { type ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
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
import {
  Check,
  ChevronDown,
  ChevronUp,
  Play,
} from 'lucide-react-native';
import { computeProportionalBlockHeight } from '../core/dayScale';
import { resolveCutInkColors } from '../core/inkContrast';
import { parsePartTag, stripPartSuffix } from '../core/topicContinuity';
import { LocalInkSlash } from './LocalInkSlash';
import { MangaHandTick } from './manga/MangaHandTick';
import type { DbStudyBlockRow } from '../db/repository';
import { useTokens } from '../theme/ThemeProvider';
import { FONTS, GRID, MOTION, RADIUS, TYPE } from '../theme/tokens';

const SWIPE_THRESHOLD = 72;

export interface MeasuredRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Ultra-simple editorial manga study card for Today:
 * - Bold 6dp left ink subject band (Cobalt = Study, Rose = Mixed Practice / Review, Ink = Queued)
 * - Clean wrapped topic title + quiet "Part 1/3" tag when multi-day
 * - Big GPU Skia handwritten manga tick circle (draws ink slash & check on tap)
 * - One compact Start timer button (Tomorrow / Edit / Split / Lock live cleanly inside tap-to-edit)
 */
export function SwissSwipeBlock({
  block,
  variant = 'queue',
  subtopics = [],
  subtopicsDone = [],
  scaleHeight = false,
  liveFillProgress = 0,
  isUpcoming = false,
  onToggleSubtopic,
  onPressBlock,
  onStartFocus,
  onToggleDone,
  onPushTomorrow,
  onMoveToToday,
}: {
  block: DbStudyBlockRow;
  variant?: 'next' | 'queue' | 'done';
  subtopics?: string[];
  subtopicsDone?: string[];
  scaleHeight?: boolean;
  liveFillProgress?: number;
  isUpcoming?: boolean;
  onToggleSubtopic?: (sub: string) => void;
  onPressBlock: () => void;
  onStartFocus: (numeralRect?: MeasuredRect) => void;
  onToggleDone: (rowRect?: MeasuredRect) => void;
  onPushTomorrow: () => void;
  onMoveToToday?: () => void;
}) {
  const t = useTokens();
  const reduced = useReducedMotion();
  const translateX = useSharedValue(0);
  const swipeCutWidth = useSharedValue(0);
  const swipeCutThickness = useSharedValue(4);
  const crossedThreshold = useSharedValue(false);
  const [expanded, setExpanded] = useState(false);
  const [cutKey, setCutKey] = useState(0);
  const [optimisticDone, setOptimisticDone] = useState(block.status === 'DONE');

  useEffect(() => {
    setOptimisticDone(block.status === 'DONE');
  }, [block.status]);

  const rowRef = useRef<ComponentRef<typeof View>>(null);
  const numeralRef = useRef<ComponentRef<typeof View>>(null);

  const isNext = variant === 'next';
  const isDone = variant === 'done' || block.status === 'DONE';
  const isRevision =
    block.block_kind === 'REVISION' || /^Mixed\s+Practice:/i.test(block.title);
  const partTag = parsePartTag(block.title);
  const isExtraPart = /·\s*Extra\s+Part\s*$/i.test(block.title);
  const baseTitle = stripPartSuffix(block.title).replace(/\s*\+\s*typing\s*$/i, '');
  const showChecklist = !isRevision && subtopics.length > 1;
  const doneSet = useMemo(() => new Set(subtopicsDone), [subtopicsDone]);
  const doneSubCount = subtopics.filter((s) => doneSet.has(s)).length;

  const bandColor = isRevision
    ? t.nowFill
    : isNext || isDone
      ? t.actionFill
      : t.fg;
  const tickTone: 'action' | 'now' = isRevision ? 'now' : 'action';
  const cutColors = resolveCutInkColors(t.isDark ? 'dark' : 'light');
  const clampedFill = Math.max(0, Math.min(1, liveFillProgress));
  const scaledMinHeight =
    scaleHeight && !isDone ? computeProportionalBlockHeight(block.mins) : undefined;

  const eyebrow = isRevision
    ? /^Mixed\s+Practice:/i.test(block.title)
      ? `${block.subject} · MIXED PRACTICE`
      : `${block.subject} · REVIEW`
    : partTag
      ? `${block.subject} · PART ${partTag.partNumber}/${partTag.totalParts}`
      : isExtraPart
        ? `${block.subject} · EXTRA PART`
        : `${block.subject} · ${block.mins}M`;

  const a11yRowLabel = `${eyebrow}. ${baseTitle}`;

  const fireThresholdHaptic = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
  };

  const measureAndToggleDone = () => {
    if (!isDone) {
      setOptimisticDone(true);
      setCutKey(Date.now());
    } else {
      setOptimisticDone(false);
    }
    const node = rowRef.current;
    if (node && typeof node.measureInWindow === 'function') {
      node.measureInWindow((x: number, y: number, width: number, height: number) => {
        onToggleDone({ x, y, width, height });
      });
    } else {
      onToggleDone();
    }
  };

  const measureAndStart = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    const node = numeralRef.current;
    if (node && typeof node.measureInWindow === 'function') {
      node.measureInWindow((x: number, y: number, width: number, height: number) => {
        onStartFocus({ x, y, width, height });
      });
    } else {
      onStartFocus();
    }
  };

  const firePush = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    onPushTomorrow();
  };

  const handleA11yAction = (event: { nativeEvent: { actionName: string } }) => {
    if (event.nativeEvent.actionName === 'complete') measureAndToggleDone();
    else if (event.nativeEvent.actionName === 'pushTomorrow') firePush();
    else if (event.nativeEvent.actionName === 'edit') onPressBlock();
  };

  const pan = Gesture.Pan()
    .enabled(!isUpcoming)
    .activeOffsetX([-18, 18])
    .failOffsetY([-10, 10])
    .onUpdate((e) => {
      const tx = Math.max(-108, Math.min(260, e.translationX));
      if (tx >= 0) {
        translateX.value = reduced ? 0 : tx * 0.25;
        swipeCutWidth.value = tx * 1.4;
        const speed = Math.min(1, Math.abs(e.velocityX) / 1400);
        swipeCutThickness.value = 4 + speed * 6;
        if (tx >= SWIPE_THRESHOLD && !crossedThreshold.value) {
          crossedThreshold.value = true;
          runOnJS(fireThresholdHaptic)();
        } else if (tx < SWIPE_THRESHOLD && crossedThreshold.value) {
          crossedThreshold.value = false;
        }
      } else {
        translateX.value = tx;
        swipeCutWidth.value = 0;
        crossedThreshold.value = false;
      }
    })
    .onEnd((e) => {
      const passedRight = e.translationX >= SWIPE_THRESHOLD;
      const passedLeft = e.translationX <= -SWIPE_THRESHOLD;
      crossedThreshold.value = false;

      if (passedRight) {
        swipeCutWidth.value = reduced ? 0 : withTiming(420, { duration: MOTION.twosMs });
        runOnJS(measureAndToggleDone)();
        translateX.value = reduced ? 0 : withSpring(0, { damping: 20, stiffness: 280 });
      } else if (passedLeft) {
        swipeCutWidth.value = 0;
        runOnJS(firePush)();
        translateX.value = reduced
          ? 0
          : withSequence(
              withTiming(-10, { duration: 60 }),
              withTiming(0, { duration: MOTION.twosMs }),
            );
      } else {
        swipeCutWidth.value = reduced ? 0 : withSpring(0, { damping: 20, stiffness: 260 });
        translateX.value = reduced ? 0 : withSpring(0, { damping: 20, stiffness: 280 });
      }
    });

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const fingerCutStyle = useAnimatedStyle(() => ({
    width: swipeCutWidth.value,
    height: swipeCutThickness.value,
    opacity: swipeCutWidth.value > 2 ? 1 : 0,
  }));

  const a11yActions = [
    { name: 'complete', label: isDone ? 'Mark not done' : 'Mark done' },
    { name: 'pushTomorrow', label: 'Move to tomorrow' },
    { name: 'edit', label: 'Edit task' },
  ];

  // --- COMPACT DONE ROW ---
  if (isDone) {
    return (
      <View
        ref={rowRef}
        collapsable={false}
        style={[
          styles.doneRow,
          { backgroundColor: t.bg, borderBottomColor: t.hairline },
        ]}
      >
        <View style={[styles.subjectBand, { backgroundColor: t.actionFill }]} />
        <Pressable onPress={onPressBlock} style={styles.doneBody}>
          <Text style={[TYPE.label, { color: t.actionText, fontSize: 10.5, lineHeight: 13 }]}>
            {eyebrow}
          </Text>
          <Text
            style={[
              TYPE.bodyMuted,
              { color: t.inkMuted, textDecorationLine: 'line-through', marginTop: 2 },
            ]}
          >
            {baseTitle}
          </Text>
        </Pressable>
        <MangaHandTick
          checked
          tone={tickTone}
          size={28}
          accessibilityLabel={`Undo done for ${baseTitle}`}
          onPress={measureAndToggleDone}
        />
      </View>
    );
  }

  // --- CLEAN COLOURED MANGA CARD (NEXT & QUEUE) ---
  return (
    <View
      ref={rowRef}
      collapsable={false}
      style={[
        styles.outer,
        {
          backgroundColor: t.plane,
          borderBottomColor: t.hairline,
          borderTopWidth: isNext ? GRID.ruleThick : 0,
          borderTopColor: isNext ? bandColor : 'transparent',
          marginTop: isNext ? 10 : 0,
          marginBottom: isNext ? 6 : 0,
        },
      ]}
    >
      <View style={styles.underlay} pointerEvents="none">
        <Text style={[TYPE.label, { color: t.actionText }]}>DONE</Text>
        <Text style={[TYPE.label, { color: t.nowText }]}>TOMORROW</Text>
      </View>

      <GestureDetector gesture={pan}>
        <Animated.View
          style={[
            styles.cardSurface,
            {
              backgroundColor: isNext ? t.plane : t.bg,
              borderBottomWidth: isNext ? GRID.ruleThick : 0,
              borderBottomColor: isNext ? bandColor : 'transparent',
            },
            scaledMinHeight ? { minHeight: scaledMinHeight } : null,
            animStyle,
          ]}
          accessibilityLabel={a11yRowLabel}
          accessibilityActions={a11yActions}
          onAccessibilityAction={handleA11yAction}
        >
          <LocalInkSlash triggerKey={cutKey} surface={t.isDark ? 'dark' : 'light'} />

          {/* Live running ink fill */}
          {clampedFill > 0 ? (
            <View
              pointerEvents="none"
              style={[
                styles.liveInkFill,
                {
                  width: `${clampedFill * 100}%`,
                  backgroundColor: t.isDark
                    ? 'rgba(111,135,251,0.18)'
                    : 'rgba(43,63,203,0.10)',
                  borderRightColor: t.railAccent,
                },
              ]}
            />
          ) : null}

          <Animated.View
            pointerEvents="none"
            style={[
              styles.fingerCut,
              { backgroundColor: cutColors.slash },
              fingerCutStyle,
            ]}
          />

          {/* Left 6dp solid manga ink subject band */}
          <View style={[styles.subjectBand, { backgroundColor: bandColor }]} />

          <View style={styles.cardBody}>
            <View style={styles.mainRow}>
              <Pressable
                onPress={onPressBlock}
                accessibilityRole="button"
                accessibilityLabel={`${a11yRowLabel}. Tap to edit, move, or split`}
                style={styles.textCol}
              >
                <View style={styles.metaLine}>
                  <Text
                    style={[
                      TYPE.label,
                      {
                        color: isRevision ? t.nowText : isNext ? t.actionText : t.inkMuted,
                        fontSize: 11,
                      },
                    ]}
                  >
                    {eyebrow}
                  </Text>
                  {partTag ? (
                    <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 11 }]}>
                      · {block.mins}M
                    </Text>
                  ) : null}
                  {(block.is_locked ?? 0) === 1 ? (
                    <Text style={[TYPE.label, { color: t.inkMuted, fontSize: 10 }]}>
                      · LOCKED
                    </Text>
                  ) : null}
                </View>

                <Text
                  style={[
                    isNext ? TYPE.title : TYPE.body,
                    {
                      color: optimisticDone ? t.inkMuted : t.fg,
                      textDecorationLine: optimisticDone ? 'line-through' : 'none',
                      marginTop: 4,
                    },
                  ]}
                >
                  {baseTitle}
                </Text>
              </Pressable>

              {/* Right controls: compact Start + big handwritten manga tick */}
              <View style={styles.rightControls}>
                {isUpcoming ? (
                  <Pressable
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
                      onMoveToToday?.();
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Study ${baseTitle} today instead`}
                    style={[
                      styles.studyTodayBtn,
                      { borderColor: t.actionFill },
                    ]}
                  >
                    <Text style={[TYPE.label, { color: t.actionText, fontSize: 10.5 }]}>
                      TODAY
                    </Text>
                  </Pressable>
                ) : (
                  <>
                    <View ref={numeralRef} collapsable={false}>
                      <Pressable
                        onPress={measureAndStart}
                        accessibilityRole="button"
                        accessibilityLabel={`Start timer for ${baseTitle}`}
                        style={({ pressed }) => [
                          styles.timerBtn,
                          isNext
                            ? {
                                backgroundColor: t.actionFill,
                                borderColor: t.actionFill,
                              }
                            : {
                                backgroundColor: 'transparent',
                                borderColor: t.controlOutline,
                              },
                          pressed ? { opacity: 0.78 } : null,
                        ]}
                      >
                        <Play
                          size={15}
                          strokeWidth={2.4}
                          color={isNext ? t.onFill : t.actionText}
                          fill={isNext ? t.onFill : t.actionText}
                        />
                      </Pressable>
                    </View>
                    <MangaHandTick
                      checked={optimisticDone}
                      tone={tickTone}
                      size={isNext ? 34 : 30}
                      accessibilityLabel={`Mark ${baseTitle} done`}
                      onPress={measureAndToggleDone}
                    />
                  </>
                )}
              </View>
            </View>

            {/* Optional lecture-order checklist (never forced sequence!) */}
            {showChecklist ? (
              <View style={styles.checklistSection}>
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => undefined);
                    setExpanded((v) => !v);
                  }}
                  accessibilityRole="button"
                  style={styles.checklistToggle}
                >
                  <Text style={[TYPE.meta, { color: t.inkMuted }]}>
                    Concepts checklist · {doneSubCount}/{subtopics.length}
                  </Text>
                  {expanded ? (
                    <ChevronUp size={15} strokeWidth={2} color={t.inkMuted} />
                  ) : (
                    <ChevronDown size={15} strokeWidth={2} color={t.inkMuted} />
                  )}
                </Pressable>

                {expanded ? (
                  <View style={[styles.subList, { borderTopColor: t.hairline }]}>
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
                                borderColor: checked ? t.actionFill : t.controlOutline,
                                backgroundColor: checked ? t.actionFill : 'transparent',
                              },
                            ]}
                          >
                            {checked ? (
                              <Check size={12} strokeWidth={2.8} color={t.onFill} />
                            ) : null}
                          </View>
                          <Text
                            style={[
                              styles.subText,
                              {
                                color: checked ? t.inkMuted : t.fg,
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
            ) : null}
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    borderBottomWidth: GRID.ruleHair,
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
    paddingHorizontal: 20,
  },
  cardSurface: {
    flexDirection: 'row',
    alignItems: 'stretch',
    overflow: 'hidden',
  },
  subjectBand: {
    width: 6,
    flexShrink: 0,
  },
  cardBody: {
    flex: 1,
    paddingLeft: 14,
    paddingRight: 8,
    paddingVertical: 14,
    justifyContent: 'center',
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  metaLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 4,
  },
  rightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
  },
  timerBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studyTodayBtn: {
    borderWidth: GRID.ruleThick,
    borderRadius: RADIUS.control,
    paddingHorizontal: 10,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: GRID.ruleHair,
    paddingRight: 8,
  },
  doneBody: {
    flex: 1,
    paddingLeft: 14,
    paddingVertical: 12,
  },
  fingerCut: {
    position: 'absolute',
    left: 0,
    top: '50%',
    transform: [{ rotate: '-2.2deg' }],
    zIndex: 4,
  },
  liveInkFill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRightWidth: 2.5,
  },
  checklistSection: {
    marginTop: 8,
  },
  checklistToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  subList: {
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: GRID.ruleHair,
    gap: 2,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 6,
    minHeight: 40,
  },
  subCheck: {
    width: 18,
    height: 18,
    borderRadius: RADIUS.control,
    borderWidth: GRID.ruleThick,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  subText: {
    flex: 1,
    fontFamily: FONTS.medium,
    fontSize: 14,
    lineHeight: 19,
  },
});
